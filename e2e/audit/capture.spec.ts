import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, localStack, STACK_MISSING } from "../session";
import { accountsFor, afterShot, dropAudit, openShot, resetLanguage, seedAudit, type Audit, type Variant } from "./harness";
import { noBoard, shots } from "./shots";

// The design audit's capture: every in-scope board of the 15 Dec canvas (e2e/audit/shots.ts), plus the
// screens with no board, screenshotted at 390px from the look-alike data, in light, dark and Chinese.
// Runs only with E2E_AUDIT=<folder>: npx playwright test e2e/audit/capture.spec.ts --trace off
// (E2E_AUDIT=compare is the side-by-side command: compare.spec.ts, not this file.)
// A board whose state the sample data can't reach is written to <folder>/gaps.json, not skipped silently.

const out = process.env.E2E_AUDIT;
const stack = localStack();
let admin: SupabaseClient;
let audit: Partial<Audit> = {};

const all = [...shots, ...noBoard];

test.beforeAll(async () => {
  test.setTimeout(600_000);
  test.skip(!out || out === "compare", "Set E2E_AUDIT=<folder> to capture the audit");
  test.skip(stack === null, STACK_MISSING);
  admin = adminClient(stack!);
  audit = await seedAudit(stack!, admin, accountsFor(all.filter((s) => !s.needs)));
  mkdirSync(out!, { recursive: true });
  writeFileSync(`${out}/gaps.json`, JSON.stringify(all.filter((s) => s.needs).map(({ flow, board, title, needs, route }) => ({ flow, board, title, needs, route })), null, 2));
});

test.afterAll(async () => {
  await dropAudit(audit);
});

const variants: Variant[] = [
  { suffix: "", theme: "light", locale: "en-GB" },
  { suffix: "-dark", theme: "dark", locale: "en-GB" },
  { suffix: "-zh", theme: "light", locale: "zh-TW" },
];

all
  .filter((s) => !s.needs)
  .forEach((s, n) => {
    test(`${s.flow} · ${s.board || s.title}`, async ({ page, baseURL }) => {
      test.setTimeout(150_000);
      page.setDefaultTimeout(4_000);
      const dir = `${out}/${s.flow}`;
      mkdirSync(dir, { recursive: true });
      const name = `${String(n).padStart(2, "0")}-${s.board || s.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
      const errors: string[] = [];
      for (const v of variants) {
        try {
          const err = await openShot(page, baseURL!, audit as Audit, s, v);
          if (err) errors.push(err);
          await page.screenshot({ path: `${dir}/${name}${v.suffix}.png`, fullPage: true });
        } finally {
          // Put back what the steps wrote (E6y, E6n), even when a step failed, so the next variant starts the same.
          await afterShot(audit as Audit, s);
        }
      }
      if (errors.length) writeFileSync(`${dir}/${name}.steps.txt`, errors.join("\n"));
      await resetLanguage(audit as Audit, s);
    });
  });
