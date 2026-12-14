export type CategoryId = 'food' | 'transport' | 'shopping' | 'bills' | 'holiday' | 'other';

export type Category = {
  id: CategoryId;
  label: string;
  emoji: string;
};

export type Expense = {
  id: string;
  title: string;
  amount: number;
  category: CategoryId;
};

export type NewExpense = Omit<Expense, 'id'>;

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

export const SEED_EXPENSES: Expense[] = [
  { id: 'seed-1', title: 'Morning coffee', amount: 4.5, category: 'food' },
  { id: 'seed-2', title: 'Bus pass', amount: 32, category: 'transport' },
  { id: 'seed-3', title: 'Notebook', amount: 7.99, category: 'shopping' },
];

export function createExpenseId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function formatCurrency(amount: number): string {
  const [whole, cents] = Math.abs(amount).toFixed(2).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${amount < 0 ? '-' : ''}$${grouped}.${cents}`;
}
