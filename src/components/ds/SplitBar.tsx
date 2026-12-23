const clamp = (n: number) => Math.min(100, Math.max(0, n));

/**
 * DS3 Split bar (How you paid, H3-5n, H4-1): one 8 bar in two parts, 2 apart: brand for the first share,
 * brand 2 for the rest. It only draws; the words beside it carry the numbers.
 */
export function SplitBar({ firstPercent }: { firstPercent: number }) {
  const first = clamp(firstPercent);
  return (
    <div aria-hidden="true" className="flex h-bar gap-0.5 overflow-hidden rounded-pill bg-track">
      {first > 0 ? <span data-fill data-drawn="split-bar" className="bg-accent" style={{ width: `${first}%` }} /> : null}
      {first < 100 ? <span data-fill data-drawn="split-bar" className="flex-1 bg-accent-2" /> : null}
    </div>
  );
}
