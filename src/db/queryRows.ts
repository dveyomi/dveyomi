/**
 * The rows from `supabase db query --output-format json`. The CLI answers with a plain list, but
 * when it detects an AI assistant it wraps them as { boundary, rows, warning }: tests that only
 * read `.rows` passed in Claude sessions and failed everywhere else (GitHub's checks).
 */
export function queryRows<T>(json: string): T[] {
  const parsed = JSON.parse(json) as T[] | { rows: T[] };
  return Array.isArray(parsed) ? parsed : parsed.rows;
}
