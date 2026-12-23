import type { ReactNode } from "react";

/**
 * A sentence with its key parts in 600 ("Set aside **£300 a month** to have it all by 4 Apr", H2-2; "goes
 * from **£1,400 to £950**, so about **£63 a day**", H1-11). A part that isn't in the text is skipped.
 */
export function Emphasis({ text, bold }: { text: string; bold: string | string[] }) {
  const parts = (Array.isArray(bold) ? bold : [bold]).filter(Boolean);
  const out: ReactNode[] = [];
  let rest = text;
  for (const part of parts) {
    const at = rest.indexOf(part);
    if (at < 0) continue;
    out.push(rest.slice(0, at), <b key={out.length} className="font-semibold tabular-nums">{part}</b>);
    rest = rest.slice(at + part.length);
  }
  out.push(rest);
  return <>{out}</>;
}
