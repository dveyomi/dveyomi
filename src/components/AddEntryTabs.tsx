"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon, SegmentedTabs } from "@/components/ui";
import { focusRing } from "@/components/ui/focus";

type Entry = "expense" | "saving";

/** The Add screen (§5.7): Close, then the Expense / Saving switch, above whichever form is chosen. */
export function AddEntryTabs({ expense, saving, returnTo }: { expense: ReactNode; saving: ReactNode; returnTo: string }) {
  const { m } = useI18n();
  const f = m.expenseForm;
  const [entry, setEntry] = useState<Entry>("expense");
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col md:max-w-xl">
      <div className="flex flex-col gap-3 px-4 pt-4 md:px-0 md:pt-10">
        <Link
          href={returnTo}
          aria-label={f.close}
          className={`flex size-11 items-center justify-center rounded-pill bg-card-raised text-text ${focusRing}`}
        >
          <Icon name="close" />
        </Link>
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
