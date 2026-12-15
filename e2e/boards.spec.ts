import { test } from "@playwright/test";

// Structure checks for the 15 Dec boards, one describe per flow. Each flow task of the redesign plan
// (Tasks 7-14) fills its own with a test per board; the side-by-side images are `npm run boards:compare`.
// Until then each flow holds a single skipped placeholder, so the suite stays green and the list shows
// which flows are still to do.

const flows = [
  "A · Getting started",
  "B · Expenses",
  "C and CT · Add an expense (at home and on a trip)",
  "D · Budget and review",
  "E · Recurring payments",
  "F · Saving",
  "G · Debts",
  "H · Trips",
  "I · Settings",
];

for (const flow of flows) {
  test.describe(flow, () => {
    test.skip("boards: filled by the flow's task", () => {});
  });
}
