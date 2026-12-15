export type CategoryId =
  | 'food'
  | 'transport'
  | 'shopping'
  | 'bills'
  | 'pharmacy'
  | 'holiday'
  | 'other';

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
  { id: 'pharmacy', label: 'Pharmacy', emoji: '💊' },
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

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAY_LABELS = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

/** True when both dates fall in the same calendar month and year, in local time. */
export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

/** True when both dates fall on the same calendar day, in local time. */
export function isSameDay(a: Date, b: Date): boolean {
  return isSameMonth(a, b) && a.getDate() === b.getDate();
}

/** "December 2026" for the given date, in local time. */
export function formatMonth(date: Date): string {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * The moment an expense is filed under: when it happened, falling back to when
 * it was created. Returns `null` when neither timestamp is readable.
 */
export function expenseDate(expense: Expense): Date | null {
  return parseTimestamp(expense.occurredAt) ?? parseTimestamp(expense.createdAt);
}

/** Expenses that share one calendar day, newest day first. */
export type DayGroup = {
  /** Stable list key: `YYYY-MM-DD`, or `unknown`. */
  key: string;
  /** Midnight local time of the day, or `null` when no date could be read. */
  date: Date | null;
  expenses: Expense[];
};

/**
 * Groups expenses by the local calendar day they belong to. Days are returned
 * newest first, and each day's expenses newest first.
 */
export function groupByDay(expenses: Expense[]): DayGroup[] {
  const groups = new Map<string, DayGroup>();

  for (const expense of expenses) {
    const date = expenseDate(expense);
    const key = date
      ? `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
      : 'unknown';

    const group = groups.get(key);

    if (group) {
      group.expenses.push(expense);
    } else {
      groups.set(key, {
        key,
        date: date
          ? new Date(date.getFullYear(), date.getMonth(), date.getDate())
          : null,
        expenses: [expense],
      });
    }
  }

  const result = [...groups.values()];

  for (const group of result) {
    group.expenses.sort(
      (a, b) => (expenseDate(b)?.getTime() ?? 0) - (expenseDate(a)?.getTime() ?? 0),
    );
  }

  return result.sort(
    (a, b) =>
      (b.date?.getTime() ?? Number.NEGATIVE_INFINITY) -
      (a.date?.getTime() ?? Number.NEGATIVE_INFINITY),
  );
}

/** "Today", "Yesterday", "Mon, Dec 14", or "Mon, Dec 14, 2025". */
export function formatDayLabel(date: Date | null, now = new Date()): string {
  if (!date) {
    return 'Unknown date';
  }

  if (isSameDay(date, now)) {
    return 'Today';
  }

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

  if (isSameDay(date, yesterday)) {
    return 'Yesterday';
  }

  const day = `${WEEKDAY_LABELS[date.getDay()]}, ${MONTH_LABELS[date.getMonth()]} ${date.getDate()}`;

  return date.getFullYear() === now.getFullYear()
    ? day
    : `${day}, ${date.getFullYear()}`;
}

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

/**
 * Formats a timestamp as a local time-only label like "1:05 PM". Returns `null`
 * for missing or unparseable timestamps.
 */
export function formatTime(
  value: string | Date | null | undefined,
): string | null {
  const date = parseTimestamp(value);

  if (!date) {
    return null;
  }

  const hours24 = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const meridiem = hours24 < 12 ? 'AM' : 'PM';
  const hours = hours24 % 12 === 0 ? 12 : hours24 % 12;

  return `${hours}:${minutes} ${meridiem}`;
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
