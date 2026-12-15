// web/dev-server.ts
// Local API dev server running the exact same handlers as Vercel web/api/*.ts.
// Start with: npm --prefix web run api   (or inside web/: npm run api)
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Wallet } from "ethers";
import type { ApiRequest, ApiResponse } from "./api/_lib/http.ts";
import { sendError } from "./api/_lib/http.ts";
import { getStore } from "./api/_lib/store.ts";
import puzzleAnswerHandler from "./api/puzzle/answer.ts";
import puzzleNewHandler from "./api/puzzle/new.ts";
import roomCreateHandler from "./api/room/create.ts";
import roomJoinHandler from "./api/room/join.ts";
import roomStartHandler from "./api/room/start.ts";
import roomStateHandler from "./api/room/state.ts";
import ticketHandler from "./api/ticket.ts";

function loadEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

// Load web/.env first, then repo-root .env as fallback
const thisDir = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile(path.join(thisDir, ".env"));
loadEnvFile(path.join(thisDir, "..", ".env"));

const ROUTES: Record<string, (req: ApiRequest, res: ApiResponse) => Promise<void>> = {
  "/api/room/create": roomCreateHandler,
  "/api/room/join": roomJoinHandler,
  "/api/room/start": roomStartHandler,
  "/api/room/state": roomStateHandler,
  "/api/puzzle/new": puzzleNewHandler,
  "/api/puzzle/answer": puzzleAnswerHandler,
  "/api/ticket": ticketHandler,
};

const PORT = Number(process.env.API_PORT || "3001");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";

  if (pathname === "/api/health") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ ok: true, store: getStore().kind, now: Date.now() }));
    return;
  }

  const handler = ROUTES[pathname];
  if (!handler) {
    sendError(res, 404, `Unknown API route: ${pathname}`);
    return;
  }

  try {
    await handler(req as ApiRequest, res);
  } catch (err) {
    console.error(`[dev-server] unhandled error on ${pathname}:`, err);
    if (!res.headersSent) {
      sendError(res, 500, "Internal server error");
    }
  }
});

server.listen(PORT, () => {
  const store = getStore();
  let signerPub = "(not configured)";
  const pk = process.env.TICKET_SIGNER_PRIVATE_KEY?.trim();
  if (pk && /^0x[0-9a-fA-F]{64}$/.test(pk)) {
    signerPub = new Wallet(pk).address;
  }
  console.log(`[kub-cast api] listening on http://localhost:${PORT}`);
  console.log(`[kub-cast api] store=${store.kind} chainId=${process.env.CHAIN_ID || "25925"} signer=${signerPub}`);
  console.log(`[kub-cast api] routes: ${Object.keys(ROUTES).join(", ")}`);
});
