"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { BottomSheet, FlagCircle, Icon, SearchField, focusRing } from "@/components/ds";
import { flagFor, searchFlags } from "@/lib/calc";

type Props = {
  open: boolean;
  /** The trip's name: the flag it suggests is ticked at the top. */
  name: string;
  /** The flag picked now; null is the plane. */
  value: string | null;
  /** Flags of the user's other trips, offered under Other. */
  recent: string[];
  onPick: (flag: string | null) => void;
  onClose: () => void;
};

/**
 * Trip flag (H1-4, H1-5): search countries; the flag from the name ticked at the top, then the plane (for
 * trips to several places) and the user's other trips' flags. Searching lists the countries that match,
 * a city saying which. A tap picks and closes.
 */
export function TripFlagSheet({ open, name, value, recent, onPick, onClose }: Props) {
  const { m } = useI18n();
  const t_ = m.trips;
  const [query, setQuery] = useState("");
  const all = searchFlags("");
  const nameOf = (flag: string) => all.find((c) => c.flag === flag)?.name ?? flag;
  const fromName = flagFor(name);
  const others = [...new Set(recent)].filter((f) => f !== fromName);

  const row = (key: string, flag: string | null, title: string, detail?: string) => (
    <button
      key={key}
      type="button"
      role="radio"
      aria-checked={value === flag}
      aria-label={detail && flag === null ? undefined : title}
      onClick={() => {
        onPick(flag);
        setQuery("");
      }}
      className={`flex min-h-picker w-full items-center gap-3 border-b border-border-line py-2 text-left last:border-b-0 ${focusRing}`}
    >
      <FlagCircle flag={flag} size="tile" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-row font-medium">{title}</span>
        {detail ? <span className="text-caption text-muted">{detail}</span> : null}
      </span>
      {value === flag ? (
        <span className="text-accent-fg">
          <Icon name="check" size="md" />
        </span>
      ) : null}
    </button>
  );

  const group = (label: string, children: React.ReactNode) => (
    <div role="group" aria-label={label} className="flex flex-col">
      <span className="pt-1 text-caption font-semibold text-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="contents">
        {children}
      </div>
    </div>
  );

  return (
    <BottomSheet title={t_.flagTitle} open={open} onClose={onClose} dismiss="done">
      <SearchField label={t_.searchCountries} value={query} onChange={setQuery} />
      {query.trim() ? (
        group(
          t_.countries,
          searchFlags(query).map((c) => row(c.code, c.flag, c.name, c.match)),
        )
      ) : (
        <>
          {fromName ? group(t_.fromTheName, row("name", fromName, nameOf(fromName))) : null}
          {group(t_.otherFlags, [row("plane", null, t_.plane, t_.planeDetail), ...others.map((f) => row(f, f, nameOf(f)))])}
        </>
      )}
    </BottomSheet>
  );
}
