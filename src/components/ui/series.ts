/** Categorical series slots in fixed order (tokens --chart-1…8; a category keeps its own slot), plus the neutral "other". */
export type Series = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | "other";
/** The categorical slots, in order. */
export const SERIES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
