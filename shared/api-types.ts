// shared/api-types.ts
// THE CONTRACT BETWEEN WEB (person B) AND API (person C).
// Do not change a field without telling both people. All times are ms since epoch (UTC).
// All errors: HTTP 4xx/5xx with JSON body { error: string }.

export type PuzzleKind = "math" | "riddle" | "sequence" | "count" | "memory";

/** POST /api/puzzle/new */
export interface NewPuzzleReq {
  roomCode: string;
  player: string; // wallet address, lower-case 0x...
}
export interface NewPuzzleRes {
  token: string; // opaque; send back unchanged in /api/puzzle/answer
  kind: PuzzleKind;
  question: string; // Thai text
  options: string[]; // exactly 4 choices; the correct answer index is NEVER sent
  timeLimitMs: number; // 10000 by default
  /** optional (memory puzzles): show `items` for `showMs`, then hide them and show the question.
   *  The clock still runs from the moment the puzzle appears. */
  reveal?: { items: string[]; showMs: number };
}

/** POST /api/puzzle/answer */
export interface AnswerReq {
  token: string;
  choice: number; // 0..3
  roomCode: string;
  player: string;
}
export interface AnswerRes {
  correct: boolean;
  inTime: boolean; // answered within timeLimitMs (+1500 ms network grace)
  caught: boolean; // correct && inTime && room playing && bucket not full -> counted
  catches: number; // this player's total catches in this room (max 10)
}

/** POST /api/room/create  (solo:true -> a private room of one that starts immediately) */
export interface CreateRoomReq {
  player: string;
  name?: string;
  solo?: boolean;
}
export interface CreateRoomRes {
  code: string; // 4 chars, A-Z and 2-9 (no 0/O/1/I)
}

/** POST /api/room/join */
export interface JoinRoomReq {
  code: string;
  player: string;
  name?: string;
}

/** POST /api/room/start  (host only; needs >= 1 player; max 4 players per room) */
export interface StartRoomReq {
  code: string;
  player: string;
}

export type RoomStatus = "lobby" | "playing" | "finished";
export interface RoomPlayer {
  address: string;
  name: string;
  catches: number;
  lastCatchAt?: number;
}
/** GET /api/room/state?code=ABCD   (client polls every ~1500 ms) */
export interface RoomState {
  code: string;
  status: RoomStatus;
  host: string;
  players: RoomPlayer[]; // sorted: catches desc, then lastCatchAt asc
  startsAt?: number;
  endsAt?: number; // startsAt + ROUND_MS
  serverNow: number; // use to correct client clock drift
}

/** POST /api/ticket  (only after the room is finished and player has >= 1 catch) */
export interface TicketReq {
  roomCode: string;
  player: string;
  /** save the fish caught so far without waiting for the round to end (ticket count is fixed at that moment) */
  early?: boolean;
}
export interface TicketRes {
  count: number; // 1..10, equals the player's catches
  nonce: string; // decimal string of uint256
  expiry: number; // unix SECONDS (matches contract uint64 expiry)
  sig: string; // 0x... 65 bytes, from the server signer
}

export const ROUND_MS = 180_000;
export const PUZZLE_TIME_MS = 10_000;
export const MAX_PLAYERS = 4;
export const MAX_CATCHES = 10; // = FishCatch.MAX_BATCH
