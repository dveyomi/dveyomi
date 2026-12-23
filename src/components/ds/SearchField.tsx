import { Icon } from "./Icon";

/** DS3 search (B5): a 44 white pill with the Field border, the search icon in Ink 2, the hint in Ink 3; focused = brand border. */
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label data-edge className="flex h-input w-full items-center gap-2 rounded-pill border border-border-field bg-card px-3.5 text-muted focus-within:border-selected focus-within:border-accent-selected">
      <Icon name="search" size="sm" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-muted-2"
      />
    </label>
  );
}
