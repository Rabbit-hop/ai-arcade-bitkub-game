// web/api/_lib/http.ts
// Works identically on Vercel Node Serverless Functions and local web/dev-server.ts.
import type { IncomingMessage, ServerResponse } from "node:http";

export type ApiRequest = IncomingMessage & {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
};

export type ApiResponse = ServerResponse;

export function setCorsHeaders(res: ApiResponse): void {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export function sendJson(res: ApiResponse, statusCode: number, data: unknown): void {
  setCorsHeaders(res);
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

export function sendError(res: ApiResponse, statusCode: number, error: string): void {
  sendJson(res, statusCode, { error });
}

export function handlePreflightAndMethod(
  req: ApiRequest,
  res: ApiResponse,
  allowedMethod: "GET" | "POST"
): boolean {
  setCorsHeaders(res);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return false;
  }
  if (req.method !== allowedMethod) {
    sendError(res, 405, `Method ${req.method || "UNKNOWN"} not allowed (use ${allowedMethod})`);
    return false;
  }
  return true;
}

export async function readJsonBody<T = Record<string, unknown>>(req: ApiRequest): Promise<T> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      return (req.body.trim() ? JSON.parse(req.body) : {}) as T;
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString("utf8").trim();
      return (str ? JSON.parse(str) : {}) as T;
    }
    if (typeof req.body === "object") {
      return req.body as T;
    }
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 64 * 1024) {
      throw new Error("Request body too large");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}

export function getQueryParam(req: ApiRequest, key: string): string {
  if (req.query && req.query[key] !== undefined) {
    const val = req.query[key];
    return Array.isArray(val) ? String(val[0] ?? "") : String(val ?? "");
  }
  const url = new URL(req.url || "/", "http://localhost");
  return url.searchParams.get(key) || "";
}

const ETH_ADDR_RE = /^0x[0-9a-f]{40}$/;

export function normalizePlayerAddress(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const addr = raw.trim().toLowerCase();
  return ETH_ADDR_RE.test(addr) ? addr : null;
}

export function normalizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z2-9]{4}$/.test(code)) return null;
  return code;
}

export function sanitizePlayerName(raw: unknown, fallbackAddress: string): string {
  if (typeof raw === "string") {
    const cleaned = raw.replace(/[\r\n\t]+/g, " ").trim().slice(0, 24);
    if (cleaned.length > 0) return cleaned;
  }
  return `${fallbackAddress.slice(0, 6)}...${fallbackAddress.slice(-4)}`;
}
