/**
 * Paths a signed-out visitor may open: sign-in, the auth round trip, the
 * privacy notice, the web app manifest (a phone reads it without the session
 * cookie when the app is saved to the home screen), and the scheduled jobs: the hourly recurring-payments run and
 * the weekly bank-holidays run (pg_cron has no session; each route checks
 * CRON_SECRET itself).
 */
export function isPublic(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/privacy" ||
    pathname === "/auth" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/api/cron/recurring" ||
    pathname === "/api/cron/bank-holidays" ||
    pathname.startsWith("/auth/")
  );
}

/**
 * API routes: the proxy lets these through signed out, so each answers with
 * its own 401 JSON (a redirect to the sign-in page means nothing to fetch).
 * Every route checks the session or its secret itself.
 */
export function isApiRoute(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}
