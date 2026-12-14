/**
 * Request validation for expense endpoints. Every parser returns a clean,
 * fully typed input object or throws a 400 HttpError with per-field details.
 */

import { HttpError } from '../errors.js';
import { CATEGORY_IDS } from './categories.js';

const MAX_TITLE_LENGTH = 120;
const MAX_AMOUNT = 9_999_999.99;
const MAX_LIMIT = 500;
const DEFAULT_LIMIT = 100;
const MAX_OFFSET = 1_000_000;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INTEGER_PATTERN = /^\d+$/;

function throwIfInvalid(errors, message) {
  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', message, { details: errors });
  }
}

function requireObjectBody(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }

  return body;
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function rejectUnknownFields(body, allowed, errors) {
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) {
      errors[key] = 'is not a recognized field';
    }
  }
}

function parseTitle(value, errors) {
  if (typeof value !== 'string') {
    errors.title = 'must be a string';
    return undefined;
  }

  const title = value.trim();

  if (title.length === 0) {
    errors.title = 'is required';
    return undefined;
  }

  if (title.length > MAX_TITLE_LENGTH) {
    errors.title = `must be at most ${MAX_TITLE_LENGTH} characters`;
    return undefined;
  }

  return title;
}

function parseAmount(value, errors) {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;

  if (!Number.isFinite(parsed)) {
    errors.amount = 'must be a number';
    return undefined;
  }

  const rounded = Math.round((parsed + Number.EPSILON) * 100) / 100;

  if (rounded <= 0) {
    errors.amount = 'must be greater than 0';
    return undefined;
  }

  if (rounded > MAX_AMOUNT) {
    errors.amount = `must be at most ${MAX_AMOUNT.toFixed(2)}`;
    return undefined;
  }

  return rounded;
}

function parseCategory(value, errors) {
  if (typeof value !== 'string' || !CATEGORY_IDS.includes(value)) {
    errors.category = `must be one of: ${CATEGORY_IDS.join(', ')}`;
    return undefined;
  }

  return value;
}

function parseOccurredAt(value, errors) {
  if (typeof value !== 'string' || value.trim() === '') {
    errors.occurredAt = 'must be an ISO 8601 timestamp';
    return undefined;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    errors.occurredAt = 'must be an ISO 8601 timestamp';
    return undefined;
  }

  return date.toISOString();
}

const EXPENSE_FIELDS = new Set(['title', 'amount', 'category', 'occurredAt']);

export function parseCreateInput(body) {
  const input = requireObjectBody(body);
  const errors = {};

  rejectUnknownFields(input, EXPENSE_FIELDS, errors);
  const title = parseTitle(input.title, errors);
  const amount = parseAmount(input.amount, errors);
  const category = parseCategory(input.category, errors);
  const occurredAt = hasOwn(input, 'occurredAt')
    ? parseOccurredAt(input.occurredAt, errors)
    : undefined;

  throwIfInvalid(errors, 'Expense could not be created.');

  const expense = { title, amount, category };
  if (occurredAt !== undefined) {
    expense.occurredAt = occurredAt;
  }

  return expense;
}

export function parseUpdateInput(body) {
  const input = requireObjectBody(body);
  const errors = {};

  rejectUnknownFields(input, EXPENSE_FIELDS, errors);

  const changes = {};
  if (hasOwn(input, 'title')) {
    changes.title = parseTitle(input.title, errors);
  }
  if (hasOwn(input, 'amount')) {
    changes.amount = parseAmount(input.amount, errors);
  }
  if (hasOwn(input, 'category')) {
    changes.category = parseCategory(input.category, errors);
  }
  if (hasOwn(input, 'occurredAt')) {
    changes.occurredAt = parseOccurredAt(input.occurredAt, errors);
  }

  throwIfInvalid(errors, 'Expense could not be updated.');

  if (Object.keys(changes).length === 0) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Provide at least one of: title, amount, category, occurredAt.',
    );
  }

  return changes;
}

export function parseReplaceInput(body) {
  const input = requireObjectBody(body);
  const errors = {};

  rejectUnknownFields(input, EXPENSE_FIELDS, errors);
  const title = parseTitle(input.title, errors);
  const amount = parseAmount(input.amount, errors);
  const category = parseCategory(input.category, errors);
  const occurredAt = hasOwn(input, 'occurredAt')
    ? parseOccurredAt(input.occurredAt, errors)
    : undefined;

  throwIfInvalid(errors, 'Expense could not be replaced.');

  const expense = { title, amount, category };
  if (occurredAt !== undefined) {
    expense.occurredAt = occurredAt;
  }

  return expense;
}

export function parseExpenseId(value) {
  if (typeof value === 'string' && UUID_PATTERN.test(value)) {
    return value.toLowerCase();
  }

  throw new HttpError(404, 'NOT_FOUND', 'Expense not found.');
}

function parseBoundedInteger(raw, { field, min, max, fallback }, errors) {
  if (raw === undefined) {
    return fallback;
  }

  if (typeof raw !== 'string' || !INTEGER_PATTERN.test(raw)) {
    errors[field] = `must be an integer between ${min} and ${max}`;
    return undefined;
  }

  const value = Number(raw);

  if (value < min || value > max) {
    errors[field] = `must be an integer between ${min} and ${max}`;
    return undefined;
  }

  return value;
}

export function parseListQuery(query = {}) {
  const errors = {};
  let category;

  if (query.category !== undefined) {
    if (typeof query.category !== 'string') {
      errors.category = 'must be a single value';
    } else if (!CATEGORY_IDS.includes(query.category)) {
      errors.category = `must be one of: ${CATEGORY_IDS.join(', ')}`;
    } else {
      category = query.category;
    }
  }

  const limit = parseBoundedInteger(
    query.limit,
    { field: 'limit', min: 1, max: MAX_LIMIT, fallback: DEFAULT_LIMIT },
    errors,
  );
  const offset = parseBoundedInteger(
    query.offset,
    { field: 'offset', min: 0, max: MAX_OFFSET, fallback: 0 },
    errors,
  );

  throwIfInvalid(errors, 'Query parameters are invalid.');

  return { category, limit, offset };
}
