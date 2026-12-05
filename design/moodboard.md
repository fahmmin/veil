# Moodboard: the system in words

A printed poster about names. Loud type, flat colour, real numbers. Dense where there is data.

## Colour

| Token | Hex | Use |
|---|---|---|
| ink | #131311 | page, text on light cards, buttons |
| ink-2 | #1e1e1b | dark cards |
| paper | #f3ead6 | text on dark, light cards (tables, forms) |
| lime | #c8f542 | the brand: hero, the name, primary highlights |
| cobalt | #2b55e0 | code and "how it works" |
| tomato | #e8472f | refusals, the off switch |
| mustard | #f5cf3a | agent wallets |
| purple | #8b5cf6 | burners and anything pseudonymous |
| teal | #35a48c | reputation and allowed |

One tone per card. Never two saturated cards of the same tone side by side. No gradients, no glows, no glass.

## Type

- Archivo (variable width and weight). Headlines 860, -0.055em, line-height 0.85, uppercase. Sizes: xl clamp(56px, 8vw, 132px), l clamp(40px, 5vw, 84px), m clamp(30px, 3.2vw, 52px), s 26px.
- Body 15px/1.45 weight 500. Small 13px. Corner meta 11.5px, 800, uppercase, width 112%.
- Space Mono for names, addresses, amounts and code: 13px, 700 for names.
- In the app, tables are 14px with 40px rows.

## Layout

- 12-column bento, gap 16px, card radius 22px, card padding 22px 24px.
- Page padding clamp(16px, 3vw, 44px). Sections are groups of cards, not full-width bands.
- Below 900px every card spans 12 columns.

## Components

- Button: ink pill, 2.5px border, 3px hard offset shadow, moves 2px on press. Light variant on dark cards.
- Stamp: uppercase condensed, double border, rotated -7deg, teal for ALLOWED, tomato for REFUSED.
- Ruled list: label over value with 1.5px rules in the current text colour.
- Table (on paper cards): 1.5px ink rules, mono for names, right-aligned numbers.
- Checklist with striped progress for multi-step flows.

## Graphics (original, in `docs/assets/`)

- `burst.svg`: a 16-point seal. Carries two or three words ("NO SERVER").
- `tag.svg`: a luggage tag with a hole and string: a name attached to a thing.
- `mask.svg`: a pixel-art mask on a 12 by 7 grid: the burner.

New graphics keep flat fills, no outlines thinner than 3px, pixel art on whole-number grids.

## Motion

Button press, stamp slam (0.45s, once, when a result appears), checklist ticks, progress bar. Nothing loops. All of it off under prefers-reduced-motion.
