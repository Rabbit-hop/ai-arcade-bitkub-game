// web/api/room/state.ts
import {
  type ApiRequest,
  type ApiResponse,
  getQueryParam,
  handlePreflightAndMethod,
  normalizeRoomCode,
  sendError,
  sendJson,
} from "../_lib/http.ts";
import { loadRoom, syncRoomStatus, toRoomState } from "../_lib/room.ts";

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!handlePreflightAndMethod(req, res, "GET")) return;

  const code = normalizeRoomCode(getQueryParam(req, "code"));
  if (!code) {
    sendError(res, 400, "กรุณาระบุรหัสห้อง ?code=ABCD");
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
    sendJson(res, 200, toRoomState(room, now));
  } catch (err) {
    console.error("[/api/room/state]", err);
    sendError(res, 500, "อ่านสถานะห้องไม่สำเร็จ");
  }
}
