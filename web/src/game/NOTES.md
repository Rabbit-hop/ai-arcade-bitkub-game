# NOTES (web/src/game, web/src/ui) — for the submission form

## Flow
Home → (Wallet 02, required) → Room 03 / Solo → Waiting 04 → Play 05–08 → RoundEnd 09 → Claim 10 → Reveal 11 → Collection 12 → Transfer 13.
Extras: States 14 (`?screen=states`), RotateGuard 16 (portrait phone overlay), desktop 15 = same screens scaled by Stage + keyboard hints (Space cast, 1–4 answer).
Mock mode: `VITE_MOCK_API=1 pnpm dev` (`?round=20` for a 20 s round). Real: `pnpm api` + `VITE_MOCK_API=0` + deployed address in shared/addresses.json.

## Tested
- `npx tsc -b` passes; `vite build` passes.

## NOT tested (be honest in the form)
- Nothing has been opened in a browser or on a phone by the assistant; all screens, keyboard shortcuts, rotate guard and layout scaling are unverified visually.
- Real wallet (WalletProvider modal, chain switch), real contract claim/reveal/transfer, ticket expiry and rate-limit paths.
- Real API server (only the in-browser mock was written against).
- Multi-tab lobby with real players.

## Known gaps
- The server never reveals the right answer, so the "Escaped" screen shows only the reason (design shows the answer).
- Room-size buttons 2/3/4 are cosmetic (API has no max-players field).
- No pause (Esc) — spec has none. No QR code in the waiting room yet.
- Wallet screen lists supported wallets as text; the real picker/QR is C's modal.
- Cozy Fishing sprites are gitignored (licence); SVG fish are used when the files are absent. Credit: shubibubi.
- web/public/scene.png is untracked — add it before submitting.

## AI tools used
Claude Code (Claude) for code; Claude Design canvas for the UI mockups.
