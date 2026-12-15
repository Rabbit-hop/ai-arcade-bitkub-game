// web/src/web3/mock.ts
// Mock WalletApi & FishApi for Person B to build and test Game/Room/Result UI
// before real testnet/mainnet wallet integration is wired in.
import { useEffect, useState } from "react";
import type {
  ClaimInput,
  FishApi,
  FishItem,
  ShopApi,
  WalletApi,
} from "../../../shared/web3-interface";

const FISH_STORAGE_KEY = "kub-cast.mock.fish.v1";
const NEXT_ID_STORAGE_KEY = "kub-cast.mock.nextTokenId.v1";
const SESSION_ADDR_KEY = "kub-cast.mock.sessionAddress.v1";
const SESSION_CONNECTED_KEY = "kub-cast.mock.connected.v1";

// Mirrors FishCatch.sol rarity thresholds (55 / 25 / 13 / 6 / 1 %) and weight ranges (grams)
const THRESHOLDS = [55, 80, 93, 99, 100] as const;
const MIN_WEIGHT = [200, 800, 3000, 12000, 40000] as const;
const MAX_WEIGHT = [800, 3000, 12000, 40000, 150000] as const;

interface StoredMockFish extends FishItem {
  owner: string;
}

function safeStorageGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Ignore private-mode storage failures
  }
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Generates a per-tab mock address so 2 browser tabs act as 2 distinct players in lobby testing. */
function getOrCreateTabAddress(): string {
  const storage = typeof window !== "undefined" ? window.sessionStorage : undefined;
  const existing = safeStorageGet(storage, SESSION_ADDR_KEY);
  if (existing && /^0x[0-9a-f]{40}$/.test(existing)) return existing;
  const created = `0x${randomHex(20)}`;
  safeStorageSet(storage, SESSION_ADDR_KEY, created);
  return created;
}

function readAllMockFish(): StoredMockFish[] {
  const storage = typeof window !== "undefined" ? window.localStorage : undefined;
  const raw = safeStorageGet(storage, FISH_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as StoredMockFish[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAllMockFish(items: StoredMockFish[]): void {
  const storage = typeof window !== "undefined" ? window.localStorage : undefined;
  safeStorageSet(storage, FISH_STORAGE_KEY, JSON.stringify(items));
}

function allocateMockTokenId(): string {
  const storage = typeof window !== "undefined" ? window.localStorage : undefined;
  const current = Number(safeStorageGet(storage, NEXT_ID_STORAGE_KEY) || "1");
  const id = Number.isFinite(current) && current >= 1 ? Math.floor(current) : 1;
  safeStorageSet(storage, NEXT_ID_STORAGE_KEY, String(id + 1));
  return String(id);
}

function rollMockFish(): Omit<FishItem, "tokenId"> {
  const roll = Math.floor(Math.random() * 100);
  let tier: 0 | 1 | 2 | 3 | 4 = 0;
  for (let t = 0; t < THRESHOLDS.length; t++) {
    if (roll < THRESHOLDS[t]) {
      tier = t as 0 | 1 | 2 | 3 | 4;
      break;
    }
  }
  const lo = MIN_WEIGHT[tier];
  const hi = MAX_WEIGHT[tier];
  const weightGrams = lo + Math.floor(Math.random() * (hi - lo));
  return { tier, weightGrams };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const listeners = new Set<() => void>();
function notifyWalletChange(): void {
  for (const fn of listeners) fn();
}

let currentAddress: string | null = (() => {
  const storage = typeof window !== "undefined" ? window.sessionStorage : undefined;
  return safeStorageGet(storage, SESSION_CONNECTED_KEY) === "1" ? getOrCreateTabAddress() : null;
})();
let currentChainOk = currentAddress !== null;
let lastMockTxHash = `0x${"a".repeat(64)}`;

export function subscribeMockWallet(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLastMockTxHash(): string {
  return lastMockTxHash;
}

export const mockWalletApi: WalletApi = {
  get address() {
    return currentAddress;
  },
  get chainOk() {
    return currentChainOk;
  },
  async connect() {
    await sleep(300);
    currentAddress = getOrCreateTabAddress();
    currentChainOk = true;
    const storage = typeof window !== "undefined" ? window.sessionStorage : undefined;
    safeStorageSet(storage, SESSION_CONNECTED_KEY, "1");
    notifyWalletChange();
  },
  async disconnect() {
    currentAddress = null;
    currentChainOk = false;
    const storage = typeof window !== "undefined" ? window.sessionStorage : undefined;
    safeStorageSet(storage, SESSION_CONNECTED_KEY, "0");
    notifyWalletChange();
  },
  async switchChain() {
    await sleep(250);
    if (currentAddress) {
      currentChainOk = true;
      notifyWalletChange();
    }
  },
};

export const mockFishApi: FishApi = {
  async claimFish(input: ClaimInput, onStep) {
    if (!currentAddress) {
      throw new Error("Connect a wallet before claiming.");
    }
    const count = Math.max(1, Math.min(10, Math.floor(input.count)));

    onStep?.("claiming");
    await sleep(1500);

    onStep?.("waiting");
    await sleep(3000);

    onStep?.("revealing");
    await sleep(1500);

    lastMockTxHash = `0x${randomHex(32)}`;
    const minted: FishItem[] = [];
    const all = readAllMockFish();
    for (let i = 0; i < count; i++) {
      const rolled = rollMockFish();
      const item: FishItem = {
        tokenId: allocateMockTokenId(),
        tier: rolled.tier,
        weightGrams: rolled.weightGrams,
      };
      minted.push(item);
      all.push({ ...item, owner: currentAddress });
    }
    writeAllMockFish(all);
    return minted;
  },

  async loadFish(address: string) {
    await sleep(200);
    const target = address.trim().toLowerCase();
    return readAllMockFish()
      .filter((f) => f.owner === target)
      .map(({ tokenId, tier, weightGrams }) => ({ tokenId, tier, weightGrams }));
  },

  async transferFish(to: string, tokenId: string) {
    if (!currentAddress) {
      throw new Error("Connect a wallet before sending.");
    }
    const dest = to.trim().toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(dest)) {
      throw new Error("Invalid address.");
    }
    if (dest === currentAddress) {
      throw new Error("You can't send a fish to yourself.");
    }
    await sleep(600);
    const all = readAllMockFish();
    const target = all.find((f) => f.tokenId === tokenId && f.owner === currentAddress);
    if (!target) {
      throw new Error(`Fish #${tokenId} not found in your wallet.`);
    }
    target.owner = dest;
    lastMockTxHash = `0x${randomHex(32)}`;
    writeAllMockFish(all);
  },

  explorerTxUrl(txHash: string) {
    const chainId = Number(import.meta.env.VITE_CHAIN_ID || "25925");
    const host = chainId === 96 ? "https://www.kubscan.com" : "https://testnet.kubscan.com";
    return `${host}/tx/${txHash}`;
  },
};

/** Optional React hook wrapper around mockWalletApi for easy UI state updates. */
export function useMockWallet(): WalletApi {
  const [, setTick] = useState(0);
  useEffect(() => subscribeMockWallet(() => setTick((t) => t + 1)), []);
  return {
    address: mockWalletApi.address,
    chainOk: mockWalletApi.chainOk,
    connect: mockWalletApi.connect,
    disconnect: mockWalletApi.disconnect,
    switchChain: mockWalletApi.switchChain,
  };
}

// ---- mock USDT bait shop (localStorage) ----
const BAIT_KEY = "kub-cast.mock.bait.v1";
const MOCK_PRICE = 100_000n; // 0.1 USDT
export const mockShopApi: ShopApi = {
  available: true,
  async info(address) {
    const bait = Number(safeStorageGet(typeof localStorage === "undefined" ? undefined : localStorage, BAIT_KEY + address) ?? 0);
    return { priceUnits: MOCK_PRICE.toString(), usdtBalanceUnits: "5000000", bait };
  },
  async buyBait(qty, onStep) {
    onStep?.("approving");
    await new Promise((r) => setTimeout(r, 500));
    onStep?.("buying");
    await new Promise((r) => setTimeout(r, 500));
    const addr = safeStorageGet(typeof sessionStorage === "undefined" ? undefined : sessionStorage, SESSION_ADDR_KEY) ?? "";
    const cur = Number(safeStorageGet(localStorage, BAIT_KEY + addr) ?? 0);
    try { localStorage.setItem(BAIT_KEY + addr, String(cur + qty)); } catch { /* private mode */ }
    return "0x" + "ab".repeat(32);
  },
};
