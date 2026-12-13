/**
 * Sorts a failed call to Claude into what the person can act on:
 * "noCredit" (the Anthropic account needs topping up), "badKey" (the key in
 * Vercel is wrong or revoked) or "other" (a passing problem; try again).
 */
export type VoiceFailure = "noCredit" | "badKey" | "other";

export function voiceFailure(e: unknown): VoiceFailure {
  if (!(e instanceof Error)) return "other";
  const status = (e as { status?: unknown }).status;
  if (status === 401 || status === 403) return "badKey";
  if (status === 400 && /credit balance/i.test(e.message)) return "noCredit";
  return "other";
}
