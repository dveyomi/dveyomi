/**
 * A payment the recurring rule added itself (R38a): it has a rule and the rule's source. A manual expense
 * later linked to a rule keeps its "manual" source. (An "Add it now" payment counts too.)
 */
export function isAutomatic(t: { recurring_rule_id: string | null; source: string }): boolean {
  return t.recurring_rule_id !== null && t.source === "recurring";
}
