/**
 * Local development server. On Vercel the default export of src/app.js is used
 * directly; this file only exists so `npm run dev` works without the CLI.
 *
 *   npm run dev      # reloads on change
 *   npm start        # no watcher
 */

import { loadDotEnv } from './env.js';

loadDotEnv();

const { default: app } = await import('../src/app.js');
const { loadConfig } = await import('../src/config.js');

const config = loadConfig();
const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`expense-tracker-api listening on http://localhost:${port}`);
  console.log(`health:  curl http://localhost:${port}/health`);

  if (!config.databaseUrl) {
    console.warn('DATABASE_URL is not set. Expense routes will return 503 until it is.');
  }

  if (!config.apiKey) {
    console.warn('API_KEY is not set. Requests are allowed without a key in local development.');
  }
});
