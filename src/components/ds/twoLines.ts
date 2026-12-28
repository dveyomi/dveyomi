type Fit = { widths: number[]; last: number; room: number; gap: number; keep: number[] };

/** How many lines pills of these widths wrap onto. */
function lines(widths: number[], room: number, gap: number): number {
  let count = 1;
  let used = 0;
  for (const w of widths) {
    if (used > 0 && used + gap + w > room) {
      count += 1;
      used = w;
    } else {
      used += (used > 0 ? gap : 0) + w;
    }
  }
  return count;
}

/** Which pills show so that they and the last one ("More") take two lines at most: dropped from the end, never one in `keep`. */
export function fitTwoLines({ widths, last, room, gap, keep }: Fit): number[] {
  let shown = widths.map((_, i) => i);
  while (lines([...shown.map((i) => widths[i]), last], room, gap) > 2) {
    const drop = shown.findLast((i) => !keep.includes(i));
    if (drop === undefined) break;
    shown = shown.filter((i) => i !== drop);
  }
  return shown;
}

/** Roughly how wide a pill with an icon is, for the first paint, before anything can be measured. */
export function guessWidth(name: string): number {
  return 54 + [...name].reduce((sum, c) => sum + (c.charCodeAt(0) > 0x2e80 ? 14 : 7), 0);
}

/** The pills' column on a phone: 390 less 16 at each side. */
export const GUESS_ROOM = 358;
