/** What Analytics counts (B7g, R136): everything Expenses lists, or only what Left to spend counts. */
export type AnalyticsScope = "everything" | "budget";

/**
 * Remembers the Analytics choice for a year (B7f "The choice is remembered"); the server reads it so the
 * page opens on it with no flash. A plain module: a constant from a "use client" file is only a reference
 * on the server.
 */
export const ANALYTICS_SCOPE_COOKIE = "analytics-scope";
