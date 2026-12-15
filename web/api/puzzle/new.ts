// web/api/puzzle/new.ts
import crypto from "node:crypto";
import type { NewPuzzleReq, NewPuzzleRes } from "../../../shared/api-types.ts";
import { genRandom } from "../../../shared/puzzle-gen.ts";
import { PUZZLE_TIME_MS, ROOM_TTL_SECONDS, USED_PUZZLE_TTL_SECONDS } from "../_lib/constants.ts";
import {
  type ApiRequest,
  type ApiResponse,
  handlePreflightAndMethod,
  normalizePlayerAddress,
  normalizeRoomCode,
  readJsonBody,
  sendError,
  sendJson,
} from "../_lib/http.ts";
import {
  GENERATED_PREFIX,
  createPuzzleToken,
  generatedAnswerKey,
  pickRandomPuzzle,
} from "../_lib/puzzle.ts";
import { loadRoom, syncRoomStatus } from "../_lib/room.ts";
import { getStore } from "../_lib/store.ts";

const RECENT_HISTORY_LIMIT = 30;

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!handlePreflightAndMethod(req, res, "POST")) return;

  let body: Partial<NewPuzzleReq>;
  try {
    body = await readJsonBody<Partial<NewPuzzleReq>>(req);
  } catch {
    sendError(res, 400, "ข้อมูล JSON ไม่ถูกต้อง");
    return;
  }

  const roomCode = normalizeRoomCode(body.roomCode);
  const player = normalizePlayerAddress(body.player);
  if (!roomCode || !player) {
    sendError(res, 400, "ต้องระบุ roomCode และ player ที่ถูกต้อง");
    return;
  }

  try {
    const existing = await loadRoom(roomCode);
    if (!existing) {
      sendError(res, 404, "ไม่พบห้องนี้");
      return;
    }

    const now = Date.now();
    const room = await syncRoomStatus(existing, now);

    const member = room.players.find((p) => p.address === player);
    if (!member) {
      sendError(res, 403, "ผู้เล่นไม่ได้อยู่ในห้องนี้");
      return;
    }

    if (room.status !== "playing") {
      sendError(res, 409, "ห้องยังไม่ได้เริ่มหรือจบรอบแล้ว");
      return;
    }

    const store = getStore();
    const seenKey = `seen:${roomCode}:${player}`;
    const recentIds = (await store.get<string[]>(seenKey)) || [];
    const jti = crypto.randomBytes(6).toString("hex");

    // ~25% riddles from the fixed bank (no repeats per player); the rest are generated fresh.
    let pid: string;
    let kind: NewPuzzleRes["kind"];
    let question: string;
    let options: string[];
    let reveal: NewPuzzleRes["reveal"];
    if (crypto.randomInt(0, 100) < 25) {
      const puzzle = pickRandomPuzzle(recentIds, "riddle");
      pid = puzzle.id;
      kind = puzzle.kind;
      question = puzzle.question;
      options = [...puzzle.options];
      await store.set(seenKey, [...recentIds.slice(-(RECENT_HISTORY_LIMIT - 1)), puzzle.id], ROOM_TTL_SECONDS);
    } else {
      const g = genRandom((n) => crypto.randomInt(0, n));
      pid = `${GENERATED_PREFIX}${g.kind}`;
      kind = g.kind;
      question = g.question;
      options = [...g.options];
      reveal = g.reveal;
      // the answer lives only on the server, keyed by this ticket's jti
      await store.set(generatedAnswerKey(jti), g.answerIndex, USED_PUZZLE_TTL_SECONDS);
    }

    const token = createPuzzleToken({ pid, player, roomCode, iat: now, jti });

    // NEVER send answerIndex to client!
    const out: NewPuzzleRes = {
      token,
      kind,
      question,
      options,
      timeLimitMs: PUZZLE_TIME_MS,
      ...(reveal ? { reveal } : {}),
    };
    sendJson(res, 200, out);
  } catch (err) {
    console.error("[/api/puzzle/new]", err);
    sendError(res, 500, "สร้างโจทย์ไม่สำเร็จ กรุณาลองใหม่");
  }
}
