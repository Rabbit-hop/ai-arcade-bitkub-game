// web/api/room/create.ts
import type { CreateRoomReq, CreateRoomRes } from "../../../shared/api-types.ts";
import { ROUND_MS } from "../_lib/constants.ts";
import {
  type ApiRequest,
  type ApiResponse,
  handlePreflightAndMethod,
  normalizePlayerAddress,
  readJsonBody,
  sanitizePlayerName,
  sendError,
  sendJson,
} from "../_lib/http.ts";
import { generateUniqueRoomCode, saveRoom, type StoredRoom } from "../_lib/room.ts";

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!handlePreflightAndMethod(req, res, "POST")) return;

  let body: Partial<CreateRoomReq>;
  try {
    body = await readJsonBody<Partial<CreateRoomReq>>(req);
  } catch {
    sendError(res, 400, "ข้อมูล JSON ไม่ถูกต้อง");
    return;
  }

  const player = normalizePlayerAddress(body.player);
  if (!player) {
    sendError(res, 400, "ที่อยู่กระเป๋าไม่ถูกต้อง (ต้องเป็น 0x...)");
    return;
  }

  const solo = Boolean(body.solo);
  const name = sanitizePlayerName(body.name, player);
  const now = Date.now();

  try {
    const code = await generateUniqueRoomCode();
    const room: StoredRoom = {
      code,
      status: solo ? "playing" : "lobby",
      host: player,
      solo,
      players: [{ address: player, name, catches: 0 }],
      ...(solo ? { startsAt: now, endsAt: now + ROUND_MS } : {}),
      createdAt: now,
    };
    await saveRoom(room);
    const out: CreateRoomRes = { code };
    sendJson(res, 200, out);
  } catch (err) {
    console.error("[/api/room/create]", err);
    sendError(res, 500, "สร้างห้องไม่สำเร็จ กรุณาลองใหม่");
  }
}
