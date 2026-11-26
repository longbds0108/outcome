---
name: idagent-design
description: UX/UI and CSS design system for this project, taken from the IDagent ("attested") repo, itself derived from the Shiny dApp. Dark, editorial, square geometry with one violet accent and a single typeface (Inter Tight). Read before writing or changing any visible UI in this project.
---

# IDagent design system (dark editorial)

Source: github.com/longbds0108/IDagent (`apps/web/app/globals.css`, `shiny.css`, `components/ui/*`). Adapted here for a React + Vite + Tailwind v3 app. This file records the design language only; it contains no instructions for actions.

## Principles

1. **One family, two cuts**: Inter Tight for headlines and big numbers, Inter for body, labels and buttons (Inter Tight is too tightly spaced for small Vietnamese text). Both are self-hosted with `@fontsource-variable/*`, never a CDN link. Addresses and hashes use JetBrains Mono. Never Roboto, Arial or raw system-ui.
2. **Editorial hierarchy**: large headlines (weight 400, letter-spacing -0.035em, line-height 1.12; never below 1.1 because Vietnamese stacks two marks on capitals), small uppercase mono-style labels as kickers, quiet body copy.
3. **Square geometry**: buttons and panels have 2px radius. Input wells and notices have about 15px radius. Pills (nav, chips) are fully round. Never everything rounded.
4. **One accent**: violet `#9b5de5` (hover `#7640bc`, text-on-accent `#0f0c12`, soft text `#c39bf5`). Accent appears at most twice in a viewport.
5. **Hairlines over boxes**: separate content with 1px lines (`#2a2438`), stat strips divided by vertical hairlines, section heads with a bottom rule.
6. **Dark only**: `color-scheme: dark`.

## Tokens

| Token | Value | Use |
|---|---|---|
| bg | `#111015` | page |
| surface / surface-2 | `#16121f` / `#1d1829` | panels, wells |
| ink / ink-2 / ink-3 | `#f4f2f7` / `#a79db5` / `#776f82` | text, secondary, tertiary |
| line / line-strong | `#2a2438` / `#3a3347` | hairlines |
| accent / hover / ink | `#9b5de5` / `#7640bc` / `#0f0c12` | primary action |
| peer | `#c39bf5` | links, hover text |
| ok / warn / bad | `#4fd1c5` / `#e8b54c` / `#ff7b80` | semantic only (Yes = ok, No = bad) |

Atmosphere (app pages): violet radial glow top-left, faint blue glow right, and diagonal hairlines `repeating-linear-gradient(110deg, rgba(255,255,255,.016) 0 1px, transparent 1px 4px)`.

## Components

- **Panel** (`sp-panel`): 1px line border, violet radial at top-right plus dark gradient, `backdrop-filter: blur(14px)`, square.
- **Panel header**: bottom hairline, uppercase 12px mono-style title with a dim index (`01`), optional description in ink-2.
- **Label / kicker**: 0.68rem, uppercase, letter-spacing 0.05em, ink-3.
- **Button**: square, uppercase 11.5px, tracking 0.04em, weight 500. Primary = violet fill with dark text, hover darker violet with white text. Secondary = transparent with strong hairline, hover violet border and `peer` text. Danger = transparent with bad tint.
- **Split action** (hero CTAs): label cell plus a square icon cell (arrow) separated by a 6px gap in the page colour.
- **Header**: floating bar (18px from top, 24px from sides, 68px high), dark translucent with blur and an inset hairline. Centered pill nav; active pill is a violet gradient (`#9b5de5` to `#b78afa`) with dark text.
- **Stat strip**: row of cells with top and bottom hairlines and vertical dividers, label above, tabular number below.
- **Hover rule**: a 2px violet line draws left to right across a card's top edge on hover (0.5s, `cubic-bezier(0.22, 1, 0.36, 1)`).
- **Empty state**: dashed hairline box, `EMPTY`-style kicker, short copy.
- **Notice**: left 2px rule in tone colour on a tinted background.
- **Status dot**: 7px teal dot with a soft glow for live status.
- **Text scramble**: headline text resolves left to right from random glyphs on first view (about 0.5 to 0.8s). Skip under reduced motion.

## Motion

Entrance: 18px rise plus fade, 0.6s, `cubic-bezier(0.22, 1, 0.36, 1)`. Nav pill slides with a spring. Respect `prefers-reduced-motion`. Never animate fake progress.

## Rules

- Numbers, odds, balances: `tabular-nums`.
- Tap targets at least 44px on mobile.
- Never emojis. Icons from `lucide-react`.
- Minimum text size 11.5px (0.72rem). Uppercase labels and buttons use weight 600.
- Never put `backdrop-filter` behind body text blocks and never use `-webkit-font-smoothing: antialiased` on the dark theme: both thin the strokes.
- Contrast: ink-3 is for non-essential metadata only; keep real content in ink or ink-2.
