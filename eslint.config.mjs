import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import codeLimits from "./code-limits.json" with { type: "json" };

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Every word a person reads comes from src/i18n/messages, so the app can be shown in other languages.
  {
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    ignores: ["src/app/design/**", "**/*.test.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        { noStrings: false, ignoreProps: true, allowedStrings: ["Personal Finance OS", "·", "–", "—", "%", "/", "+", "−", "×", "…", ":", "(", ")", ",", ".", "?", "!"] },
      ],
    },
  },
  // An argument named with a leading _ is unused on purpose (a message whose English ignores what zh-TW
  // needs, en-GB's tripEnd.exchanged), and a rest sibling leaves out a field on purpose (updateDebt's owed).
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", ignoreRestSiblings: true }],
    },
  },
  // The old component set (src/components/ui) is deleted (Task 14): every screen is built from
  // src/components/ds. Never bring it back; tokens.test.ts checks the same.
  {
    files: ["src/**/*.{ts,tsx,js,mjs}", "e2e/**/*.{ts,tsx,js,mjs}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/components/ui", "@/components/ui/*", "**/components/ui", "**/components/ui/*", "../ui", "../ui/*", "./ui", "./ui/*"],
              message: "src/components/ui is deleted: use the ds piece from @/components/ds (docs/design-system-rules.md).",
            },
          ],
        },
      ],
      // no-restricted-imports never sees import("…"): the same lock for a dynamic import.
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression[source.value=/(^@\\/components\\/ui|\\/components\\/ui|^\\.\\.?\\/ui)(\\/|$)/]",
          message: "src/components/ui is deleted: use the ds piece from @/components/ds (docs/design-system-rules.md).",
        },
      ],
    },
  },
  // Size limits for app code (David, 26 Dec): code-limits.json holds both numbers and the files that were
  // already over, which may shrink but never grow. src/design/codeLimits.test.ts checks that list.
  { files: ["src/**/*.{ts,tsx}"], rules: { complexity: ["error", codeLimits.complexity] } },
  {
    files: ["src/**/*.{ts,tsx}"],
    // Tests, generated types and the wording files are long on purpose.
    ignores: ["**/*.test.{ts,tsx}", "src/db/database.types.ts", "src/i18n/messages/**"],
    rules: { "max-lines": ["error", codeLimits.lines] },
  },
  ...Object.entries(codeLimits.exceptions).map(([file, over]) => ({
    // [ ] and ( ) in a route's folder name are pattern characters.
    files: [file.replace(/[[\]()]/g, "\\$&")],
    rules: {
      ...(over.complexity ? { complexity: ["error", Math.max(...over.complexity)] } : {}),
      ...(over.lines ? { "max-lines": ["error", over.lines] } : {}),
    },
  })),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
