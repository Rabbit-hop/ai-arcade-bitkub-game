// web/api/_lib/constants.ts
// Runtime constants matching shared/api-types.ts (kept local so Vercel serverless
// works cleanly regardless of Root Directory setting).
export const ROUND_MS = 180_000;
export const PUZZLE_TIME_MS = 10_000;
export const PUZZLE_GRACE_MS = 1_500;
export const MAX_PLAYERS = 4;
export const MAX_CATCHES = 10;
export const ROOM_TTL_SECONDS = 6 * 60 * 60; // 6 hours
export const TICKET_TTL_SECONDS = 3600; // 1 hour
export const USED_PUZZLE_TTL_SECONDS = 2 * 60 * 60; // 2 hours
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // A-Z, 2-9 (no 0/O/1/I)
