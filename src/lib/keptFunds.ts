/** The cookie T1f's "Keep as a fund" writes: the funds not to ask about again, read with the page so nothing moves. */
export const KEPT_FUNDS_COOKIE = "pocket-kept-funds";

/** The fund ids in the cookie's value (dot-separated). */
export function keptFunds(value: string | undefined): Set<string> {
  return new Set((value ?? "").split(".").filter((id) => /^[0-9a-f-]{36}$/i.test(id)));
}
