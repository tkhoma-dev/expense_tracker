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
  /** When the expense happened. Editable, and defaults to the creation moment. */
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
};

/** The fields the client sends when creating an expense. */
export type NewExpense = Pick<Expense, 'title' | 'amount' | 'category'> & {
  /** ISO timestamp; omit to let the server use the current time. */
  occurredAt?: string;
};

/** The fields the client may change on an existing expense. */
export type ExpenseChanges = Partial<NewExpense>;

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

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/**
 * Parses an API timestamp into a `Date`, or `null` when it is missing or
 * unparseable. Accepts an existing `Date` so callers can pass either through.
 */
export function parseTimestamp(
  value: string | Date | null | undefined,
): Date | null {
  if (value === null || value === undefined) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Formats a timestamp as a local "Dec 14 at 6:04 PM" label. The year is only
 * included when the timestamp is not from the current year. Returns `null` for
 * missing or unparseable timestamps so callers can skip the line.
 */
export function formatDateTime(
  value: string | Date | null | undefined,
): string | null {
  const date = parseTimestamp(value);

  if (!date) {
    return null;
  }

  const month = MONTH_LABELS[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();
  const hours24 = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const meridiem = hours24 < 12 ? 'AM' : 'PM';
  const hours = hours24 % 12 === 0 ? 12 : hours24 % 12;

  const dayLabel =
    year === new Date().getFullYear()
      ? `${month} ${day}`
      : `${month} ${day}, ${year}`;

  return `${dayLabel} at ${hours}:${minutes} ${meridiem}`;
}

/** Keeps an amount field to digits and a single decimal separator. */
export function sanitizeAmount(raw: string): string {
  // Treat a comma as a thousands separator when a decimal point is present.
  const withDotSeparator =
    raw.includes(',') && raw.includes('.')
      ? raw.replace(/,/g, '')
      : raw.replace(/,/g, '.');
  const cleaned = withDotSeparator.replace(/[^0-9.]/g, '');
  const [whole = '', ...decimalParts] = cleaned.split('.');
  const decimals = decimalParts.join('').slice(0, 2);
  const wholePart = whole.slice(0, 9);
  return cleaned.includes('.') ? `${wholePart}.${decimals}` : wholePart;
}

/**
 * Turns a sanitized amount string into a positive number rounded to cents, or
 * `null` when the text is empty, zero, or not a number.
 */
export function parseAmountInput(raw: string): number | null {
  const parsed = Number.parseFloat(raw);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
}
