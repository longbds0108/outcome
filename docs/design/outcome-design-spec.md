# Outcome design spec (handoff)

Prototype: open `/prototype/` on the app preview (Desktop 1440 and Mobile 390 frames, switch at the top). Source: `prototype/src/`. Tokens: `prototype/src/tokens.css`. All market data in the prototype is demo data.

Deep links: `/prototype/#markets`, `#detail`, `#wallet`, `#system` (component kit), and `?view=mobile`.

## 1. Product frame

Outcome is a prediction market where people use USDC to pick YES or NO on events. The UI is an event-tracking board: a lead question, a feed that scans fast, and a pool meter on every card. UI language is English. Target network is Arc. The prototype shows "Arc" only and carries no network configuration. Any mainnet step needs its own review before code.

Reference: beta.melee.markets. Its public page renders a "Live series" list of compact cards with a countdown ("Next in") and no static copy, so only these patterns were taken: a dense live feed, countdown on every item, browse by topic, and a fast way into detail. Everything visual is original.

## 2. Identity ("Harbor Night")

| Token | Hex | Use |
|---|---|---|
| bg | `#061219` | App background (blue-black) |
| bg-2 / bg-3 / bg-4 | `#0a1b25` / `#0f2633` / `#153245` | Card, raised card, hover and selected |
| line / line-2 | `#1a3341` / `#264a5e` | Borders, dashed dividers |
| ivory | `#f2eee3` | Primary text (15:1 on bg) |
| ivory-2 | `#bccace` | Body text (10:1) |
| mute | `#8ca4ad` | Secondary text (7:1) |
| faint | `#62808b` | Non-essential hints only (4:1) |
| cyan | `#29d3ee` | The action colour. Primary buttons, focus ring, links, selected tab underline |
| yes (mint) | `#4fe3a8` | YES only |
| no (coral) | `#ff6f61` | NO only |
| wait (amber) | `#f2c14e` | Awaiting result, demo tag |

Rules: one cyan action per view. Mint and coral always appear with the words YES and NO (colour is never the only signal). Text on filled mint, coral and cyan uses the dark ink tokens in `tokens.css`.

Type: Bricolage Grotesque (display, 700 headlines and 600 questions, tracking -0.025em), Instrument Sans (body), Geist Mono (all amounts, countdowns, addresses, percentages and uppercase labels, tabular figures). Self-host through `@fontsource-variable/*`. Scale (desktop / mobile): H1 52 / 34, H2 32 / 24, H3 18, body 16/24, small 14/20, label 12 mono caps +0.08em. Minimum text size 12px.

Shape: cards use the "question flag" radius `16 16 16 4` (tight bottom-left corner). Buttons `11 11 11 3`. Chips and status 6-8. Inputs 11. Sheets 20 on top.

Icons: custom set in `prototype/src/icons.tsx` (24px grid, 1.75px stroke, round caps, one open gap per glyph). Six topic icons: Macro, Crypto, Politics, Sports, Tech, Culture. Logo: ring split into mint, ivory and coral arcs around a cyan core.

Motion: 120-280ms, `cubic-bezier(.2,.8,.2,1)`. Only real state changes animate (sheet in, card lift 2px, spinner during a real transaction). Honour `prefers-reduced-motion`.

## 3. Layout

- Responsive switch is the frame width: below 900px mobile, 900px and up desktop (container query in the prototype, media query in code).
- Desktop 1440: top bar 68px (logo, Home, Markets, Wallet, Connect), content max 1200px, 32px side padding, 28px column gap. Market detail is two columns: content and a 400px sticky order panel.
- Mobile 390: top bar with logo and Connect, bottom bar with Home, Markets, Wallet (56px, 44px targets), 16px margins, order panel opens as a bottom sheet from a sticky "Place order" button.

## 4. Pages

1. Home. Eyebrow, headline "Call the outcome. Pay in USDC.", one line of explanation, Explore markets (primary) and live counts. Lead question card at the right (desktop) or below (mobile). Then "On the clock" ticker (closing soon), Featured markets (largest pools), topic grid, and three-step "How it works".
2. Markets. Search, topic chips (All plus six), tabs Open / Awaiting result / Resolved with counts. Cards: topic, status, question, pool meter, pool size, close time. Awaiting cards show "Orders closed" and either the expected announcement time or "No announcement time yet". Resolved cards show the result or "Cancelled, stakes refundable". Quick view opens a right drawer (desktop) or bottom sheet (mobile) with facts, meter, first rule, Buy YES / Buy NO and Open full market. Empty state offers Clear filters.
3. Market detail. Left: topic, status, question, three facts (close, pool, min order), pool meter with the caption "Pool split by USDC", your position, Rules, Resolution source, Timeline. Right: order panel. Closed markets replace the form with an awaiting or result panel. Resolved panels offer Claim winnings or Claim refund.
4. Wallet. USDC balance on Arc, wallet type and short address, Deposit and Send, then history (deposit, send, order, claim). Deposit: network chip, QR, address, Copy, warning to send only USDC on Arc. Send: address, amount, Max, Review (fee and total), Confirm.

## 5. Components (see `/prototype/#system`)

- Market card: states open, empty pool, awaiting with time, awaiting without time, resolved YES/NO, cancelled. Lead variant is larger. Quick view button appears on hover and is always visible on touch and mobile.
- Pool meter: 24 ticks, mint from the left, coral from the right, labels YES xx% and NO xx%. A side with any USDC keeps at least one tick. Always captioned: share of USDC in the pool, not a probability. Empty pool shows neutral ticks and an explanatory line.
- Status pill: Open, Awaiting result, Resolved YES, Resolved NO, Cancelled.
- Connect box: two options, Connect EVM wallet (RainbowKit in code) and Continue with Google (Google sign-in then a passkey step). Saved-order banner appears when an order is in progress.
- Order panel: Edit, Review order, Signature, Confirmation on Arc, then Order placed, Transaction failed or Request cancelled.
- Review rows: USDC joining the pool, Network fee (est.), Total spend, then Est. payout if YES/NO wins with an estimate note.
- Overlay: bottom sheet on mobile, centred modal or right drawer on desktop. Esc and scrim close it.

## 6. Flows

Order: Markets → card (or Quick view) → Detail → pick YES/NO → amount (chips 5, 10, 25, 50, Max) → Review order → Confirm order → signature → confirmation → success. Failed and cancelled keep the pick and amount and offer Try again or Edit order. Insufficient balance and below-minimum errors show inline before Review.

Connect during an order: a guest can browse and read rules. Pressing "Connect to review order" opens the connect box with the saved order shown; after connecting, the panel opens directly on Review order with the same side and amount.

Estimated payout: stake x (pool after order) / (winning side after order). Shown as an estimate because it changes until the market closes.

Deposit: Wallet → Deposit → copy address or scan QR. Send: Wallet → Send → address (validated: 0x plus 40 hex, not own address) → amount → Review send → Confirm → signature → confirmation → Sent.

Prototype controls: Guest / EVM / Google account state, and the result of the next transaction (succeeds, cancelled in wallet, fails).

## 7. Copy and accessibility

- English, sentence case, no jargon: "Orders close", "Awaiting result", "Claim winnings". Fees are "Network fee (est.)". Never call the bar odds or probability.
- Contrast: text 4.5:1 or better except `faint`. Focus ring 2px cyan. Targets 44px. Inputs have labels. Meter has a text alternative. Dialogs use `role="dialog"`.
- Every demo surface carries a "Demo data" tag. Remove the tag and the demo address when wiring real data.

## 8. Mapping to code

| Prototype | Real app |
|---|---|
| `tokens.css`, `base.css`, `components.css`, `pages.css` | Replace `src/index.css` tokens and component classes |
| `ui.tsx` MarketCard, PoolMeter, StatusPill | `src/components/MarketCard.tsx`, `ui.tsx` |
| `OrderPanel.tsx` | `src/components/BetPanel.tsx` (adds explicit Review step and failed/cancelled states) |
| `ConnectModal.tsx` | `src/components/ConnectSheet.tsx` (RainbowKit and Google plus passkey) |
| `pages/*` | `src/pages/*` |

Code step status (2026-11-27): ported to `src/`. Done: order draft kept across connect, real fee estimate, explicit Review step and failed / cancelled states, English copy. Still open: topics (no category field on the market contract) and an optional announcement time (the UI shows the on-chain result deadline instead).
