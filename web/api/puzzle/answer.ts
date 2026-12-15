// web/api/puzzle/answer.ts
import type { AnswerReq, AnswerRes } from "../../../shared/api-types.ts";
import {
  MAX_CATCHES,
  PUZZLE_GRACE_MS,
  PUZZLE_TIME_MS,
  USED_PUZZLE_TTL_SECONDS,
} from "../_lib/constants.ts";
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
  generatedAnswerKey,
  getPuzzleById,
  verifyPuzzleToken,
} from "../_lib/puzzle.ts";
import { loadRoom, saveRoom, withRoomLock } from "../_lib/room.ts";
import { getStore } from "../_lib/store.ts";

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!handlePreflightAndMethod(req, res, "POST")) return;

  let body: Partial<AnswerReq>;
  try {
    body = await readJsonBody<Partial<AnswerReq>>(req);
  } catch {
    sendError(res, 400, "ข้อมูล JSON ไม่ถูกต้อง");
    return;
  }

  const roomCode = normalizeRoomCode(body.roomCode);
  const player = normalizePlayerAddress(body.player);
  const token = typeof body.token === "string" ? body.token.trim() : "";
  const choice = body.choice;

  if (!roomCode || !player || !token) {
    sendError(res, 400, "ข้อมูลไม่ครบถ้วน (token, roomCode, player)");
    return;
  }

  if (typeof choice !== "number" || !Number.isInteger(choice) || choice < 0 || choice > 3) {
    sendError(res, 400, "ตัวเลือกคำตอบต้องเป็นเลข 0 ถึง 3");
    return;
  }

  const payload = verifyPuzzleToken(token);
  if (!payload) {
    sendError(res, 400, "โทเค็นโจทย์ไม่ถูกต้อง");
    return;
  }

  if (payload.player !== player || payload.roomCode !== roomCode) {
    sendError(res, 403, "โทเค็นไม่ตรงกับผู้เล่นหรือห้องนี้");
    return;
  }

  try {
    const store = getStore();
    const usedKey = `used:${payload.roomCode}:${payload.player}:${payload.pid}:${payload.iat}:${payload.jti}`;
    const markedFresh = await store.setNx(usedKey, "1", USED_PUZZLE_TTL_SECONDS);
    if (!markedFresh) {
      sendError(res, 409, "ส่งคำตอบสำหรับโจทย์นี้ไปแล้ว");
      return;
    }

    let answerIndex: number | undefined;
    if (payload.pid.startsWith(GENERATED_PREFIX)) {
      answerIndex = (await store.get<number>(generatedAnswerKey(payload.jti))) ?? undefined;
    } else {
      answerIndex = getPuzzleById(payload.pid)?.answerIndex;
    }
    if (answerIndex === undefined) {
      sendError(res, 400, "ไม่พบข้อมูลโจทย์");
      return;
    }

    const result = await withRoomLock(roomCode, async () => {
      const room = await loadRoom(roomCode);
      if (!room) {
        sendError(res, 404, "ไม่พบห้องนี้");
        return null;
      }

      const member = room.players.find((p) => p.address === player);
      if (!member) {
        sendError(res, 403, "ผู้เล่นไม่ได้อยู่ในห้องนี้");
        return null;
      }

      const now = Date.now();
      const correct = choice === answerIndex;
      const inTime = now >= payload.iat && now - payload.iat <= PUZZLE_TIME_MS + PUZZLE_GRACE_MS;

      // Allow 1500ms network grace at round end, provided ticket hasn't been issued yet
      const alreadyTicketed = (await store.get(`ticket:${roomCode}:${player}`)) !== null;
      const roomPlayable =
        !alreadyTicketed &&
        room.startsAt !== undefined &&
        room.endsAt !== undefined &&
        now <= room.endsAt + PUZZLE_GRACE_MS;

      const caught = correct && inTime && roomPlayable && member.catches < MAX_CATCHES;

      if (caught) {
        member.catches += 1;
        member.lastCatchAt = now;
        await saveRoom(room);
      }
      return { correct, inTime, caught, catches: member.catches };
    });
    if (!result) return;
    const out: AnswerRes = result;
    sendJson(res, 200, out);
  } catch (err) {
    console.error("[/api/puzzle/answer]", err);
    sendError(res, 500, "ตรวจคำตอบไม่สำเร็จ กรุณาลองใหม่");
  }
}
