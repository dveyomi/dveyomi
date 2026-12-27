const clamp = (n: number) => Math.min(100, Math.max(0, n));

const fills = { 1: "bg-split-1", 2: "bg-split-2" } as const;

/**
 * DS3 Split bar (How you paid, H3-5n, H4-1): one 8 bar in two parts of one whole, 2 apart, in the split pair
 * (card, then cash), checked for colour blindness (26 Dec). Never the gradient, which would blur where one
 * part ends. It only draws; the amounts beside it, each with its `SplitSwatch`, carry the numbers.
 */
export function SplitBar({ firstPercent }: { firstPercent: number }) {
  const first = clamp(firstPercent);
  return (
    <div aria-hidden="true" className="flex h-bar gap-0.5 overflow-hidden rounded-pill bg-track">
      {first > 0 ? <span data-fill data-drawn="split-bar" className={fills[1]} style={{ width: `${first}%` }} /> : null}
      {first < 100 ? <span data-fill data-drawn="split-bar" className={`flex-1 ${fills[2]}`} /> : null}
    </div>
  );
}

/** The 10 square beside a split bar's amount, in its part's colour, so colour is never the only key (R87). */
export function SplitSwatch({ part }: { part: 1 | 2 }) {
  return <span data-swatch data-drawn="split-bar" aria-hidden="true" className={`size-2.5 shrink-0 rounded-swatch ${fills[part]}`} />;
}
