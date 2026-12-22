"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ScreenHeader, SegmentedControl } from "@/components/ds";

type Entry = "expense" | "saving";

/**
 * The Add screen (C2, C10): Close on the left (the title is for screen readers only, as the boards draw no
 * title), then the Expense / Saving switch above whichever form is chosen.
 */
export function AddEntryTabs({ expense, saving, returnTo, initial = "expense" }: { expense: ReactNode; saving: ReactNode; returnTo: string; /** Saving when a trip's Set aside opens it (C10b). */ initial?: Entry }) {
  const { m } = useI18n();
  const f = m.expenseForm;
  const router = useRouter();
  const [entry, setEntry] = useState<Entry>(initial);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ScreenHeader kind="close" title={<span className="sr-only">{f.addTitle}</span>} onClose={() => router.push(returnTo)} />
      <SegmentedControl
        label={f.entryType}
        size="screen"
        value={entry}
        onChange={setEntry}
        options={[
          { value: "expense", label: f.entryTypes.expense },
          { value: "saving", label: f.entryTypes.saving },
        ]}
      />
      <div role="tabpanel" aria-label={f.entryTypes[entry]} className="flex flex-1 flex-col">
        {entry === "expense" ? expense : saving}
      </div>
    </div>
  );
}
