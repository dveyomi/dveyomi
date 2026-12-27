/** The part of a link that says which expense was just added: "/expenses#added-<id>" (R148). The server never needs it back. */
const ADDED = "added-";

/** `path` (in-app, already checked), carrying the new expense's id. */
export function withAdded(path: string, id: string): string {
  return `${path.split("#")[0]}#${ADDED}${id}`;
}

/** The id a link's hash carries, or null for any other hash. */
export function addedIn(hash: string): string | null {
  return hash.startsWith(`#${ADDED}`) ? hash.slice(ADDED.length + 1) || null : null;
}
