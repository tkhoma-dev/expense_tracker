import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HttpError } from '../src/errors.js';
import {
  parseCreateInput,
  parseExpenseId,
  parseListQuery,
  parseReplaceInput,
  parseUpdateInput,
} from '../src/expenses/validation.js';

function expectValidationError(fn, details) {
  assert.throws(fn, (error) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.deepEqual(error.details, details);
    return true;
  });
}

describe('parseCreateInput', () => {
  it('accepts a valid expense and trims the title', () => {
    const input = parseCreateInput({
      title: '  Morning coffee ',
      amount: 4.5,
      category: 'food',
    });

    assert.deepEqual(input, { title: 'Morning coffee', amount: 4.5, category: 'food' });
  });

  it('rounds amounts to two decimals', () => {
    assert.equal(parseCreateInput({ title: 'Tea', amount: 3.005, category: 'food' }).amount, 3.01);
  });

  it('accepts numeric strings so form encoded clients work', () => {
    assert.equal(parseCreateInput({ title: 'Tea', amount: '12.30', category: 'food' }).amount, 12.3);
  });

  it('omits occurredAt from the result when it is not provided', () => {
    const input = parseCreateInput({ title: 'Tea', amount: 1, category: 'food' });
    assert.equal('occurredAt' in input, false);
  });

  it('accepts an occurredAt on create', () => {
    const input = parseCreateInput({
      title: 'Tea',
      amount: 1,
      category: 'food',
      occurredAt: '2026-02-14T18:05:00.000Z',
    });

    assert.equal(input.occurredAt, '2026-02-14T18:05:00.000Z');
  });

  it('rejects a missing title, amount and category', () => {
    expectValidationError(() => parseCreateInput({}), {
      title: 'must be a string',
      amount: 'must be a number',
      category: 'must be one of: food, transport, shopping, bills, pharmacy, holiday, charity, household, other',
    });
  });

  it('rejects non object bodies', () => {
    assert.throws(() => parseCreateInput(undefined), (error) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 400);
      assert.equal(error.message, 'Request body must be a JSON object.');
      return true;
    });
    assert.throws(() => parseCreateInput([]), (error) => error.message === 'Request body must be a JSON object.');
  });

  it('rejects blank titles and titles over 120 characters', () => {
    expectValidationError(() => parseCreateInput({ title: '   ', amount: 1, category: 'food' }), {
      title: 'is required',
    });
    expectValidationError(
      () => parseCreateInput({ title: 'x'.repeat(121), amount: 1, category: 'food' }),
      { title: 'must be at most 120 characters' },
    );
  });

  it('rejects zero, negative, non numeric and out of range amounts', () => {
    expectValidationError(() => parseCreateInput({ title: 'x', amount: 0, category: 'food' }), {
      amount: 'must be greater than 0',
    });
    expectValidationError(() => parseCreateInput({ title: 'x', amount: -2, category: 'food' }), {
      amount: 'must be greater than 0',
    });
    expectValidationError(
      () => parseCreateInput({ title: 'x', amount: 'lots', category: 'food' }),
      { amount: 'must be a number' },
    );
    expectValidationError(
      () => parseCreateInput({ title: 'x', amount: 10_000_000, category: 'food' }),
      { amount: 'must be at most 9999999.99' },
    );
  });

  it('rejects unknown categories and unknown fields', () => {
    expectValidationError(
      () => parseCreateInput({ title: 'x', amount: 1, category: 'Food' }),
      { category: 'must be one of: food, transport, shopping, bills, pharmacy, holiday, charity, household, other' },
    );
    expectValidationError(
      () => parseCreateInput({ title: 'x', amount: 1, category: 'food', id: 'abc' }),
      { id: 'is not a recognized field' },
    );
  });
});

describe('parseUpdateInput', () => {
  it('returns only the provided fields', () => {
    assert.deepEqual(parseUpdateInput({ amount: 9.99 }), { amount: 9.99 });
  });

  it('allows clearing nothing: an empty body is rejected', () => {
    assert.throws(() => parseUpdateInput({}), (error) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 400);
      assert.equal(error.message, 'Provide at least one of: title, amount, category, occurredAt.');
      assert.equal(error.details, undefined);
      return true;
    });
  });

  it('still validates provided fields', () => {
    expectValidationError(() => parseUpdateInput({ title: '' }), { title: 'is required' });
  });

  it('accepts an ISO occurredAt and normalizes it to UTC', () => {
    assert.deepEqual(parseUpdateInput({ occurredAt: '2026-03-01T10:30:00+02:00' }), {
      occurredAt: '2026-03-01T08:30:00.000Z',
    });
  });

  it('rejects an invalid occurredAt', () => {
    expectValidationError(() => parseUpdateInput({ occurredAt: 'last tuesday' }), {
      occurredAt: 'must be an ISO 8601 timestamp',
    });
    expectValidationError(() => parseUpdateInput({ occurredAt: 1_700_000_000 }), {
      occurredAt: 'must be an ISO 8601 timestamp',
    });
  });
});

describe('parseReplaceInput', () => {
  it('requires every field', () => {
    expectValidationError(() => parseReplaceInput({ title: 'Rent' }), {
      amount: 'must be a number',
      category: 'must be one of: food, transport, shopping, bills, pharmacy, holiday, charity, household, other',
    });
  });
});

describe('parseListQuery', () => {
  it('uses defaults when nothing is provided', () => {
    assert.deepEqual(parseListQuery({}), { category: undefined, limit: 100, offset: 0 });
  });

  it('parses category, limit and offset', () => {
    assert.deepEqual(parseListQuery({ category: 'bills', limit: '5', offset: '10' }), {
      category: 'bills',
      limit: 5,
      offset: 10,
    });
  });

  it('rejects repeated, unknown, out of range and non integer values', () => {
    expectValidationError(() => parseListQuery({ category: ['food', 'bills'] }), {
      category: 'must be a single value',
    });
    expectValidationError(() => parseListQuery({ limit: '0' }), {
      limit: 'must be an integer between 1 and 500',
    });
    expectValidationError(() => parseListQuery({ offset: '-1' }), {
      offset: 'must be an integer between 0 and 1000000',
    });
    expectValidationError(() => parseListQuery({ limit: '5.5' }), {
      limit: 'must be an integer between 1 and 500',
    });
  });
});

describe('parseExpenseId', () => {
  it('accepts a uuid and lowercases it', () => {
    assert.equal(
      parseExpenseId('9F1F5A52-0F61-4B25-9F47-8C6C6A0C31A5'),
      '9f1f5a52-0f61-4b25-9f47-8c6c6a0c31a5',
    );
  });

  it('treats malformed ids as not found', () => {
    assert.throws(() => parseExpenseId('not-a-uuid'), (error) => {
      assert.ok(error instanceof HttpError);
      assert.equal(error.status, 404);
      assert.equal(error.code, 'NOT_FOUND');
      return true;
    });
  });
});
