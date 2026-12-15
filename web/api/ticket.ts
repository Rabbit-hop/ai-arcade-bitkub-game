// web/api/ticket.ts
// Issues at most ONE claimable ticket per (roomCode, player) — prevents double-claim:
// 1. Ticket record TTL outlives ROOM_TTL_SECONDS so expired cache never allows a free re-mint.
// 2. While cached ticket is valid (now <= expiry), always returns the SAME ticket/nonce.
// 3. During the 15s post-expiry block.timestamp skew window, refuses reissue (409).
// 4. Strictly after expiry + 15s, verifies FishCatch.nonceUsed(oldNonce) on-chain:
//    - true  -> marks claimed=true for full room lifetime and rejects (409)
//    - error -> fails closed (503) so RPC hiccups can never mint a duplicate nonce
//    - false -> safe to reissue a fresh ticket (player doesn't lose fish if prior tx timed out)
import type { TicketReq, TicketRes } from "../../shared/api-types.ts";
import { MAX_CATCHES, ROOM_TTL_SECONDS } from "./_lib/constants.ts";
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
  checkNonceUsedOnChain,
  EXPIRY_SKEW_SECONDS,
  getTicketSigningConfig,
  signCatchTicket,
  type StoredTicket,
} from "./_lib/ticket.ts";

// Keep ticket records strictly longer than rooms (6h + 1h) so a player can never wait out ticket TTL.
const TICKET_RECORD_TTL_SECONDS = ROOM_TTL_SECONDS + 3600;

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

    // Normally the round must be over. `early` lets a player save what they have caught so far:
    // the ticket is issued once per (room, player) and its count is fixed, so it can never be claimed twice.
    const earlyOk = body.early === true && room.status === "playing";
    if (room.status !== "finished" && !earlyOk) {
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
    if (cached) {
      if (cached.claimed) {
        sendError(res, 409, "คุณรับปลาของรอบนี้ไปแล้ว");
        return;
      }

      const sameContract =
        cached.chainId === cfg.chainId &&
        cached.contractAddress.toLowerCase() === cfg.contractAddress.toLowerCase();

      // Still valid on-chain (block.timestamp <= expiry): ALWAYS return the exact same ticket.
      if (sameContract && nowSeconds <= cached.expiry) {
        const out: TicketRes = {
          count: cached.count,
          nonce: cached.nonce,
          expiry: cached.expiry,
          sig: cached.sig,
        };
        sendJson(res, 200, out);
        return;
      }

      // Guard against block.timestamp skew right after expiry so two nonces can never overlap.
      if (sameContract && nowSeconds <= cached.expiry + EXPIRY_SKEW_SECONDS) {
        sendError(res, 409, "ตั๋วเดิมเพิ่งหมดอายุ กรุณารอสักครู่ (15 วินาที) แล้วลองขอใหม่อีกครั้ง");
        return;
      }

      // Strictly expired (or contract changed): verify on-chain whether the old nonce was already claimed.
      let alreadyUsedOnChain: boolean;
      try {
        alreadyUsedOnChain = await checkNonceUsedOnChain({
          chainId: cached.chainId,
          contractAddress: cached.contractAddress,
          nonce: cached.nonce,
        });
      } catch (rpcErr) {
        console.error("[/api/ticket] nonceUsed check failed:", rpcErr);
        sendError(res, 503, "ไม่สามารถตรวจสอบสถานะตั๋วบนเชนได้ชั่วคราว กรุณาลองใหม่");
        return;
      }

      if (alreadyUsedOnChain) {
        await store.set(
          ticketKey,
          { ...cached, claimed: true },
          TICKET_RECORD_TTL_SECONDS
        );
        sendError(res, 409, "คุณรับปลาของรอบนี้ไปแล้ว");
        return;
      }
    }

    const count = Math.min(member.catches, MAX_CATCHES);
    const created = await signCatchTicket({ player, count, nowSeconds });
    await store.set(ticketKey, created, TICKET_RECORD_TTL_SECONDS);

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
