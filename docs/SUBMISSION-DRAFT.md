# Submission draft (fill the [ ] before 17:25; deadline 17:40)

Only facts that are verified are written as facts. Everything in [brackets] is still unknown or untested.
Do not claim Durian Entropy. Do not claim anything that was not tested.

## Name and pitch
- Game name: KUB Cast [final name not decided by the team]
- One-line pitch: Fish with your friends: solve a quick puzzle to hook each fish, then claim your catch as a randomly rolled fish NFT on KUB Chain.
- Genre: casual fishing + puzzle, multiplayer rooms (2-4 players) and solo.

## How to play
1. Open the link on a phone (landscape) or a computer. [play link]
2. Create a room (or solo), share the 4-letter code with friends.
3. For 3 minutes, cast the line. Each time a fish bites, answer a 4-choice puzzle within 10 seconds. A right answer in time catches the fish; a wrong or late answer lets it get away. Up to 10 fish per player per round.
4. The player with the most fish wins (tie: whoever caught their last fish first).
5. After the round, press "claim": one transaction mints your fish NFTs. Look at them in your inventory and send them to a friend.

## What is on-chain and why
- Contract: `FishCatch` (ERC-721), KUB Mainnet (chain 96): [mainnet address] deployed in block [block], deploy tx [hash]. KubScan: [link].
- Players never sign messages. The only transactions are `claim`, `reveal` and transfers.
- The game server checks the puzzles and signs one claim ticket per player per round (count, nonce, expiry, bound to the chain, the contract and the player). The contract verifies the ticket signature, accepts each nonce once, and records the request.
- `reveal` mints one NFT per caught fish with a rarity (55% Sardine, 25% Mackerel, 13% Tuna, 6% Swordfish, 1% Cyber Leviathan) and a weight. The result is stored on-chain (`fishOf`) and shown in the player's inventory.
- Why on-chain: the fish are real, tradable, transferable NFTs owned by the player, and the claim step keeps the game flow free of wallet pop-ups (one transaction per round, not one per cast).
- The server also refuses a second ticket for the same room and player once the first nonce was used on-chain (it reads `nonceUsed`).

## Honest notes (put these in the form)
- Randomness: the contract uses a blockhash-based stand-in, NOT Durian Entropy. It is fine for game NFTs with no monetary value but would not be safe for valuable items. Next step: switch to Durian Entropy V2.1.
- Mobile wallet: [KUB Wallet claim/reveal/transfer on mainnet: tested / not tested]
- [Anything else that did not work]

## Transactions to show (KubScan)
- Deploy: [tx]
- claim: [tx]
- reveal: [tx]
- transfer: [tx]

## Links
- Play: [url]
- GitHub (public, verified public on 2026-12-15): https://github.com/Rabbit-hop/ai-arcade-bitkub-game
- Demo video (< 3 min): [url]
- KUB Developer Center project: [url, create at https://developers.kubchain.com if there is none]
- Cover image 16:9 and 1-3 screenshots: [files]

## AI tools used and what they did
- Contracts (A): Claude Code (Claude Sonnet 5.5) reviewed the contract, ran the compile check and tests, deployed to testnet, checked the chain, and reviewed the server ticket code against the contract (found the double-claim problem that was then fixed). [Add the tool that wrote FishCatch.sol, the 12 tests and deploy.js.]
- API and wallet layer (C): Google Antigravity (per `web/api/NOTES.md` and `web/src/web3/NOTES.md`).
- Game UI (B): [tool, see `web/src/game/NOTES.md`]
- Per-folder notes: `contracts/NOTES.md`, `web/api/NOTES.md`, `web/src/web3/NOTES.md`, `web/src/game/NOTES.md`.

## Rights
- [ ] Confirm the organisers may show the team name, game name and links.

## Before sending (checklist)
- [ ] Play link opens on a phone and a room can be created without "room not found"
- [ ] A full round on mainnet with a real wallet, tx hashes saved
- [ ] No `.env`, private key or Durian SDK in the public repo
