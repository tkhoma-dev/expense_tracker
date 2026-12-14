/**
 * API key authentication.
 *
 * Clients send the key in `x-api-key` or `Authorization: Bearer <key>`.
 * When API_KEY is unset the app fails closed in production and stays open in
 * local development so `npm run dev` works before any secrets exist.
 */

import { timingSafeEqual } from 'node:crypto';

import { HttpError } from './errors.js';

const BEARER_PATTERN = /^Bearer\s+(.+)$/i;

function readProvidedKey(req) {
  const header = req.get('x-api-key');
  if (typeof header === 'string' && header.trim()) {
    return header.trim();
  }

  const authorization = req.get('authorization');
  if (typeof authorization === 'string') {
    const match = BEARER_PATTERN.exec(authorization.trim());
    if (match) {
      return match[1].trim();
    }
  }

  return '';
}

function keysMatch(provided, expected) {
  const providedBuffer = Buffer.from(provided, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

export function createApiKeyMiddleware({ apiKey, isProduction }) {
  const configured = Boolean(apiKey);

  return function requireApiKey(req, res, next) {
    if (!configured) {
      if (isProduction) {
        next(
          new HttpError(
            503,
            'SERVICE_UNAVAILABLE',
            'API_KEY is not configured on the server. Set the environment variable and redeploy.',
          ),
        );
        return;
      }

      next();
      return;
    }

    const provided = readProvidedKey(req);

    if (!provided || !keysMatch(provided, apiKey)) {
      next(
        new HttpError(
          401,
          'UNAUTHORIZED',
          'Send a valid API key in the "x-api-key" header or as "Authorization: Bearer <key>".',
        ),
      );
      return;
    }

    next();
  };
}
