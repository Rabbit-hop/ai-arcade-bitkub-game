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
    return new WalletActionError("Cancelled in wallet.", 4001, true);
  }

  const text = collectErrorStrings(err);
  const lower = text.toLowerCase();

  if (lower.includes("ticketused")) {
    return new WalletActionError("This ticket was already used.", code);
  }
  if (lower.includes("ticketexpired")) {
    return new WalletActionError("Ticket expired. Request a new one.", code);
  }
  if (lower.includes("badsignature")) {
    return new WalletActionError("Ticket signature mismatch. Check the network.", code);
  }
  if (lower.includes("alreadyrevealed")) {
    return new WalletActionError("This catch was already revealed.", code);
  }
  if (lower.includes("tooearly")) {
    return new WalletActionError("Waiting for one more block. Try again.", code);
  }
  if (lower.includes("insufficient funds") || lower.includes("not enough funds")) {
    return new WalletActionError("Not enough KUB for gas.", code);
  }
  if (isRateLimitError(err)) {
    return new WalletActionError(
      "Network busy. Wait a moment and retry.",
      code
    );
  }

  return new WalletActionError(
    text ? `Transaction failed: ${text.slice(0, 140)}` : "Transaction failed. Try again.",
    code
  );
}
