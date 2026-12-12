"use client";

import { useI18n } from "@/i18n/client";
import { useState, type ReactNode } from "react";
import { SegmentedTabs } from "@/components/ui";

type Entry = "expense" | "saving";

/** The Add screen's Expense / Saving switch (§5.7), above whichever form is chosen. */
export function AddEntryTabs({ expense, saving }: { expense: ReactNode; saving: ReactNode }) {
  const { m } = useI18n();
  const f = m.expenseForm;
  const [entry, setEntry] = useState<Entry>("expense");
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col md:max-w-xl">
      <div className="px-4 pt-4 md:px-0 md:pt-10">
        <SegmentedTabs
          label={f.entryType}
          value={entry}
          onChange={setEntry}
          options={[
            { value: "expense", label: f.entryTypes.expense },
            { value: "saving", label: f.entryTypes.saving },
          ]}
        />
      </div>
      <div role="tabpanel" aria-label={f.entryTypes[entry]}>
        {entry === "expense" ? expense : saving}
      </div>
    </div>
  );
}
