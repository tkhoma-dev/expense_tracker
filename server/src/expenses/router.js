/**
 * Expense routes. Mounted at /expenses.
 *
 *   GET    /expenses            list (category filter, limit/offset paging)
 *   POST   /expenses            create
 *   GET    /expenses/:id        read one
 *   PATCH  /expenses/:id        partial update
 *   PUT    /expenses/:id        full replace
 *   DELETE /expenses/:id        delete
 */

import express from 'express';

import { HttpError } from '../errors.js';
import {
  parseCreateInput,
  parseExpenseId,
  parseListQuery,
  parseReplaceInput,
  parseUpdateInput,
} from './validation.js';

function expenseNotFound() {
  return new HttpError(404, 'NOT_FOUND', 'Expense not found.');
}

function locationFor(req, id) {
  return `${req.protocol}://${req.get('host')}/expenses/${id}`;
}

export function createExpensesRouter({ repository, requireApiKey }) {
  const router = express.Router();

  router.use(requireApiKey);

  router.get('/', async (req, res) => {
    const query = parseListQuery(req.query);
    const expenses = await repository.list(query);

    res.json({
      expenses,
      pagination: {
        limit: query.limit,
        offset: query.offset,
        returned: expenses.length,
      },
    });
  });

  router.post('/', async (req, res) => {
    const input = parseCreateInput(req.body);
    const expense = await repository.create(input);

    res.status(201).location(locationFor(req, expense.id)).json(expense);
  });

  router.get('/:id', async (req, res) => {
    const id = parseExpenseId(req.params.id);
    const expense = await repository.findById(id);

    if (!expense) {
      throw expenseNotFound();
    }

    res.json(expense);
  });

  router.patch('/:id', async (req, res) => {
    const id = parseExpenseId(req.params.id);
    const changes = parseUpdateInput(req.body);
    const expense = await repository.update(id, changes);

    if (!expense) {
      throw expenseNotFound();
    }

    res.json(expense);
  });

  router.put('/:id', async (req, res) => {
    const id = parseExpenseId(req.params.id);
    const replacement = parseReplaceInput(req.body);
    const expense = await repository.update(id, replacement);

    if (!expense) {
      throw expenseNotFound();
    }

    res.json(expense);
  });

  router.delete('/:id', async (req, res) => {
    const id = parseExpenseId(req.params.id);
    const removed = await repository.remove(id);

    if (!removed) {
      throw expenseNotFound();
    }

    res.status(204).end();
  });

  return router;
}
