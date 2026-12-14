/**
 * Express application factory.
 *
 * Vercel detects this file (`src/app.js`) and runs the default export as a
 * single Vercel Function. The default export is a fully wired app instance;
 * `createApp` exists so tests can inject an in-memory repository.
 */

import cors from 'cors';
import express from 'express';

import { createApiKeyMiddleware } from './auth.js';
import { loadConfig } from './config.js';
import { createDatabase } from './db.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { createExpenseRepository } from './expenses/repository.js';
import { createExpensesRouter } from './expenses/router.js';

const API_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
const API_HEADERS = ['Content-Type', 'X-API-Key', 'Authorization'];

export function createApp({ config = loadConfig(), repository, checkDatabase } = {}) {
  const db = repository ? null : createDatabase(config.databaseUrl);
  const expenses = repository ?? createExpenseRepository(db);

  const databaseCheck =
    checkDatabase ??
    (async () => {
      if (!config.databaseUrl) {
        return 'not_configured';
      }

      try {
        await db.ping();
        return 'up';
      } catch (error) {
        console.error('[health] database check failed', error);
        return 'down';
      }
    });

  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use(
    cors({
      origin: config.corsOrigins,
      methods: API_METHODS,
      allowedHeaders: API_HEADERS,
      exposedHeaders: ['Location'],
      maxAge: 86_400,
    }),
  );

  app.use(express.json({ limit: config.bodyLimit }));

  // Expense data is private; never let a proxy or CDN reuse a response.
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  if (!config.isProduction) {
    app.use((req, res, next) => {
      const startedAt = process.hrtime.bigint();
      res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
        console.log(
          `${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`,
        );
      });
      next();
    });
  }

  app.get('/', (req, res) => {
    res.json({
      name: 'expense-tracker-api',
      version: '1.0.0',
      auth: 'Send your API key in the "x-api-key" header or as "Authorization: Bearer <key>".',
      endpoints: {
        health: 'GET /health',
        listExpenses: 'GET /expenses?category=&limit=&offset=',
        createExpense: 'POST /expenses',
        getExpense: 'GET /expenses/:id',
        updateExpense: 'PATCH /expenses/:id',
        replaceExpense: 'PUT /expenses/:id',
        deleteExpense: 'DELETE /expenses/:id',
      },
    });
  });

  app.get('/health', async (req, res) => {
    const database = await databaseCheck();
    const healthy = database === 'up';

    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      database,
      timestamp: new Date().toISOString(),
    });
  });

  app.use(
    '/expenses',
    createExpensesRouter({
      repository: expenses,
      requireApiKey: createApiKeyMiddleware(config),
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
