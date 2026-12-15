// web/api/_lib/room.ts
import crypto from "node:crypto";
import type { RoomPlayer, RoomState, RoomStatus } from "../../../shared/api-types.ts";
import { ROOM_CODE_ALPHABET, ROOM_TTL_SECONDS } from "./constants.ts";
import { getStore } from "./store.ts";

export interface StoredRoom {
  code: string;
  status: RoomStatus;
  host: string;
  solo: boolean;
  players: RoomPlayer[];
  startsAt?: number;
  endsAt?: number;
  createdAt: number;
}

export function roomKey(code: string): string {
  return `room:${code}`;
}

export async function generateUniqueRoomCode(): Promise<string> {
  const store = getStore();
  for (let attempt = 0; attempt < 30; attempt++) {
    const bytes = crypto.randomBytes(4);
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    const existing = await store.get<StoredRoom>(roomKey(code));
    if (!existing) return code;
  }
  throw new Error("Could not allocate unique room code");
}

export async function loadRoom(code: string): Promise<StoredRoom | null> {
  const store = getStore();
  return store.get<StoredRoom>(roomKey(code));
}

export async function saveRoom(room: StoredRoom): Promise<void> {
  const store = getStore();
  await store.set(roomKey(room.code), room, ROOM_TTL_SECONDS);
}

/** Runs fn while holding a short per-room lock, so concurrent read-modify-write cycles can't overwrite each other's catches. */
export async function withRoomLock<T>(code: string, fn: () => Promise<T>): Promise<T> {
  const store = getStore();
  const key = `lock:${roomKey(code)}`;
  let got = false;
  for (let i = 0; i < 40 && !got; i++) {
    got = await store.setNx(key, "1", 5);
    if (!got) await new Promise((r) => setTimeout(r, 50));
  }
  try {
    return await fn();
  } finally {
    if (got) await store.del(key);
  }
}

/** Auto-transitions playing -> finished once now > endsAt. Re-reads the room under the lock so it never saves stale catches. */
export async function syncRoomStatus(room: StoredRoom, now = Date.now()): Promise<StoredRoom> {
  if (room.status === "playing" && room.endsAt !== undefined && now > room.endsAt) {
    return withRoomLock(room.code, async () => {
      const fresh = (await loadRoom(room.code)) ?? room;
      if (fresh.status === "playing") {
        fresh.status = "finished";
        await saveRoom(fresh);
      }
      return fresh;
    });
  }
  return room;
}

export function sortPlayers(players: RoomPlayer[]): RoomPlayer[] {
  return [...players].sort((a, b) => {
    if (b.catches !== a.catches) return b.catches - a.catches;
    const aLast = a.lastCatchAt ?? Number.POSITIVE_INFINITY;
    const bLast = b.lastCatchAt ?? Number.POSITIVE_INFINITY;
    if (aLast !== bLast) return aLast - bLast;
    return a.address.localeCompare(b.address);
  });
}

export function toRoomState(room: StoredRoom, serverNow = Date.now()): RoomState {
  return {
    code: room.code,
    status: room.status,
    host: room.host,
    players: sortPlayers(room.players),
    ...(room.startsAt !== undefined ? { startsAt: room.startsAt } : {}),
    ...(room.endsAt !== undefined ? { endsAt: room.endsAt } : {}),
    serverNow,
  };
}
