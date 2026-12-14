/**
 * Repository tests against a real Postgres database.
 *
 *   TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/expense_test npm test
 *
 * Skipped when TEST_DATABASE_URL is not set. The suite deletes every row in the
 * expenses table, so point it at a scratch database only.
 */

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createDatabase } from '../src/db.js';
import { createExpenseRepository } from '../src/expenses/repository.js';

const connectionString = process.env.TEST_DATABASE_URL;

describe('postgres expense repository', { skip: !connectionString && 'TEST_DATABASE_URL is not set' }, () => {
  let db;
  let repository;

  before(async () => {
    db = createDatabase(connectionString);
    await db.ensureSchema();
    repository = createExpenseRepository(db);
  });

  after(async () => {
    await db?.close();
  });

  beforeEach(async () => {
    await db.query('delete from expenses');
  });

  it('creates and reads an expense with a numeric amount', async () => {
    const created = await repository.create({ title: 'Coffee', amount: 4.5, category: 'food' });

    assert.match(created.id, /^[0-9a-f-]{36}$/);
    assert.equal(created.title, 'Coffee');
    assert.equal(created.amount, 4.5);
    assert.equal(typeof created.amount, 'number');
    assert.ok(!Number.isNaN(Date.parse(created.createdAt)));
    assert.ok(!Number.isNaN(Date.parse(created.occurredAt)));

    const found = await repository.findById(created.id);
    assert.deepEqual(found, created);
  });

  it('stores the occurredAt it is given and can change it later', async () => {
    const occurredAt = '2025-11-02T08:00:00.000Z';
    const created = await repository.create({
      title: 'Backdated',
      amount: 3,
      category: 'food',
      occurredAt,
    });

    assert.equal(created.occurredAt, occurredAt);
    assert.notEqual(created.createdAt, created.occurredAt);

    const updated = await repository.update(created.id, { occurredAt: '2025-10-01T12:00:00.000Z' });

    assert.equal(updated.occurredAt, '2025-10-01T12:00:00.000Z');
    assert.equal(updated.createdAt, created.createdAt);
  });

  it('defaults occurredAt to the creation time', async () => {
    const created = await repository.create({ title: 'Now', amount: 1, category: 'food' });

    assert.ok(
      Math.abs(new Date(created.occurredAt) - new Date(created.createdAt)) < 1000,
      'occurredAt should default to created_at',
    );
  });

  it('lists newest first and filters by category', async () => {
    await repository.create({ title: 'One', amount: 1, category: 'food' });
    await repository.create({ title: 'Two', amount: 2, category: 'bills' });
    await repository.create({ title: 'Three', amount: 3, category: 'food' });

    const all = await repository.list({ limit: 10, offset: 0 });
    assert.equal(all.length, 3);

    const food = await repository.list({ category: 'food', limit: 10, offset: 0 });
    assert.deepEqual(food.map((expense) => expense.title).sort(), ['One', 'Three']);

    const page = await repository.list({ limit: 1, offset: 1 });
    assert.equal(page.length, 1);
    assert.equal(page[0].id, all[1].id);
  });

  it('updates only the provided fields and bumps updatedAt', async () => {
    const created = await repository.create({ title: 'Old', amount: 5, category: 'food' });

    const updated = await repository.update(created.id, { amount: 12.75 });

    assert.equal(updated.title, 'Old');
    assert.equal(updated.amount, 12.75);
    assert.equal(updated.category, 'food');
    assert.ok(new Date(updated.updatedAt) >= new Date(created.updatedAt));
  });

  it('returns null when updating a missing expense', async () => {
    const result = await repository.update('00000000-0000-4000-8000-000000000000', { title: 'Nope' });
    assert.equal(result, null);
  });

  it('deletes an expense once', async () => {
    const created = await repository.create({ title: 'Gone', amount: 1, category: 'other' });

    assert.equal(await repository.remove(created.id), true);
    assert.equal(await repository.remove(created.id), false);
    assert.equal(await repository.findById(created.id), null);
  });

  it('enforces the amount check constraint', async () => {
    await assert.rejects(() => repository.create({ title: 'Bad', amount: 0, category: 'food' }));
  });
});
