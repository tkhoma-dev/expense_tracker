import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, describe, it } from 'node:test';

import { createApp } from '../src/app.js';
import { createMemoryExpenseRepository } from './support/memory-repository.js';

const API_KEY = 'test-key';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function makeConfig(overrides = {}) {
  return {
    nodeEnv: 'test',
    isProduction: false,
    apiKey: API_KEY,
    databaseUrl: '',
    corsOrigins: '*',
    bodyLimit: '16kb',
    ...overrides,
  };
}

async function startServer(app) {
  const server = app.listen(0);
  await once(server, 'listening');
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

describe('expense API', () => {
  let server;
  let base;

  const request = (path, options = {}) => {
    const { headers, ...rest } = options;
    return fetch(`${base}${path}`, {
      ...rest,
      headers: {
        'x-api-key': API_KEY,
        ...(rest.body ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
    });
  };

  const json = async (response) => ({ status: response.status, body: await response.json() });

  before(async () => {
    const repository = createMemoryExpenseRepository([
      { id: '11111111-1111-4111-8111-111111111111', title: 'Bus pass', amount: 32, category: 'transport' },
      { id: '22222222-2222-4222-8222-222222222222', title: 'Notebook', amount: 7.99, category: 'shopping' },
    ]);
    const app = createApp({
      config: makeConfig(),
      repository,
      checkDatabase: async () => 'up',
    });
    ({ server, base } = await startServer(app));
  });

  after(async () => {
    await closeServer(server);
  });

  it('serves a discovery document at the root', async () => {
    const { status, body } = await json(await fetch(`${base}/`));
    assert.equal(status, 200);
    assert.equal(body.name, 'expense-tracker-api');
    assert.match(body.endpoints.createExpense, /POST/);
  });

  it('reports health without requiring a key', async () => {
    const { status, body } = await json(await fetch(`${base}/health`));
    assert.equal(status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'up');
  });

  it('rejects requests without a valid API key', async () => {
    const missing = await json(await fetch(`${base}/expenses`));
    assert.equal(missing.status, 401);
    assert.equal(missing.body.error.code, 'UNAUTHORIZED');

    const wrong = await json(await request('/expenses', { headers: { 'x-api-key': 'nope' } }));
    assert.equal(wrong.status, 401);
  });

  it('accepts a Bearer token as well as x-api-key', async () => {
    const response = await fetch(`${base}/expenses`, {
      headers: { authorization: `Bearer ${API_KEY}` },
    });
    assert.equal(response.status, 200);
  });

  it('lists expenses newest first', async () => {
    const { status, body } = await json(await request('/expenses'));
    assert.equal(status, 200);
    assert.equal(body.expenses.length, 2);
    assert.deepEqual(body.pagination, { limit: 100, offset: 0, returned: 2 });
    assert.equal(body.expenses[0].title, 'Notebook');
  });

  it('filters by category and pages results', async () => {
    const filtered = await json(await request('/expenses?category=transport'));
    assert.equal(filtered.body.expenses.length, 1);
    assert.equal(filtered.body.expenses[0].id, '11111111-1111-4111-8111-111111111111');

    const paged = await json(await request('/expenses?limit=1&offset=1'));
    assert.equal(paged.body.expenses.length, 1);
    assert.equal(paged.body.expenses[0].title, 'Bus pass');
  });

  it('rejects invalid query parameters', async () => {
    const { status, body } = await json(await request('/expenses?limit=0'));
    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.equal(body.error.details.limit, 'must be an integer between 1 and 500');
  });

  it('creates an expense', async () => {
    const response = await request('/expenses', {
      method: 'POST',
      body: JSON.stringify({ title: '  Morning coffee ', amount: 4.5, category: 'food' }),
    });
    const { status, body } = await json(response);

    assert.equal(status, 201);
    assert.match(body.id, UUID_PATTERN);
    assert.equal(body.title, 'Morning coffee');
    assert.equal(body.amount, 4.5);
    assert.equal(body.category, 'food');
    assert.ok(body.occurredAt);
    assert.ok(body.createdAt);
    assert.equal(response.headers.get('location'), `${base}/expenses/${body.id}`);
  });

  it('stores a supplied occurredAt separately from createdAt', async () => {
    const occurredAt = '2026-02-14T18:05:00.000Z';
    const { status, body } = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: 'Late lunch', amount: 9, category: 'food', occurredAt }),
      }),
    );

    assert.equal(status, 201);
    assert.equal(body.occurredAt, occurredAt);
    assert.notEqual(body.createdAt, occurredAt);
  });

  it('changes when an expense happened with PATCH', async () => {
    const created = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: 'Cinema', amount: 14, category: 'other' }),
      }),
    );

    const occurredAt = '2025-12-24T21:15:00.000Z';
    const patched = await json(
      await request(`/expenses/${created.body.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ occurredAt }),
      }),
    );

    assert.equal(patched.status, 200);
    assert.equal(patched.body.occurredAt, occurredAt);
    assert.equal(patched.body.createdAt, created.body.createdAt);
  });

  it('rejects an invalid occurredAt', async () => {
    const { status, body } = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: 'Bad date', amount: 1, category: 'food', occurredAt: 'yesterday' }),
      }),
    );

    assert.equal(status, 400);
    assert.equal(body.error.details.occurredAt, 'must be an ISO 8601 timestamp');
  });

  it('rejects an invalid create payload with field details', async () => {
    const { status, body } = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: '', amount: -1, category: 'food', extra: true }),
      }),
    );

    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(body.error.details, {
      title: 'is required',
      amount: 'must be greater than 0',
      extra: 'is not a recognized field',
    });
  });

  it('rejects malformed JSON', async () => {
    const { status, body } = await json(
      await request('/expenses', {
        method: 'POST',
        body: '{"title":',
      }),
    );

    assert.equal(status, 400);
    assert.equal(body.error.code, 'INVALID_JSON');
  });

  it('rejects bodies over the configured limit', async () => {
    const { status, body } = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: 'x'.repeat(20_000), amount: 1, category: 'food' }),
      }),
    );

    assert.equal(status, 413);
    assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE');
  });

  it('updates an expense with PATCH', async () => {
    const created = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: 'Lunch', amount: 12, category: 'food' }),
      }),
    );

    const patched = await json(
      await request(`/expenses/${created.body.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ amount: 9.99, category: 'other' }),
      }),
    );

    assert.equal(patched.status, 200);
    assert.equal(patched.body.title, 'Lunch');
    assert.equal(patched.body.amount, 9.99);
    assert.equal(patched.body.category, 'other');
  });

  it('replaces an expense with PUT', async () => {
    const created = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: 'Taxi', amount: 18, category: 'transport' }),
      }),
    );

    const replaced = await json(
      await request(`/expenses/${created.body.id}`, {
        method: 'PUT',
        body: JSON.stringify({ title: 'Train', amount: 6.25, category: 'transport' }),
      }),
    );

    assert.equal(replaced.status, 200);
    assert.equal(replaced.body.title, 'Train');
    assert.equal(replaced.body.amount, 6.25);
  });

  it('requires every field for PUT', async () => {
    const { status, body } = await json(
      await request('/expenses/11111111-1111-4111-8111-111111111111', {
        method: 'PUT',
        body: JSON.stringify({ title: 'Only a title' }),
      }),
    );

    assert.equal(status, 400);
    assert.equal(body.error.details.amount, 'must be a number');
  });

  it('returns 404 for unknown and malformed ids', async () => {
    const unknown = await json(
      await request('/expenses/33333333-3333-4333-8333-333333333333'),
    );
    assert.equal(unknown.status, 404);
    assert.equal(unknown.body.error.code, 'NOT_FOUND');

    const malformed = await json(await request('/expenses/not-a-uuid'));
    assert.equal(malformed.status, 404);

    const patched = await json(
      await request('/expenses/33333333-3333-4333-8333-333333333333', {
        method: 'PATCH',
        body: JSON.stringify({ amount: 1 }),
      }),
    );
    assert.equal(patched.status, 404);
  });

  it('deletes an expense', async () => {
    const created = await json(
      await request('/expenses', {
        method: 'POST',
        body: JSON.stringify({ title: 'Snack', amount: 2, category: 'food' }),
      }),
    );

    const deleted = await request(`/expenses/${created.body.id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 204);

    const secondDelete = await json(await request(`/expenses/${created.body.id}`, { method: 'DELETE' }));
    assert.equal(secondDelete.status, 404);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const { status, body } = await json(await request('/does-not-exist'));
    assert.equal(status, 404);
    assert.equal(body.error.code, 'NOT_FOUND');
  });

  it('answers CORS preflight requests', async () => {
    const response = await fetch(`${base}/expenses`, {
      method: 'OPTIONS',
      headers: {
        origin: 'http://localhost:8081',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,x-api-key',
      },
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
  });

  it('marks responses as non cacheable', async () => {
    const response = await request('/expenses');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

describe('expense API in production without API_KEY', () => {
  let server;
  let base;

  before(async () => {
    const app = createApp({
      config: makeConfig({ isProduction: true, apiKey: '' }),
      repository: createMemoryExpenseRepository(),
      checkDatabase: async () => 'not_configured',
    });
    ({ server, base } = await startServer(app));
  });

  after(async () => {
    await closeServer(server);
  });

  it('fails closed instead of exposing expense data', async () => {
    const response = await fetch(`${base}/expenses`);
    assert.equal(response.status, 503);

    const body = await response.json();
    assert.equal(body.error.code, 'SERVICE_UNAVAILABLE');
  });

  it('reports degraded health when the database is not configured', async () => {
    const response = await fetch(`${base}/health`);
    assert.equal(response.status, 503);

    const body = await response.json();
    assert.equal(body.status, 'degraded');
    assert.equal(body.database, 'not_configured');
  });
});
