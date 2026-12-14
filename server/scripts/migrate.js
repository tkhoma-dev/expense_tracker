/**
 * Creates the expenses table and indexes if they do not exist.
 *
 *   npm run db:migrate
 *
 * The API also runs this lazily on the first query, so a migration is optional
 * on a fresh database; run it explicitly when you need to verify connectivity.
 */

import { loadDotEnv } from './env.js';

loadDotEnv();

const { loadConfig } = await import('../src/config.js');
const { createDatabase } = await import('../src/db.js');

const config = loadConfig();

if (!config.databaseUrl) {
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
