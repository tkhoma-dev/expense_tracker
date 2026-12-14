import { existsSync } from 'node:fs';

/**
 * Loads `.env` when present. Node's built-in loader does not override variables
 * that are already set, so shell exports win.
 */
export function loadDotEnv(path = '.env') {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}
