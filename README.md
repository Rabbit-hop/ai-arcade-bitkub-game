# KUB Cast

Fishing + puzzle web game on KUB Chain, built for AI Arcade (15 Dec 2026).
Start here: `docs/00-MASTER-SPEC.md`, then your own brief (`docs/01..03`).

## Setup per person
Copy `.env.example` to `.env` (never commit it).

| Person | Folder | First commands |
|---|---|---|
| A (contracts) | `contracts/`, `tools/` | `cd contracts && pnpm install && pnpm compile` |
| B (game UI) | `web/src/game`, `web/src/ui`, `web/src/lib/api.ts` | `cd web && pnpm install && pnpm dev` |
| C (API, wallet, submit) | `web/api`, `web/dev-server.ts`, `web/src/web3` | `cd web && pnpm install` |

Rules: work only in your own folder, `git pull --rebase` before push, shared files in `shared/` are contracts between people (see spec section 5).
