/**
 * The category ids mirror `src/expenses.ts` in the Expo client. The database
 * check constraint in `db.js` has to stay in sync with this list.
 */

export const CATEGORY_IDS = ['food', 'transport', 'shopping', 'bills', 'other'];

export const DEFAULT_CATEGORY = 'food';
