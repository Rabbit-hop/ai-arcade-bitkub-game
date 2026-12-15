// web/src/web3/errors.ts
// Friendly Thai error mapping for wallet & KUB RPC errors (especially EIP-1193 code 4001).

export class WalletActionError extends Error {
  readonly code?: number | string;
  readonly userRejected: boolean;

  constructor(message: string, code?: number | string, userRejected = false) {
    super(message);
    this.name = "WalletActionError";
    this.code = code;
    this.userRejected = userRejected;
  }
}

function collectErrorStrings(err: unknown): string {
  if (!err || typeof err !== "object") return String(err ?? "");
  const parts: string[] = [];
  let cur: unknown = err;
  for (let depth = 0; depth < 6 && cur && typeof cur === "object"; depth++) {
    const rec = cur as Record<string, unknown>;
    if (typeof rec.shortMessage === "string") parts.push(rec.shortMessage);
    if (typeof rec.message === "string") parts.push(rec.message);
    if (typeof rec.details === "string") parts.push(rec.details);
    if (typeof rec.name === "string") parts.push(rec.name);
    cur = rec.cause;
  }
  return parts.join(" | ");
}

function findErrorCode(err: unknown): number | string | undefined {
  let cur: unknown = err;
  for (let depth = 0; depth < 6 && cur && typeof cur === "object"; depth++) {
    const rec = cur as Record<string, unknown>;
    if (typeof rec.code === "number" || typeof rec.code === "string") {
      return rec.code;
    }
    cur = rec.cause;
  }
  return undefined;
}

export function isUserRejectedError(err: unknown): boolean {
  if (err instanceof WalletActionError && err.userRejected) return true;
  const code = findErrorCode(err);
  if (code === 4001 || code === "4001" || code === "ACTION_REJECTED") return true;
  const text = collectErrorStrings(err).toLowerCase();
  return (
    text.includes("user rejected") ||
    text.includes("user denied") ||
    text.includes("user cancelled") ||
    text.includes("user canceled") ||
    text.includes("rejected the request")
  );
}

export function isRateLimitError(err: unknown): boolean {
  const text = collectErrorStrings(err).toLowerCase();
  return (
    text.includes("429") ||
    text.includes("403") ||
    text.includes("error code: 1006") ||
    text.includes("too many requests") ||
    text.includes("rate limit")
  );
}

export function toFriendlyWeb3Error(err: unknown): WalletActionError {
  if (err instanceof WalletActionError) return err;

  const code = findErrorCode(err);
  if (isUserRejectedError(err)) {
    return new WalletActionError("คุณกดยกเลิกธุรกรรมในกระเป๋า", 4001, true);
  }

  const text = collectErrorStrings(err);
  const lower = text.toLowerCase();

  if (lower.includes("ticketused")) {
    return new WalletActionError("ตั๋วนี้ถูกใช้รับปลาไปแล้ว", code);
  }
  if (lower.includes("ticketexpired")) {
    return new WalletActionError("ตั๋วรับปลาหมดอายุแล้ว กรุณาลองขอตั๋วใหม่อีกครั้ง", code);
  }
  if (lower.includes("badsignature")) {
    return new WalletActionError("ลายเซ็นตั๋วไม่ตรงกับสัญญา กรุณาตรวจสอบเครือข่าย", code);
  }
  if (lower.includes("alreadyrevealed")) {
    return new WalletActionError("รายการนี้เปิดรับปลาไปแล้ว", code);
  }
  if (lower.includes("tooearly")) {
    return new WalletActionError("ระบบกำลังรออีก 1 บล็อกเพื่อสุ่มปลา กรุณาลองอีกครั้ง", code);
  }
  if (lower.includes("insufficient funds") || lower.includes("not enough funds")) {
    return new WalletActionError("ยอด KUB ในกระเป๋าไม่พอสำหรับค่าแก๊ส", code);
  }
  if (isRateLimitError(err)) {
    return new WalletActionError(
      "เครือข่าย RPC มีผู้ใช้งานหนาแน่น กรุณารอสักครู่แล้วลองใหม่",
      code
    );
  }

  return new WalletActionError(
    text ? `ทำรายการไม่สำเร็จ: ${text.slice(0, 140)}` : "ทำรายการไม่สำเร็จ กรุณาลองใหม่",
    code
  );
}
