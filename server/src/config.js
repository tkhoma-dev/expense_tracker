/**
 * Environment configuration, read once when the application is created.
 * Vercel injects environment variables before the function module is loaded.
 */

const DEFAULT_BODY_LIMIT = '16kb';

function parseOrigins(raw) {
  if (!raw) {
    return '*';
  }

  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0 || origins.includes('*')) {
    return '*';
  }

  return origins;
}

function pickDatabaseUrl(env) {
  // Neon/Vercel integrations expose the connection string under different
  // names depending on how the database was attached to the project.
  return env.DATABASE_URL || env.POSTGRES_URL || env.POSTGRES_PRISMA_URL || '';
}

export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';

  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    apiKey: env.API_KEY || '',
    databaseUrl: pickDatabaseUrl(env),
    corsOrigins: parseOrigins(env.CORS_ORIGINS),
    bodyLimit: env.BODY_LIMIT || DEFAULT_BODY_LIMIT,
  };
}
