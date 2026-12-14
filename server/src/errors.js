/**
 * Error types and Express error handling shared by every route.
 */

export class HttpError extends Error {
  constructor(status, code, message, { details, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const SQLSTATE_PATTERN = /^[0-9A-Z]{5}$/;

// Driver and Postgres codes that mean "the database cannot be reached" rather
// than "the query was wrong". Pool connection timeouts come through without a
// code, so the message is checked too.
const CONNECTION_FAILURE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  '08000',
  '08003',
  '08006',
  '53300',
  '57P01',
  '57P02',
  '57P03',
]);

function isSqlStateCode(code) {
  return typeof code === 'string' && SQLSTATE_PATTERN.test(code);
}

function isConnectionFailure(error) {
  if (CONNECTION_FAILURE_CODES.has(error?.code)) {
    return true;
  }

  return typeof error?.message === 'string' && /timeout exceeded when trying to connect/i.test(error.message);
}

/**
 * Maps a driver error to an HTTP error without leaking internals.
 * SQLSTATE errors mean the query reached the server (a bug or a constraint
 * violation); anything else is treated as an internal failure so a real bug is
 * not disguised as a transient outage.
 */
export function toHttpError(error) {
  if (error instanceof HttpError) {
    return error;
  }

  // body-parser failures arrive here with a `type` and a client-safe message.
  if (error?.type === 'entity.parse.failed') {
    return new HttpError(400, 'INVALID_JSON', 'Request body is not valid JSON.', { cause: error });
  }

  if (error?.type === 'entity.too.large') {
    return new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.', { cause: error });
  }

  if (typeof error?.status === 'number' && error.status >= 400 && error.status < 500 && error.expose) {
    return new HttpError(error.status, 'BAD_REQUEST', error.message, { cause: error });
  }

  if (error?.code === 'DATABASE_URL_MISSING') {
    return new HttpError(
      503,
      'SERVICE_UNAVAILABLE',
      'DATABASE_URL is not configured on the server. Set the environment variable and redeploy.',
      { cause: error },
    );
  }

  if (isConnectionFailure(error)) {
    return new HttpError(503, 'DATABASE_UNAVAILABLE', 'The database is unavailable. Try again shortly.', {
      cause: error,
    });
  }

  if (isSqlStateCode(error?.code)) {
    return new HttpError(500, 'DATABASE_ERROR', 'The database could not complete the request.', {
      cause: error,
    });
  }

  return new HttpError(500, 'INTERNAL_ERROR', 'Something went wrong.', { cause: error });
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `No route matches ${req.method} ${req.path}.`,
    },
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  const httpError = toHttpError(error);

  if (httpError.status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}`, error);
  }

  res.status(httpError.status).json({
    error: {
      code: httpError.code,
      message: httpError.message,
      ...(httpError.details ? { details: httpError.details } : {}),
    },
  });
}
