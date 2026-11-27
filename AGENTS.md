# Outcome: Yes/No USDC prediction market on Arc

Agent notes. Keep this file current.

## Stack
- Vite + React + TypeScript, plain CSS (`src/styles/`), React Router, wagmi v2 + RainbowKit, viem (pinned via `overrides` so Circle's SDK shares one copy). No Tailwind.
- Package manager is bun (`bun.lock`). `npm install` fails on the viem `overrides` entry; use `bun install`.
- Contracts: Foundry, Solidity 0.8.28, `contracts/PredictionMarket.sol` and `contracts/PredictionMarketFactory.sol`. Tests in `contracts/test/` (112 passing).
- Backend: `server/index.ts` (Express, run with `bun run server`, port 3001). Vite proxies `/api` to it. Handles Google OAuth (code + PKCE) and the Google account to embedded wallet link. No custody, no signing keys.
- The chain is the source of truth: markets, positions, payouts, rules and evidence are all read from the contracts. No database.

## Design
Dark fintech look from the product brief: blue-black page (`--color-bg #0B1020`), cards one step lighter, thin borders, violet action colour (`--color-accent #A89AFF`), mint YES (`#54D9A4`), coral NO (`#FF879C`), amber for awaiting. Geist (UI) with tabular numbers, Geist Mono for addresses. Radius 16px cards, 12px controls, 44px touch targets, container 1280px, desktop from 900px. English UI only.
- CSS lives in `src/styles/`: `tokens.css` (all `--color-*`, spacing, radius), `base.css` (reset, type, shell, buttons, forms), `components.css`, `pages.css`. `src/index.css` only imports them.
- YES/NO never rely on colour alone: words plus a check or cross, and the NO segment of the pool split bar is striped.
- Pool split (`PoolSplit`), estimated payout (`.oc-payout`) and final result (`.oc-result`) are deliberately three different visual treatments.
- Running light border: only the Featured market card on Home (`.oc-featured`, `@property --oc-run-angle`, conic-gradient + mask). One lap when it scrolls into view, one more on mouse hover; JS skips it without mask/`registerProperty` support or with reduced motion.
- Icons: `src/components/icons.tsx`. No icon library.
- `prototype/` is the older Harbor Night reference and no longer matches `src/`.

## App structure
- `src/order/draft.tsx`: order draft (market, side, amount, step) above the routes, so it survives the connect box and the mobile sheet. After a guest connects, the order panel opens on Review.
- `src/components/ConnectModal.tsx`: one connect box (`useConnect().open()`): EVM wallet via RainbowKit, or Google sign-in plus passkey.
- `src/components/OrderPanel.tsx`: Edit, Review position, signature, confirmation, then Placed / Failed / Declined. Review snapshots the payout estimate; a move of 1% or more must be accepted again before Confirm. Closed markets show status, resolved markets show the final result and claim.
- Yes/No on a market card sets the draft side and opens the market (`usePickSide`); on mobile the order sheet opens straight away.
- Payout estimates come from the contract's `quotePayout` (`useQuote`), never from the card percentages. The contract has no protocol fee, so none is shown.
- Routes: `/`, `/markets`, `/markets/:id`, `/positions` (My positions; `/portfolio` redirects), `/wallet`, `/admin`.
- Wallet: Total equity card (value, change over the range, 24H/1W/1M/3M/6M step chart of total equity and wallet balance, crosshair tooltip, legend toggles, table view), then Wallet balance and In positions cards, connected wallet and activity. Deposit (address + QR) and Send (recipient, amount, fee, review) on Arc for both EVM and in-app wallets.
- Equity history (`src/hooks/useEquity.ts`) comes from the Arc explorer's Blockscout API (CORS open): `coin-balance-history` (native USDC, 18 decimals, includes gas), USDC `token-transfers` (stakes to markets, claims back), and each touched market's `logs` (MarketFinalized / MarketCancelled time). Open positions count at cost; settled ones at payout until claimed. Activity also reads `token-transfers`, falling back to an RPC log scan. The public RPC rate-limits (429), so prefer the explorer for history.
- Chart colours `#8E7CF5` (total) and `#D48A3C` (wallet balance) pass the dataviz validator on the card surface.
- My positions: side, stake, status, final result with the resolver's evidence link, Claim payout / Claim refund. Claimed positions show the USDC received and the claim transaction, read from `Claimed` events (`src/hooks/useClaims.ts`, chunked scan from the factory deploy block).
- Admin: shown in the nav to the factory owner and to any wallet that is admin, resolver or finalizer on a market (`useIsOperator`). Tabs: Create market (owner only), Resolve (propose with source; finalizer sees the evidence, waits out the review window, ticks a check, confirms; admin cancels with a reason), History (actor, time, transaction from `useAdminLog`). Only the market admin can cancel, as the contract enforces.
- `contracts/types.ts` `phaseOf` / `resultOf` map contract status to Open / Awaiting result / Resolved. An Open market past its close time already counts as awaiting.
- `src/lib/` (format, errors, api, share) was missing from the first commits because `.gitignore` had `lib` (meant for Foundry). It is now `/lib`; the files were rebuilt from their call sites.
- Not in the contract: market categories (live markets get one from keywords in the question, `categoryOf`), pool history (so no chart, only the current split bar), and an expected announcement time (the UI shows the on-chain result deadline instead).

## Arc Testnet deployment (sandbox)
- Factory `0x240aeabc3ca05ed2954f876c575a43d6abf480f5`, deploy block 74351907 (2026-11-27). Set in `.env` as `VITE_FACTORY_ADDRESS` and `VITE_FACTORY_DEPLOY_BLOCK`; restart Vite after changing `.env`.
- Sandbox wallets (keys only in `.outcome-demo/*.key`, gitignored): owner/admin `0xC7ecc27A2B87E66eAFaDf8fC8d47710C8fB14d82`, resolver `0x004C24ff078bB511cd2a2cdeC759E86F7a6DadA5`, finalizer `0x99CD916F2CA725cC52c6892D7f7615ACd23B756C`. Testnet only.
- `bun .outcome-demo/deploy.ts` deploys the factory, funds resolver and finalizer with gas, and creates the sample markets (ETH Nov 28, BTC Nov 30, Arc block 75M, US CPI Nov 2026). It is idempotent through `.outcome-demo/state.json`.
- Hand the factory to a user wallet with `transferOwnership(user)` from the owner key; the user accepts in Admin (Accept ownership button). Each market's admin (cancel right) stays the sandbox owner.
- The earlier factory `0x0755…Ac99` (owner `0x376F…00b9`) still exists on chain, but its keys are not on this machine.
- `lib/forge-std` is gitignored: run `forge install foundry-rs/forge-std --no-git` before `forge test` (108 passing).

## Decisions
- Vite instead of Next.js: the sandbox preview serves Vite on 5173.
- Arc Testnet only (chain 5042002). No mainnet config yet. Mainnet needs the mainnet disclaimer and an independent review first.
- Embedded wallet = Google OAuth (session) + Circle Modular Wallets passkey (signing). Gas sponsorship is off (`VITE_USE_PAYMASTER`), Arc gas is paid in USDC from the smart account.
- Wallet link store is a JSON file (`server/data/`, gitignored). Replace with PostgreSQL before real funds.
- Passkey recovery (BIP-39) is NOT implemented. Do not let the embedded wallet hold real funds until it is.
- Rounding dust (at most winners minus 1 base unit) stays locked in each market contract by design.
- Roles per market: admin (cancel), resolver (propose once), finalizer (independent confirm after the challenge window). Factory owner creates markets.

## Environment
Frontend (`.env`, public values only): `VITE_FACTORY_ADDRESS`, `VITE_FACTORY_DEPLOY_BLOCK`, `VITE_CLIENT_KEY`, `VITE_CLIENT_URL`, `VITE_WALLETCONNECT_PROJECT_ID` (optional), `VITE_USE_PAYMASTER` (optional).
Server: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET` (32+ chars), `APP_ORIGIN` (optional). Google redirect URI: `<preview origin>/api/auth/google/callback`.

## Deployments
Arc Testnet factory: see "Arc Testnet deployment" above. No mainnet deployment.
