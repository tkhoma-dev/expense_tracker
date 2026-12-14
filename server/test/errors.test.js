import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HttpError, toHttpError } from '../src/errors.js';

function expectStatus(error, status, code) {
  const httpError = toHttpError(error);
  assert.ok(httpError instanceof HttpError);
  assert.equal(httpError.status, status);
  assert.equal(httpError.code, code);
}

describe('toHttpError', () => {
  it('passes HttpError through unchanged', () => {
    const original = new HttpError(409, 'CONFLICT', 'Already exists.');
    assert.equal(toHttpError(original), original);
  });

  it('maps malformed JSON to 400 INVALID_JSON', () => {
    const error = Object.assign(new SyntaxError('Unexpected end of JSON input'), {
      type: 'entity.parse.failed',
      status: 400,
    });
    expectStatus(error, 400, 'INVALID_JSON');
  });

  it('maps oversized bodies to 413 PAYLOAD_TOO_LARGE', () => {
    const error = Object.assign(new Error('request entity too large'), {
      type: 'entity.too.large',
      status: 413,
    });
    expectStatus(error, 413, 'PAYLOAD_TOO_LARGE');
  });

  it('maps a missing DATABASE_URL to 503 SERVICE_UNAVAILABLE', () => {
    const error = Object.assign(new Error('DATABASE_URL is not configured.'), {
      code: 'DATABASE_URL_MISSING',
    });
    expectStatus(error, 503, 'SERVICE_UNAVAILABLE');
  });

  it('maps refused connections and pool timeouts to 503 DATABASE_UNAVAILABLE', () => {
    expectStatus(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }), 503, 'DATABASE_UNAVAILABLE');
    expectStatus(
      new Error('timeout exceeded when trying to connect'),
      503,
      'DATABASE_UNAVAILABLE',
    );
    expectStatus(Object.assign(new Error('too many clients'), { code: '53300' }), 503, 'DATABASE_UNAVAILABLE');
  });

  it('maps constraint and query errors to 500 DATABASE_ERROR', () => {
    expectStatus(Object.assign(new Error('duplicate key'), { code: '23505' }), 500, 'DATABASE_ERROR');
  });

  it('does not disguise programmer errors as outages', () => {
    expectStatus(new TypeError('x is not a function'), 500, 'INTERNAL_ERROR');
  });
});
