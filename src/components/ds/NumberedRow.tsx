import { IconButton } from "./IconButton";

/**
 * A numbered field row (H3-15's stops on New trip): 52, white, Field border, radius 12; the number in a
 * 22 accent-tint circle (12/600 accent ink), the name 15, and the value on the right in Ink 2. A list
 * item: its parent is the `<ul>`. `remove` puts a plain × at its end (a draft stop on New trip can go).
 */
export function NumberedRow({ n, name, value, remove }: { n: number; name: string; value: string; remove?: { label: string; onClick: () => void } }) {
  return (
    <li className={`flex min-h-picker items-center justify-between gap-2.5 rounded-field border border-border-field bg-card text-row ${remove ? "pl-3.5 pr-1" : "px-3.5"}`}>
      <span className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-accent-tint text-micro font-semibold text-accent-tint-ink">
          {n}
        </span>
        <span className="min-w-0 truncate">{name}</span>
      </span>
      <span className="flex shrink-0 items-center text-muted">
        {value}
        {remove ? <IconButton icon="close" tone="plain" label={remove.label} onClick={remove.onClick} /> : null}
      </span>
    </li>
  );
}
