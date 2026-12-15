# NOTES (contracts)

Write here: what is tested, what is a guess, and which AI tools helped.

## Tested (ran for real)
- `node ../tools/compile-check.js .` -> OK. FishCatch runtime 7,899 bytes, no banned opcodes (istanbul, solc 0.8.24, OZ 5.0.2).
- `node --test test/FishCatch.test.js` (ganache in-process) -> 12/12 pass:
  claim+reveal mints the right count to the player; 10-fish batch (reveal ~632k gas);
  nonce reuse; expired ticket; ticket for another player; ticket from another key;
  tampered count; count 0 and >10; `TooEarly` then reveal then no double reveal;
  unknown request; transfer to a friend; only owner can rotate signer.

## Written but NOT run against a real chain
- `scripts/deploy.js` (legacy type 0, gasPrice from `getFeeData()`): never run on testnet or mainnet yet.
- Nothing is deployed. `shared/addresses.json` is still all null.

## Not tested / guesses
- `_mint` with a real KUB Wallet (smart account) on mainnet: unconfirmed.
- Randomness is the blockhash stand-in. Not safe on mainnet. Durian Entropy (`FishCatchDurian.sol`) not started.
- Behaviour on a real KUB RPC (block timing for the 2-block wait in `reveal`) not checked.
- Not verified on KubScan.

## Housekeeping
- pnpm skipped build scripts for bufferutil / utf-8-validate (optional speedups, harmless).

## AI tools used
- Claude Code (Claude Sonnet 5.5): read the spec, reviewed FishCatch.sol, ran compile-check and tests, restored files, wrote these notes.
- Tests (`test/FishCatch.test.js`) and `scripts/deploy.js` were already in the working tree when I checked; I did not write them in this session. Add the tool that wrote them.
