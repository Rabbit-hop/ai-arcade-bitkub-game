# NOTES (contracts)

Write here: what is tested, what is a guess, and which AI tools helped.
Last updated: 2026-12-15, after the testnet deploy.

## Deployed
| Chain | Address | Block | Tx |
|---|---|---|---|
| KUB Testnet (25925) | `0x558239e2ec4a454e2f8113194BB53F130920c4Ae` | 37437884 | `0xbddf7f687ffdd199a8d70c847c0e2f08593de224edea0b69538f957a4f2aaf8d` |
| KUB Mainnet (96) | `0x558239e2ec4a454e2f8113194BB53F130920c4Ae` | 37895636 | `0x6fbc1dcd7a53842d1f5218a33a5ef34eb91d5d638be87fa4b3b73b4d503550f6` |

- Mainnet deploy (2026-12-15 ~16:10): legacy tx type 0 at 30 gwei, gasUsed 2,051,317 (~0.0615 KUB real). Checked on chain after deploy: code 7,899 bytes, owner = deployer, `ticketSigner()` = `0x7A1b786b8E82F2A1526A4B1f66D0B2804bcf9c64`, `name/symbol` = KUB Cast Fish / FISH, tx status 1. The mainnet address equals the testnet address because the same deployer made its first transaction (nonce 0) on both chains; that is expected, not a mix-up.
- Testnet deploy: legacy tx (type 0), gasPrice 30 gwei read from the chain, cost ~0.06 tKUB.
- Ticket signer: constructed with `0x563E9bfABFf20Bc08a845226c9fFAdb7D0A99f3C` (C's key, C has left and the key was not handed over). On 2026-12-15 15:19 the testnet signer was rotated with `setTicketSigner` (tx `0x8f287e8f4ca1ff19c27fe81984fac2fcf107c204b05d00e687283ce32c1a9420`) to the team-controlled key `0x7A1b786b8E82F2A1526A4B1f66D0B2804bcf9c64`. Its private key and `PUZZLE_SECRET` are only in `contracts/.env.signer` (git-ignored) and must be pasted into Vercel env vars, never into the repo or chat. The mainnet deploy uses this same new signer (`contracts/.env.mainnet`).
- Checked: a ticket signed with the new key by C's `signCatchTicket` passes `claim` as a static call against the real testnet contract (no transaction sent).
- Owner = the deployer wallet `0xD3A4569bB2CFb804dc3d5ff8f4cCe2D2ab5e47BA`. Its key is only in `contracts/.env` (git-ignored). Back it up outside the repo: without it nobody can call `setTicketSigner`.
- `shared/addresses.json` and `shared/FishCatch.abi.json` are updated and pushed (testnet only).

## Tested (ran for real)
- `pnpm test` -> compile-check OK (FishCatch runtime 7,899 bytes, no banned opcodes, istanbul, solc 0.8.24, OZ 5.0.2) and 12/12 behaviour tests pass on local ganache (hardfork istanbul):
  claim+reveal mints the right count to the player; 10-fish batch (reveal ~632k gas on ganache);
  nonce reuse; expired ticket; ticket for another player; ticket from another key;
  tampered count; count 0 and >10; `TooEarly` then reveal then no double reveal;
  unknown request; transfer to a friend; only owner can rotate signer.
- `scripts/deploy.js`: dry run against a local chain with chain ID 25925, then a real deploy to KUB Testnet.
- Checked on the real testnet after deploy (read-only calls): code present (7,899 bytes), `owner()`, `ticketSigner()` and `name()/symbol()` are as expected.
- Cross-check of C's `web/api/_lib/ticket.ts` against the contract: a ticket made by C's `signCatchTicket` is accepted by `claim` and `reveal` mints the right number of fish (run on ganache, using a scratch copy of C's file; C's files were not changed).

## Found, reported to C, NOT fixed by A (C's folder)
- The server never records that a ticket was used. After the cached ticket expires (1 h), or in the last 30 s of its life, `/api/ticket` issues a new ticket with a new nonce for the same room and player. The contract only blocks a repeated nonce, so the same fish can be claimed again. Reproduced on ganache (second ticket accepted). Suggested fix: reissue only after the old ticket has really expired, and refuse if `nonceUsed(oldNonce)` is true.
- `FISHCATCH_ADDRESS` must be set as an env var on Vercel; `web/vercel.json` does not bundle `shared/addresses.json`, so the file fallback may not work there (not tested on Vercel).
- `CHAIN_ID` defaults to 25925. For mainnet set `CHAIN_ID=96` together with the mainnet `FISHCATCH_ADDRESS`, or tickets are signed for the wrong chain (`BadSignature`).

## NOT tested / guesses
- A full claim -> reveal -> transfer round on the real testnet: not run by A (needs C's signer key, which A does not have).
- `claim` gas on a real chain: not measured. `reveal` gas (632k for 10 fish) is from ganache, not KUB.
- `_mint` with a real KUB Wallet (smart account): unconfirmed. KUB Wallet is not supported on testnet through WalletConnect, so this can only be tested on mainnet.
- Block timing on the real KUB chain for the 2-block wait in `reveal`.
- Mainnet: `claim` / `reveal` / transfer on the real mainnet contract NOT run yet (needs the Vercel env switched to chain 96 and a real wallet).
- Not verified on KubScan.
- Randomness is the blockhash stand-in. It is NOT safe for anything with real monetary value (a validator could influence it). The fish are game NFTs with no monetary value, so the real risk here is low.

## Decision: Durian Entropy is NOT used (A, 2026-12-15)
- Decided by A: no `FishCatchDurian.sol`; the `claim` -> `reveal` flow stays as it is, mainnet uses `FishCatch` with the blockhash stand-in. Nothing was built or tested for Durian.
- Why: Durian has no testnet (it can only be tested on mainnet with real KUB, and the deployer wallet had 0 KUB on mainnet); the flow would change for B and C after C already finished and tested the current one; a callback with the 150k cbGas in the brief cannot mint 10 fish (~632k gas on ganache), so the design would need a different split (callback stores the seed, `reveal` mints); the SDK is proprietary and use in a public hackathon repo is `[UNVERIFIED]`; and the mainnet freeze is 15:30.
- The submission text MUST say that the randomness is a stand-in (blockhash) and must NOT claim Durian. Possible next step to mention: upgrade to Durian Entropy V2.1 (mainnet `0xa32236611eC11980B1F15760eB3432f7e25EFdC8`).
- `contracts/entropy/` is still in `.gitignore`; if the Durian SDK is ever downloaded, it must not be committed.

## Housekeeping
- `contracts/` uses pnpm (`pnpm-lock.yaml`); `package-lock.json` was removed. `pnpm-workspace.yaml` sets `allowBuilds` for bufferutil and utf-8-validate to false (optional speedups) so `pnpm test` exits 0.
- A testnet wallet shared by the whole team (given by the event) funded the deployer with 2 tKUB. The shared wallet's 1 KUB on mainnet was not touched.

## AI tools used
- Claude Code (Claude Sonnet 5.5): read the spec and briefs, reviewed FishCatch.sol and C's ticket code, ran compile-check and tests, installed dependencies with pnpm, restored deleted files, created the deployer wallet locally (key only in `.env`), ran the testnet deploy and the on-chain checks, ran the cross-check against C's ticket code, drafted messages to C, wrote these notes.
- `test/FishCatch.test.js` and `scripts/deploy.js` were already in the working tree when Claude Code first inspected the repo; it did not write them. Add the tool that did.
