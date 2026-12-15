// web/api/room/join.ts
import type { JoinRoomReq } from "../../../shared/api-types.ts";
import { MAX_PLAYERS } from "../_lib/constants.ts";
import {
  type ApiRequest,
  type ApiResponse,
  handlePreflightAndMethod,
  normalizePlayerAddress,
  normalizeRoomCode,
  readJsonBody,
  sanitizePlayerName,
  sendError,
  sendJson,
} from "../_lib/http.ts";
import { loadRoom, saveRoom, syncRoomStatus, toRoomState } from "../_lib/room.ts";

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!handlePreflightAndMethod(req, res, "POST")) return;

  let body: Partial<JoinRoomReq>;
  try {
    body = await readJsonBody<Partial<JoinRoomReq>>(req);
  } catch {
    sendError(res, 400, "ข้อมูล JSON ไม่ถูกต้อง");
    return;
  }

  const code = normalizeRoomCode(body.code);
  if (!code) {
    sendError(res, 400, "รหัสห้องไม่ถูกต้อง (ต้องเป็นตัวอักษร/ตัวเลข 4 ตัว)");
    return;
  }

  const player = normalizePlayerAddress(body.player);
  if (!player) {
    sendError(res, 400, "ที่อยู่กระเป๋าไม่ถูกต้อง");
    return;
  }

  try {
    const existing = await loadRoom(code);
    if (!existing) {
      sendError(res, 404, "ไม่พบห้องนี้");
      return;
    }

    const now = Date.now();
    const room = await syncRoomStatus(existing, now);

    // Idempotent rejoin if player is already inside this room
    const alreadyIn = room.players.find((p) => p.address === player);
    if (alreadyIn) {
      if (typeof body.name === "string" && body.name.trim()) {
        alreadyIn.name = sanitizePlayerName(body.name, player);
        await saveRoom(room);
      }
      sendJson(res, 200, toRoomState(room, now));
      return;
    }

    if (room.status !== "lobby") {
      sendError(res, 409, "ห้องนี้เริ่มเกมไปแล้วหรือจบรอบแล้ว");
      return;
    }

    if (room.players.length >= MAX_PLAYERS) {
      sendError(res, 409, `ห้องเต็มแล้ว (สูงสุด ${MAX_PLAYERS} คน)`);
      return;
    }

    room.players.push({
      address: player,
      name: sanitizePlayerName(body.name, player),
      catches: 0,
    });
    await saveRoom(room);
    sendJson(res, 200, toRoomState(room, now));
  } catch (err) {
    console.error("[/api/room/join]", err);
    sendError(res, 500, "เข้าห้องไม่สำเร็จ กรุณาลองใหม่");
  }
}
