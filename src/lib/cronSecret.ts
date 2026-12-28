import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Whether a scheduled job's request carries exactly `Bearer <CRON_SECRET>`, compared in constant
 * time. False whenever the secret isn't set. pg_cron has no session: this is the only way in.
 */
export function cronAuthorised(request: Request, secret = process.env.CRON_SECRET ?? ""): boolean {
  const header = request.headers.get("authorization");
  if (!secret || !header) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}
