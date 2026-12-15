// web/api/_lib/store.ts
// Single store interface with two backends:
// - memory (default for local dev, zero external accounts needed)
// - redis (Upstash / Vercel Redis REST API when env vars are configured)

export interface Store {
  readonly kind: "memory" | "redis";
  get<T = unknown>(key: string): Promise<T | null>;
  set<T = unknown>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  /** Set only if key does not exist. Returns true if set, false if already existed. */
  setNx(key: string, value: string, ttlSeconds?: number): Promise<boolean>;
  incr(key: string, ttlSeconds?: number): Promise<number>;
  del(key: string): Promise<void>;
  listKeys(prefix: string): Promise<string[]>;
}

interface MemoryEntry {
  raw: string;
  expiresAt?: number;
}

const GLOBAL_STORE_KEY = "__kub_cast_memory_store_v1__";

function getGlobalMap(): Map<string, MemoryEntry> {
  const g = globalThis as unknown as Record<string, Map<string, MemoryEntry> | undefined>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = new Map<string, MemoryEntry>();
  }
  return g[GLOBAL_STORE_KEY]!;
}

class MemoryStore implements Store {
  readonly kind = "memory" as const;
  private map: Map<string, MemoryEntry>;

  constructor() {
    this.map = getGlobalMap();
  }

  private readEntry(key: string): MemoryEntry | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== undefined && Date.now() >= entry.expiresAt) {
      this.map.delete(key);
      return null;
    }
    return entry;
  }

  async get<T = unknown>(key: string): Promise<T | null> {
    const entry = this.readEntry(key);
    if (!entry) return null;
    return JSON.parse(entry.raw) as T;
  }

  async set<T = unknown>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined;
    this.map.set(key, { raw: JSON.stringify(value), expiresAt });
  }

  async setNx(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    if (this.readEntry(key) !== null) return false;
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : undefined;
    this.map.set(key, { raw: JSON.stringify(value), expiresAt });
    return true;
  }

  async incr(key: string, ttlSeconds?: number): Promise<number> {
    const current = await this.get<number>(key);
    const next = (typeof current === "number" ? current : 0) + 1;
    await this.set(key, next, ttlSeconds);
    return next;
  }

  async del(key: string): Promise<void> {
    this.map.delete(key);
  }

  async listKeys(prefix: string): Promise<string[]> {
    const now = Date.now();
    const out: string[] = [];
    for (const [k, entry] of this.map.entries()) {
      if (entry.expiresAt !== undefined && now >= entry.expiresAt) {
        this.map.delete(k);
        continue;
      }
      if (k.startsWith(prefix)) out.push(k);
    }
    return out;
  }
}

class RedisRestStore implements Store {
  readonly kind = "redis" as const;
  private url: string;
  private token: string;

  constructor(url: string, token: string) {
    this.url = url.replace(/\/+$/, "");
    this.token = token;
  }

  private async cmd<T = unknown>(args: (string | number)[]): Promise<T> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Redis REST HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    const data = (await res.json()) as { result?: T; error?: string };
    if (data.error) {
      throw new Error(`Redis REST error: ${data.error}`);
    }
    return data.result as T;
  }

  async get<T = unknown>(key: string): Promise<T | null> {
    const raw = await this.cmd<string | null>(["GET", key]);
    if (raw === null || raw === undefined) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  async set<T = unknown>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const raw = JSON.stringify(value);
    if (ttlSeconds && ttlSeconds > 0) {
      await this.cmd(["SET", key, raw, "EX", Math.ceil(ttlSeconds)]);
    } else {
      await this.cmd(["SET", key, raw]);
    }
  }

  async setNx(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    const raw = JSON.stringify(value);
    const args: (string | number)[] = ["SET", key, raw];
    if (ttlSeconds && ttlSeconds > 0) {
      args.push("EX", Math.ceil(ttlSeconds));
    }
    args.push("NX");
    const result = await this.cmd<string | null>(args);
    return result === "OK";
  }

  async incr(key: string, ttlSeconds?: number): Promise<number> {
    const next = await this.cmd<number>(["INCR", key]);
    if (next === 1 && ttlSeconds && ttlSeconds > 0) {
      await this.cmd(["EXPIRE", key, Math.ceil(ttlSeconds)]);
    }
    return Number(next);
  }

  async del(key: string): Promise<void> {
    await this.cmd(["DEL", key]);
  }

  async listKeys(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let cursor = "0";
    for (let guard = 0; guard < 20; guard++) {
      const res = await this.cmd<[string, string[]]>(["SCAN", cursor, "MATCH", `${prefix}*`, "COUNT", 100]);
      if (!Array.isArray(res) || res.length < 2) break;
      cursor = String(res[0]);
      if (Array.isArray(res[1])) keys.push(...res[1]);
      if (cursor === "0") break;
    }
    return keys;
  }
}

let cachedStore: Store | null = null;
let cachedModeKey = "";

export function getStore(): Store {
  const mode = (process.env.STORE || "").trim().toLowerCase();
  const url =
    process.env.REDIS_REST_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.REDIS_REST_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";

  const modeKey = `${mode}|${url ? "1" : "0"}|${token ? "1" : "0"}`;
  if (cachedStore && cachedModeKey === modeKey) {
    return cachedStore;
  }

  const shouldUseRedis =
    mode === "redis" || (mode !== "memory" && Boolean(url && token));

  if (shouldUseRedis) {
    if (!url || !token) {
      throw new Error(
        "STORE=redis requires REDIS_REST_URL and REDIS_REST_TOKEN (or UPSTASH_REDIS_REST_URL / KV_REST_API_URL)"
      );
    }
    cachedStore = new RedisRestStore(url, token);
  } else {
    cachedStore = new MemoryStore();
  }
  cachedModeKey = modeKey;
  return cachedStore;
}
