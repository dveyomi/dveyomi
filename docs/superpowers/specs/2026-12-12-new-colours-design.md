# New colours and shared pieces: design (step 1 of 5)

## Why

The app uses lime on near-black, the same look as the owner's fitness app. The owner chose a new
look on the design canvas (artifact "Voice entries journey", row "Brand colours: chosen"): calm and
clean so budget figures stay easy to read, with a little play from one gradient and motion.

## Goals

- Swap every colour token, in light and dark, for the chosen palette.
- One switch style everywhere: a white pill on a grey track, 44px tall, 14px text.
- The Budget card becomes one card: status badge and "Set new budget" at the top, Left to spend,
  a pace bar with a "today" marker that grows in with a small bounce, then Safe to spend per day
  (with its ⓘ) and Next budget under a thin divider.
- The left-to-spend bar and the + button get the periwinkle-to-lilac gradient. Nothing else does.

## Non-goals

- No new screens or flows (those are steps 2 to 5).
- No database changes. Category colours arrive in step 3.

## Anti-goals

- Colour noise: no gradients beyond the bar and the + button, no tinted cards.
- Status by colour alone: badges keep their icon and words.

## Palette (decided by the owner)

| Token | Light | Dark |
|---|---|---|
| bg | #F4F4F8 | #121318 |
| card | #FFFFFF | #1C1D24 |
| card-raised (switch track) | #EDEDF3 | #24252E |
| pill (selected option) | #FFFFFF | #33354A |
| text | #1E1F2B | #ECECF2 |
| muted | #5D5F6B | #9A9CAB |
| accent (fills) / accent-ink | #4A5BD9 / #FFFFFF | #4A5BD9 / #FFFFFF |
| accent-fg (text, icons, bars) | #4A5BD9 | #8E9BFF |
| accent-2 (gradient end) | #8B7BEA | #A693F5 |
| danger / danger-fg | #C8233A / #C0262D | #C8233A / #FF7A85 |
| positive / positive-fg | #34C29A / #1C6B52 | #34C29A / #7FD9B5 |
| warning / warning-fg | #FFB020 / #8A5800 | #FFB020 / #FFB020 |

Chart series become cool hues (sky, lilac, teal, rose) plus one amber. Every pairing the token tests
check passes (text 4.5:1, control edges 3:1).

## Approaches considered

1. **Swap token values only.** Cheapest, but leaves two switch styles and the old gauge.
2. **Tokens plus the shared pieces the mockups changed (chosen).** Tokens, one switch style
   (SegmentedTabs and RadioSegments share it), and the Budget card rebuilt with a pace bar.
   Everything later builds on these.
3. **Rebuild every screen now.** Too big for one reviewable change; that is steps 2 to 5.

## Builder's calls (mine, from the mockups)

- The pace bar replaces the arc gauge on the Budget tab. The "today" marker sits at the share of
  the period that has passed. Over budget fills the bar in danger.
- The pace line under the bar reads "£x under pace" or "£x ahead of pace" and the days left.
  "Pace" = what even spending would have used by now (pool × share of time passed, counting today
  as passed) minus what has been spent.
- RadioSegments keeps its radiogroup semantics; only its look changes to the shared style.
- Reduced motion: the bar shows at its final width with no animation.
