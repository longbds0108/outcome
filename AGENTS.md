# Outcome: Yes/No USDC prediction market on Arc

Agent notes. Keep this file current.

## Stack
- Vite + React + TypeScript, plain CSS (Harbor Night, `src/styles/`), React Router, wagmi v2 + RainbowKit, viem (pinned via `overrides` so Circle's SDK shares one copy). No Tailwind.
- Package manager is bun (`bun.lock`). `npm install` fails on the viem `overrides` entry; use `bun install`.
- Contracts: Foundry, Solidity 0.8.28, `contracts/PredictionMarket.sol` and `contracts/PredictionMarketFactory.sol`. Tests in `contracts/test/` (112 passing).
- Backend: `server/index.ts` (Express, run with `bun run server`, port 3001). Vite proxies `/api` to it. Handles Google OAuth (code + PKCE) and the Google account to embedded wallet link. No custody, no signing keys.
- The chain is the source of truth: markets, positions, payouts, rules and evidence are all read from the contracts. No database.

## Design
The dapp uses Harbor Night from the prototype (spec `docs/design/outcome-design-spec.md`): blue-black surfaces, ivory text, one cyan action per view, mint YES, coral NO, amber for awaiting. Bricolage Grotesque (display), Instrument Sans (body), Geist Mono (numbers, labels). English UI only.
- CSS lives in `src/styles/` (tokens, base, components, pages), ported from `prototype/src/*.css` with container queries turned into media queries (desktop from 900px). App-only additions are in `src/index.css`.
- Icons: `src/components/icons.tsx` (copied from the prototype). No icon library.
- `.agents/skills/idagent-design` describes the old violet IDagent look and no longer applies to `src/`.

## Outcome design prototype
Clickable prototype with demo data at `/prototype/` (source `prototype/src/`). Kept as the design reference; the live dapp in `src/` now follows it.

## App structure
- `src/order/draft.tsx`: order draft (market, side, amount, step) above the routes, so it survives the connect box and the mobile sheet. After a guest connects, the order panel opens on Review.
- `src/components/ConnectModal.tsx`: one connect box (`useConnect().open()`): EVM wallet via RainbowKit, or Google sign-in plus passkey.
- `src/components/OrderPanel.tsx`: Edit, Review, signature, confirmation, then Placed / Failed / Cancelled. Closed markets show status, resolved markets show the claim.
- `contracts/types.ts` `phaseOf` / `resultOf` map contract status to Open / Awaiting result / Resolved. An Open market past its close time already counts as awaiting.
- `src/lib/` (format, errors, api, share) was missing from the first commits because `.gitignore` had `lib` (meant for Foundry). It is now `/lib`; the files were rebuilt from their call sites.
- Not in the contract, so not in the UI yet: market topics, and an expected announcement time (the UI shows the on-chain result deadline instead).

## Arc Testnet deployment (demo admin)
- Factory `0x075530cbeDb425d436fd11afCCA9c9E18Dd7Ac99`, deploy block 74220000 (tx `0x401ece58...e8187`). Set in `.env` as `VITE_FACTORY_ADDRESS` and `VITE_FACTORY_DEPLOY_BLOCK`.
- Owner/admin is a disposable sandbox wallet `0x376F...00b9`; resolver `0xC52a...4d07`, finalizer `0x373d...4bB7`. Keys live only in `.outcome-demo/` (gitignored, keystores in `.outcome-demo/ks`). Testnet only. Transfer ownership to the user's wallet with `transferOwnership` then `acceptOwnership` (Ownable2Step).
- Three `[TEST]` markets were seeded by `.outcome-demo/seed.ts`.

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
