/**
 * REST client for the Expense Tracker API.
 *
 * Configure it with `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_API_KEY` in
 * `client/.env` (see `.env.example`). Expo inlines these variables at bundle
 * time, so restart the dev server after changing them.
 */

import { Platform } from 'react-native';

import type { Expense, ExpenseChanges, NewExpense } from './expenses';

// Android emulators reach the host machine through 10.0.2.2, not localhost.
const DEFAULT_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE_URL
).replace(/\/+$/, '');

const API_KEY = process.env.EXPO_PUBLIC_API_KEY ?? '';
const REQUEST_TIMEOUT_MS = 15_000;

type ApiErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string>;
  };
};

type ListExpensesResponse = {
  expenses: Expense[];
  pagination: {
    limit: number;
    offset: number;
    returned: number;
  };
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    code = 'REQUEST_FAILED',
    details?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** A user-facing message for any failure coming out of the API layer. */
export function toErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.details && Object.keys(error.details).length > 0) {
      return Object.entries(error.details)
        .map(([field, detail]) => `${field}: ${detail}`)
        .join('\n');
    }

    return error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Something went wrong. Try again.';
}

async function request<T>(
  path: string,
  { method = 'GET', body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (API_KEY) {
    headers['x-api-key'] = API_KEY;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError(
        0,
        'The server took too long to respond. Try again.',
        'TIMEOUT',
      );
    }

    throw new ApiError(
      0,
      `Can't reach the expense server at ${API_BASE_URL}. Check the API URL and your connection.`,
      'NETWORK_ERROR',
    );
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const raw = await response.text();
  let payload: unknown = undefined;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok) {
    const apiError = (payload as ApiErrorPayload | undefined)?.error;
    throw new ApiError(
      response.status,
      apiError?.message ?? `Request failed with status ${response.status}.`,
      apiError?.code ?? 'REQUEST_FAILED',
      apiError?.details,
    );
  }

  if (payload === undefined) {
    throw new ApiError(
      response.status,
      'The server returned an unexpected response.',
      'INVALID_RESPONSE',
    );
  }

  return payload as T;
}

/**
 * List the newest expenses first. Asks for the API's maximum page so the
 * analytics view sees the whole history, not just the first screen.
 */
export async function listExpenses(): Promise<Expense[]> {
  const response = await request<ListExpensesResponse>('/expenses?limit=500');

  if (!Array.isArray(response.expenses)) {
    throw new ApiError(
      200,
      'The server returned an unexpected response.',
      'INVALID_RESPONSE',
    );
  }

  return response.expenses;
}

/** Create an expense and return the stored record, including its id. */
export function createExpense(expense: NewExpense): Promise<Expense> {
  return request<Expense>('/expenses', { method: 'POST', body: expense });
}

/** Update some fields of an expense and return the stored record. */
export function updateExpense(
  id: string,
  changes: ExpenseChanges,
): Promise<Expense> {
  return request<Expense>(`/expenses/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: changes,
  });
}

/** Delete an expense. Resolves once the server confirms the deletion. */
export async function deleteExpense(id: string): Promise<void> {
  await request<void>(`/expenses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
