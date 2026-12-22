/**
 * A numbered field row (H3-15's stops on New trip): 52, white, Field border, radius 12; the number in a
 * 22 accent-tint circle (12/600 accent ink), the name 15, and the value on the right in Ink 2. A list
 * item: its parent is the `<ul>`.
 */
export function NumberedRow({ n, name, value }: { n: number; name: string; value: string }) {
  return (
    <li className="flex min-h-picker items-center justify-between gap-2.5 rounded-field border border-border-field bg-card px-3.5 text-row">
      <span className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-accent-tint text-micro font-semibold text-accent-tint-ink">
          {n}
        </span>
        <span className="min-w-0 truncate">{name}</span>
      </span>
      <span className="shrink-0 text-muted">{value}</span>
    </li>
  );
}
