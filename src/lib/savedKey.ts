/**
 * The `key` for a form that edits something saved: it changes when the saved values do. Next first shows the screen as
 * it was last loaded (cacheComponents), then sends what's saved now, and a form's `useState` only reads the first, so
 * without a key it shows the values before the last save, and saving again puts them back.
 */
export const savedKey = (...values: unknown[]): string => JSON.stringify(values);
