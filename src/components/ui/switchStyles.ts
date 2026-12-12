/**
 * The one switch look, shared by SegmentedTabs (views) and RadioSegments (settings):
 * a grey track with a raised pill for the selected option, 44px tall.
 */
export const switchTrack = "flex w-full gap-1 rounded-pill bg-card-raised p-1";

export function switchOption(selected: boolean): string {
  return `min-h-11 flex-1 rounded-pill px-3 text-body font-semibold transition-colors ${
    selected ? "bg-pill shadow-pill text-text" : "text-muted hover:text-text"
  }`;
}
