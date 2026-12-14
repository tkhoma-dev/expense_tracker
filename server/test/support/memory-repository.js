/**
 * In-memory implementation of the repository contract used by the API tests.
 * Keeps tests fast and independent of Postgres.
 */

import { randomUUID } from 'node:crypto';

function clone(expense) {
  return { ...expense };
}

export function createMemoryExpenseRepository(seed = []) {
  const store = new Map();

  seed.forEach((expense, index) => {
    const timestamp = new Date(Date.UTC(2026, 0, 1, 0, 0, 0, index)).toISOString();
    store.set(expense.id, {
      occurredAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
      ...expense,
      amount: Number(expense.amount),
    });
  });

  return {
    async list({ category, limit, offset }) {
      const matching = [...store.values()]
        .filter((expense) => !category || expense.category === category)
        .sort((a, b) => {
          if (a.createdAt !== b.createdAt) {
            return a.createdAt < b.createdAt ? 1 : -1;
          }
          return a.id < b.id ? 1 : -1;
        });

      return matching.slice(offset, offset + limit).map(clone);
    },

    async findById(id) {
      const expense = store.get(id);
      return expense ? clone(expense) : null;
    },

    async create({ title, amount, category, occurredAt }) {
      const now = new Date().toISOString();
      const expense = {
        id: randomUUID(),
        title,
        amount,
        category,
        occurredAt: occurredAt ?? now,
        createdAt: now,
        updatedAt: now,
      };
      store.set(expense.id, expense);
      return clone(expense);
    },

    async update(id, changes) {
      const existing = store.get(id);
      if (!existing) {
        return null;
      }

      const updated = {
        ...existing,
        ...changes,
        updatedAt: new Date().toISOString(),
      };
      store.set(id, updated);
      return clone(updated);
    },

    async remove(id) {
      return store.delete(id);
    },
  };
}
