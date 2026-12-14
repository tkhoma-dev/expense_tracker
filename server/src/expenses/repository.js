/**
 * Postgres-backed expense repository. Rows are mapped to the shape the Expo
 * client already uses: { id, title, amount, category } plus timestamps.
 */

import { randomUUID } from 'node:crypto';

const COLUMNS = 'id, title, amount, category, occurred_at, created_at, updated_at';

/** Maps API field names to their column, so PATCH can accept camelCase input. */
const UPDATABLE_COLUMNS = {
  title: 'title',
  amount: 'amount',
  category: 'category',
  occurredAt: 'occurred_at',
};

function toIsoString(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toExpense(row) {
  return {
    id: row.id,
    title: row.title,
    // pg returns NUMERIC as a string to avoid precision loss; the API contract
    // (and the mobile client) expects a number.
    amount: Number(row.amount),
    category: row.category,
    occurredAt: toIsoString(row.occurred_at),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

export function createExpenseRepository(db) {
  async function findById(id) {
    const { rows } = await db.query(`select ${COLUMNS} from expenses where id = $1`, [id]);
    return rows[0] ? toExpense(rows[0]) : null;
  }

  async function list({ category, limit, offset }) {
    const params = [];
    let where = '';

    if (category) {
      params.push(category);
      where = `where category = $${params.length}`;
    }

    params.push(limit, offset);

    const { rows } = await db.query(
      `select ${COLUMNS}
         from expenses
         ${where}
        order by created_at desc, id desc
        limit $${params.length - 1} offset $${params.length}`,
      params,
    );

    return rows.map(toExpense);
  }

  async function create({ title, amount, category, occurredAt }) {
    const { rows } = await db.query(
      `insert into expenses (id, title, amount, category, occurred_at)
       values ($1, $2, $3, $4, coalesce($5::timestamptz, now()))
       returning ${COLUMNS}`,
      [randomUUID(), title, amount, category, occurredAt ?? null],
    );

    return toExpense(rows[0]);
  }

  async function update(id, changes) {
    const assignments = [];
    const params = [];

    for (const [field, column] of Object.entries(UPDATABLE_COLUMNS)) {
      if (changes[field] !== undefined) {
        params.push(changes[field]);
        assignments.push(`${column} = $${params.length}`);
      }
    }

    if (assignments.length === 0) {
      return findById(id);
    }

    params.push(id);

    const { rows } = await db.query(
      `update expenses
          set ${assignments.join(', ')}, updated_at = now()
        where id = $${params.length}
        returning ${COLUMNS}`,
      params,
    );

    return rows[0] ? toExpense(rows[0]) : null;
  }

  async function remove(id) {
    const result = await db.query('delete from expenses where id = $1', [id]);
    return result.rowCount > 0;
  }

  return { list, findById, create, update, remove };
}
