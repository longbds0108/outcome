# Outcome: Yes/No USDC prediction market on Arc

Agent notes. Keep this file current.

## Stack
- Vite + React + TypeScript + Tailwind v3, React Router, wagmi v2 + RainbowKit, viem (pinned via `overrides` so Circle's SDK shares one copy).
- Contracts: Foundry, Solidity 0.8.28, `contracts/PredictionMarket.sol` and `contracts/PredictionMarketFactory.sol`. Tests in `contracts/test/` (112 passing).
- Backend: `server/index.ts` (Express, run with `bun run server`, port 3001). Vite proxies `/api` to it. Handles Google OAuth (code + PKCE) and the Google account to embedded wallet link. No custody, no signing keys.
- The chain is the source of truth: markets, positions, payouts, rules and evidence are all read from the contracts. No database.

## Design
Dark editorial system taken from the IDagent repo: Inter Tight only, violet accent `#9b5de5`, square panels and buttons, mono-style uppercase labels, hairlines, floating header with a pill nav. Full rules in `.agents/skills/idagent-design/SKILL.md`. Yes = teal, No = coral, semantic only.

## Outcome design prototype
Clickable prototype with demo data at `/prototype/` (source `prototype/src/`, spec `docs/design/outcome-design-spec.md`). English UI, Harbor Night brand (blue-black, ivory, cyan action, mint YES, coral NO). Separate from the live dapp in `src/`.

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
None yet. Record the factory address, tx hash and block here after deploying.
