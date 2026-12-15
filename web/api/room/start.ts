// web/api/room/start.ts
import type { StartRoomReq } from "../../../shared/api-types.ts";
import { ROUND_MS } from "../_lib/constants.ts";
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
import { loadRoom, saveRoom, syncRoomStatus, toRoomState } from "../_lib/room.ts";

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!handlePreflightAndMethod(req, res, "POST")) return;

  let body: Partial<StartRoomReq>;
  try {
    body = await readJsonBody<Partial<StartRoomReq>>(req);
  } catch {
    sendError(res, 400, "ข้อมูล JSON ไม่ถูกต้อง");
    return;
  }

  const code = normalizeRoomCode(body.code);
  if (!code) {
    sendError(res, 400, "รหัสห้องไม่ถูกต้อง");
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

    if (room.host !== player) {
      sendError(res, 403, "เฉพาะเจ้าของห้องเท่านั้นที่เริ่มเกมได้");
      return;
    }

    if (room.status !== "lobby") {
      sendError(res, 409, "ห้องนี้เริ่มเกมไปแล้ว");
      return;
    }

    if (room.players.length < 1) {
      sendError(res, 409, "ต้องมีผู้เล่นอย่างน้อย 1 คน");
      return;
    }

    room.status = "playing";
    room.startsAt = now;
    room.endsAt = now + ROUND_MS;
    await saveRoom(room);
    sendJson(res, 200, toRoomState(room, now));
  } catch (err) {
    console.error("[/api/room/start]", err);
    sendError(res, 500, "เริ่มเกมไม่สำเร็จ กรุณาลองใหม่");
  }
}
