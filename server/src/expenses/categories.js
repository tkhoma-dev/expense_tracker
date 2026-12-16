/**
 * The category ids mirror `src/expenses.ts` in the Expo client. The database
 * check constraint in `db.js` is generated from this list.
 */

export const CATEGORY_IDS = ['food', 'transport', 'shopping', 'bills', 'pharmacy', 'holiday', 'charity', 'other'];

export const DEFAULT_CATEGORY = 'food';
