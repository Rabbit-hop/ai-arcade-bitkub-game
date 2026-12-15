# B handoff: KUB Cast game UI (read this first in a new chat)

Owner: person B (game + room UI). Team: A contracts, C API/wallet/submit. Deadline: submit by 17:25 on 15 Dec 2026 (hard close 17:40).
Read first: docs/00-MASTER-SPEC.md, docs/02-brief-B-game.md, shared/api-types.ts, shared/web3-interface.ts.

## Rules the user set
- Work lives on the LOCAL branch `b-ui`. Local `main` was reset to `origin/main`. Do NOT push and do NOT touch main unless the user says so.
- Package manager for web/ and contracts/ is **pnpm** (C committed an npm lockfile, we replaced it; tell C).
- Only edit B's area: web/src/game, web/src/ui, web/src/lib/api.ts (plus App.tsx/main.tsx/index.html wiring). Never edit shared/, web/api, web/src/web3, contracts.
- User wants ALL screens and functions finished, then they will test. Do not claim anything works unless it was run.

## Design source
Claude Design canvas "KUB CAST — User Journey Mockup", artifact slug c94c903a-7c6d-4fc0-89fb-88534054e0b2
(https://claude.ai/artifact/RrirHYkkzEpwkt6CYqXVLd). 16 screens, 844x390 landscape, pixel-art, wood+teal palette.
Read files with the artifacts read_file tool (paths project/Main.dc.html, L02..L16). It is edited by someone else, so re-read before building a screen.
tools/design/dump.cjs prints a screen's markup; tools/design/svgn.cjs converts an SVG in a design file to a React component.
Scene background image is web/public/scene.png (added by the user, untracked: ask them to commit it).

## Done (all on b-ui, tsc passes)
- lib/api.ts: typed client for every endpoint + mock server (VITE_MOCK_API=1; ?round=20 shortens the round; mockEndRoom(code)).
- game/useRoom.ts (poll 1.5 s, server clock), game/useCastLoop.ts (rewritten: cast -> puzzle -> caught/escaped, manual cast(), reason codes), game/fish.ts (tier colours from design, fmtClock, shortAddr, formatWeight), game/audio.ts.
- ui/Stage.tsx (scales 844x390 to any window), ui/pixel.css (design classes), ui/session.ts, ui/useGame.ts (mock vs real wallet from C's web3 layer; real needs <WalletProvider> in main.tsx when !MOCK).
- ui/Home.tsx (01), ui/Room.tsx (03), ui/Waiting.tsx (04), ui/FishSprite.tsx, ui/Gallery.tsx.
- ui/scenes/: HomeScene, RoomScene, CastScene, PuzzleScene, CaughtScene, FishArt (tier fish, takes colour), MysteryFish ("?" fish).
- web/public/assets/cozy-fishing/ is gitignored (itch pack licence forbids redistribution); FishSprite uses tier0..4.png if present, else the SVG.

## NOT done yet (do in this order)
1. main.tsx: wrap in <WalletProvider> when !MOCK (import MOCK from lib/api).
2. App.tsx still passes guestAddress to Home/Room/Waiting. Switch to the wallet address from useGame(); decision made: the player must connect a wallet BEFORE creating/joining/playing (the ticket is only issued for an address that is in the room, and the contract checks msg.sender). Gate in Home/Room: no address -> go to the wallet screen, then return.
3. ui/Wallet.tsx (02): wallet list + step chips (1 connected, 2 chain 96/25925, 3 ready), button calls useGame().connect / switchChain; C's modal does the real picking and QR.
4. ui/Play.tsx (05-08 + HUD): useRoom + useCastLoop, scenes by phase (casting CastScene, puzzle/resolving PuzzleScene, caught/escaped/bucketFull CaughtScene + dim overlay), HUD (bucket n/10, clock, top-3), puzzle card + 2x2 answers, caught card ("ปลาปริศนา +1"), escaped card (reason text; the server never reveals the right answer, so do NOT show it), keyboard Space=cast, 1-4=answer, "(เดโม) จบรอบ" button only when MOCK. On room finished call onFinished.
5. ui/RoundEnd.tsx (09), ui/Claim.tsx (10: steps ticket -> claim in wallet -> wait 2 blocks -> reveal using fish.claimFish onStep; cancel hint on 4001 via isUserRejectedError/toFriendlyWeb3Error; rate-limit wait 12 s; ticket expiry countdown), ui/Reveal.tsx (11: staggered reveal, legendary sfx, tx links), ui/Collection.tsx (12: fish.loadFish, refresh cooldown 12 s), ui/Transfer.tsx (13: friends from last room + address input, fish.transferFish), ui/States.tsx (14: 8 error cards), RotateGuard (16: portrait overlay, state kept), desktop (15) = same screens scaled by Stage plus a keyboard-hint card when pointer is fine.
6. Optional: QR code in the waiting room (qrcode is installed), room size (API has no max-players field, buttons 2/3/4 are cosmetic), Esc-to-pause (not implemented, spec has no pause).
7. Notes: fill web/src/game/NOTES.md (what is untested + AI tools used) for the submission form.

## Run
cd web && pnpm install && VITE_MOCK_API=1 pnpm dev   (mock server in the browser; ?round=20 for a 20 s round; ?screen=gallery after step 5 wiring)
Real API: `pnpm api` (port 3001, needs TICKET_SIGNER_PRIVATE_KEY in .env from C) and VITE_MOCK_API=0.
Typecheck: cd web && npx tsc -b

## Open questions / risks
- Nothing has been looked at in a browser by the assistant; only tsc/vite build were run. The user will test.
- Real chain flow (claim/reveal/transfer) untested; needs A's deployed contract in shared/addresses.json.
- Cozy Fishing pack: user agreed to buy full version, keep out of git, credit shubibubi in README.
