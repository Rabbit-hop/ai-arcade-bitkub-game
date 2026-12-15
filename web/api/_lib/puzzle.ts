// web/api/_lib/puzzle.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PuzzleKind } from "../../../shared/api-types.ts";

export interface ServerPuzzle {
  id: string;
  kind: PuzzleKind;
  question: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
}

export interface PuzzleTokenPayload {
  pid: string;
  player: string;
  roomCode: string;
  iat: number;
  jti: string;
}

let cachedPuzzles: ServerPuzzle[] | null = null;
let cachedPuzzleMap: Map<string, ServerPuzzle> | null = null;

function loadPuzzlesRaw(): ServerPuzzle[] {
  if (cachedPuzzles) return cachedPuzzles;

  const candidates: (string | URL)[] = [
    new URL("../_data/puzzles.json", import.meta.url),
    path.join(process.cwd(), "api", "_data", "puzzles.json"),
    path.join(process.cwd(), "web", "api", "_data", "puzzles.json"),
  ];

  let lastErr: unknown;
  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, "utf8");
      const parsed = JSON.parse(raw) as ServerPuzzle[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        cachedPuzzles = parsed;
        cachedPuzzleMap = new Map(parsed.map((p) => [p.id, p]));
        return cachedPuzzles;
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(`Failed to load puzzles.json: ${String(lastErr)}`);
}

export function getAllPuzzles(): ServerPuzzle[] {
  return loadPuzzlesRaw();
}

export function getPuzzleById(id: string): ServerPuzzle | undefined {
  loadPuzzlesRaw();
  return cachedPuzzleMap?.get(id);
}

function getPuzzleSecret(): string {
  const secret = process.env.PUZZLE_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
    throw new Error("PUZZLE_SECRET env var must be set in production");
  }
  return "dev-only-kub-cast-puzzle-secret-do-not-use-in-prod";
}

function signPayloadB64(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getPuzzleSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createPuzzleToken(payload: PuzzleTokenPayload): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayloadB64(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyPuzzleToken(token: string): PuzzleTokenPayload | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signPayloadB64(payloadB64);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Partial<PuzzleTokenPayload>;
    if (
      typeof parsed.pid !== "string" ||
      typeof parsed.player !== "string" ||
      typeof parsed.roomCode !== "string" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.jti !== "string"
    ) {
      return null;
    }
    return parsed as PuzzleTokenPayload;
  } catch {
    return null;
  }
}

/** pid prefix for puzzles generated on the fly (answer stored in the store, not in puzzles.json) */
export const GENERATED_PREFIX = "g:";
export const generatedAnswerKey = (jti: string) => `gans:${jti}`;

export function pickRandomPuzzle(recentIds: string[], kind?: PuzzleKind): ServerPuzzle {
  const all = getAllPuzzles().filter((p) => !kind || p.kind === kind);
  const recentSet = new Set(recentIds);
  const candidates = all.filter((p) => !recentSet.has(p.id));
  const pool = candidates.length > 0 ? candidates : all;
  const idx = crypto.randomInt(0, pool.length);
  return pool[idx];
}
