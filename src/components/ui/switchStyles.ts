/**
 * The one switch look, shared by SegmentedTabs (views) and RadioSegments (settings):
 * a 44px grey track with a white raised pill for the selected option, 14px text.
 * Each option's pill is 36px inside the track's padding; its tap area reaches
 * over that padding (after:-inset-y-1), so every option is 44px to tap.
 */
export const switchTrack = "flex h-11 w-full rounded-pill bg-card-raised p-1";

export function switchOption(selected: boolean): string {
  return `relative min-w-0 flex-1 truncate rounded-pill px-2 after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] text-label transition-colors ${
    selected ? "bg-pill font-semibold text-text shadow-pill" : "font-medium text-muted hover:text-text"
  }`;
}
