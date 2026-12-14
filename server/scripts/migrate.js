/**
 * Creates the expenses table and indexes if they do not exist, and widens the
 * category constraint when new categories were added.
 *
 *   npm run db:migrate          Local / manual run. Fails without DATABASE_URL.
 *   npm run db:migrate:deploy   Vercel build step (see vercel.json). Fails the
 *                               deploy if the migration fails, so a broken
 *                               schema never goes live. Without DATABASE_URL it
 *                               fails Production builds and skips other ones
 *                               (Preview, custom environments) with a warning.
 *
 * The API also runs this lazily on the first query, so a migration is optional
 * on a fresh database.
 */

import { loadDotEnv } from './env.js';

loadDotEnv();

const { loadConfig } = await import('../src/config.js');
const { createDatabase } = await import('../src/db.js');

const deployMode = process.argv.includes('--deploy');
const vercelEnv = process.env.VERCEL_ENV;
const config = loadConfig();

if (!config.databaseUrl) {
  if (deployMode && vercelEnv !== 'production') {
    console.warn(
      `DATABASE_URL is not set for this ${vercelEnv ?? 'non-Vercel'} build; skipping the database migration.`,
    );
    process.exit(0);
  }
  console.error('DATABASE_URL is not set. Add it to .env or your environment.');
  process.exit(1);
}

const db = createDatabase(config.databaseUrl);

try {
  await db.ensureSchema();
  console.log('Database schema is up to date.');
} catch (error) {
  console.error('Migration failed:', error.message);
  process.exitCode = 1;
} finally {
  await db.close();
}
