// web/api/ticket.ts
import type { TicketReq, TicketRes } from "../../shared/api-types.ts";
import { MAX_CATCHES, TICKET_TTL_SECONDS } from "./_lib/constants.ts";
import {
  type ApiRequest,
  type ApiResponse,
  handlePreflightAndMethod,
  normalizePlayerAddress,
  normalizeRoomCode,
  readJsonBody,
  sendError,
  sendJson,
} from "./_lib/http.ts";
import { loadRoom, syncRoomStatus } from "./_lib/room.ts";
import { getStore } from "./_lib/store.ts";
import {
  getTicketSigningConfig,
  signCatchTicket,
  type StoredTicket,
} from "./_lib/ticket.ts";

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!handlePreflightAndMethod(req, res, "POST")) return;

  let body: Partial<TicketReq>;
  try {
    body = await readJsonBody<Partial<TicketReq>>(req);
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

    if (room.status !== "finished") {
      sendError(res, 409, "ยังไม่จบรอบ ไม่สามารถออกตั๋วรับปลาได้");
      return;
    }

    if (member.catches < 1) {
      sendError(res, 409, "คุณยังไม่ได้ปลาในรอบนี้ จึงไม่มีตั๋วสำหรับรับปลา");
      return;
    }

    const cfg = getTicketSigningConfig();
    const store = getStore();
    const ticketKey = `ticket:${roomCode}:${player}`;
    const nowSeconds = Math.floor(now / 1000);

    const cached = await store.get<StoredTicket>(ticketKey);
    if (
      cached &&
      cached.expiry > nowSeconds + 30 &&
      cached.chainId === cfg.chainId &&
      cached.contractAddress.toLowerCase() === cfg.contractAddress.toLowerCase()
    ) {
      const out: TicketRes = {
        count: cached.count,
        nonce: cached.nonce,
        expiry: cached.expiry,
        sig: cached.sig,
      };
      sendJson(res, 200, out);
      return;
    }

    const count = Math.min(member.catches, MAX_CATCHES);
    const created = await signCatchTicket({ player, count, nowSeconds });
    await store.set(ticketKey, created, TICKET_TTL_SECONDS + 300);

    const out: TicketRes = {
      count: created.count,
      nonce: created.nonce,
      expiry: created.expiry,
      sig: created.sig,
    };
    sendJson(res, 200, out);
  } catch (err) {
    console.error("[/api/ticket]", err);
    sendError(res, 500, "สร้างตั๋วรับปลาไม่สำเร็จ กรุณาตรวจสอบการตั้งค่าเซิร์ฟเวอร์");
  }
}
