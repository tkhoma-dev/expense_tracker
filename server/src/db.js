/**
 * Postgres access. Pools are created lazily so the app can boot (and serve
 * /health plus clear errors) even when DATABASE_URL is missing.
 */

import pg from 'pg';

import { toHttpError } from './errors.js';

const { Pool } = pg;

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS expenses (
    id uuid PRIMARY KEY,
    title text NOT NULL,
    amount numeric(12, 2) NOT NULL,
    category text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT expenses_title_length CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
    CONSTRAINT expenses_amount_positive CHECK (amount > 0),
    CONSTRAINT expenses_category_valid CHECK (category IN ('food', 'transport', 'shopping', 'bills', 'other'))
  );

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
