/**
 * Postgres access. Pools are created lazily so the app can boot (and serve
 * /health plus clear errors) even when DATABASE_URL is missing.
 */

import pg from 'pg';

import { toHttpError } from './errors.js';
import { CATEGORY_IDS } from './expenses/categories.js';

const { Pool } = pg;

// Category ids are fixed constants, so inlining them into DDL is safe.
const CATEGORY_LIST_SQL = CATEGORY_IDS.map((id) => `'${id}'`).join(', ');
const CATEGORY_LIKE_PATTERNS_SQL = CATEGORY_IDS.map((id) => `'%''${id}''%'`).join(', ');

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS expenses (
    id uuid PRIMARY KEY,
    title text NOT NULL,
    amount numeric(12, 2) NOT NULL,
    category text NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT expenses_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
    CONSTRAINT expenses_amount_positive CHECK (amount > 0),
    CONSTRAINT expenses_category_valid CHECK (category IN (${CATEGORY_LIST_SQL}))
  );

  -- occurred_at was added after the table shipped, so CREATE TABLE IF NOT EXISTS
  -- will not add it to an existing database. Backfill it from created_at once.
  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name = 'expenses'
        AND column_name = 'occurred_at'
    ) THEN
      ALTER TABLE expenses ADD COLUMN occurred_at timestamptz;
      UPDATE expenses SET occurred_at = created_at;
      ALTER TABLE expenses ALTER COLUMN occurred_at SET DEFAULT now();
      ALTER TABLE expenses ALTER COLUMN occurred_at SET NOT NULL;
    END IF;
  END
  $$;

  -- CREATE TABLE IF NOT EXISTS leaves an existing table untouched, so widen the
  -- category constraint when a new id is missing from it. The check skips the
  -- exclusive-lock ALTER on every cold start once the constraint is current.
  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = 'expenses'::regclass
        AND conname = 'expenses_category_valid'
        AND pg_get_constraintdef(oid) LIKE ALL (ARRAY[${CATEGORY_LIKE_PATTERNS_SQL}])
    ) THEN
      ALTER TABLE expenses
        DROP CONSTRAINT IF EXISTS expenses_category_valid,
        ADD CONSTRAINT expenses_category_valid CHECK (category IN (${CATEGORY_LIST_SQL}));
    END IF;
  END
  $$;

  CREATE INDEX IF NOT EXISTS expenses_created_at_idx
    ON expenses (created_at DESC, id DESC);

  CREATE INDEX IF NOT EXISTS expenses_category_created_at_idx
    ON expenses (category, created_at DESC, id DESC);
`;

function isLocalHost(hostname) {
  return hostname === '' || hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

function sslFor(connectionString) {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    return undefined;
  }

  const sslMode = url.searchParams.get('sslmode');
  if (sslMode === 'disable' || isLocalHost(url.hostname)) {
    return undefined;
  }

  // Hosted providers (Neon, Supabase, RDS proxies) present certificates that
  // are not always signed by a CA in Node's bundle. The traffic stays
  // encrypted; certificate verification is disabled for portability.
  return { rejectUnauthorized: false };
}

export function createDatabase(connectionString, { maxConnections = Number(process.env.PG_POOL_MAX) || 3 } = {}) {
  let pool = null;
  let schemaPromise = null;

  function requireConnectionString() {
    if (!connectionString) {
      const error = new Error('DATABASE_URL is not configured.');
      error.code = 'DATABASE_URL_MISSING';
      throw error;
    }
  }

  function getPool() {
    requireConnectionString();

    if (!pool) {
      pool = new Pool({
        connectionString,
        max: maxConnections,
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 5_000,
        application_name: 'expense-tracker-api',
        ssl: sslFor(connectionString),
      });

      // An idle client can fail between requests; without a listener Node
      // treats the emitted error as unhandled and crashes the process.
      pool.on('error', (error) => {
        console.error('[db] idle client error', error);
      });
    }

    return pool;
  }

  async function ensureSchema() {
    if (!schemaPromise) {
      schemaPromise = getPool()
        .query(SCHEMA_SQL)
        .catch((error) => {
          // Allow the next request to retry instead of caching the failure
          // for the lifetime of a warm serverless instance.
          schemaPromise = null;
          throw error;
        });
    }

    return schemaPromise;
  }

  async function query(text, params) {
    try {
      await ensureSchema();
      return await getPool().query(text, params);
    } catch (error) {
      throw toHttpError(error);
    }
  }

  async function ping() {
    requireConnectionString();
    await getPool().query('select 1');
  }

  async function close() {
    if (pool) {
      const current = pool;
      pool = null;
      await current.end();
    }
    schemaPromise = null;
  }

  return { query, ensureSchema, ping, close };
}
