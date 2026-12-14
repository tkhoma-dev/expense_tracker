export type CategoryId = 'food' | 'transport' | 'shopping' | 'bills' | 'holiday' | 'other';

export type Category = {
  id: CategoryId;
  label: string;
  emoji: string;
};

/** An expense as returned by the REST API. */
export type Expense = {
  id: string;
  title: string;
  amount: number;
  category: CategoryId;
  createdAt: string;
  updatedAt: string;
};

/** The fields the client sends when creating an expense. */
export type NewExpense = Pick<Expense, 'title' | 'amount' | 'category'>;

export const CATEGORIES: readonly Category[] = [
  { id: 'food', label: 'Food', emoji: '🍜' },
  { id: 'transport', label: 'Transport', emoji: '🚌' },
  { id: 'shopping', label: 'Shopping', emoji: '🛍️' },
  { id: 'bills', label: 'Bills', emoji: '🧾' },
  { id: 'holiday', label: 'Holiday', emoji: '🏖️' },
  { id: 'other', label: 'Other', emoji: '✨' },
];

const categoryById = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category]),
) as Record<CategoryId, Category>;

export function getCategory(id: CategoryId): Category {
  return categoryById[id];
}

export function formatCurrency(amount: number): string {
  const [whole, cents] = Math.abs(amount).toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${amount < 0 ? '-' : ''}$${grouped}.${cents}`;
}
