// shared/web3-interface.ts
// THE CONTRACT BETWEEN GAME UI (person B) AND WALLET/CHAIN LAYER (person C).
// Person C implements these in web/src/web3/. Person B codes against the types and
// uses web/src/web3/mock.ts (written by C first, in the first 15 minutes) until the real thing works.

export interface FishItem {
  tokenId: string; // decimal string
  tier: 0 | 1 | 2 | 3 | 4; // 0 common ... 4 legendary
  weightGrams: number;
}

export interface ClaimInput {
  count: number;
  nonce: string;
  expiry: number;
  sig: string;
}

export interface WalletApi {
  address: string | null; // lower-case, null when disconnected
  chainOk: boolean; // connected AND on chain 96 (mainnet) or 25925 (testnet) per env
  connect(): Promise<void>; // opens the wallet picker (EIP-6963 list + KUB Wallet QR)
  disconnect(): Promise<void>;
  switchChain(): Promise<void>;
}

export interface FishApi {
  /** claim() tx -> wait receipt -> wait >= 2 blocks -> reveal() tx -> return fish. onStep for UI text. */
  claimFish(input: ClaimInput, onStep?: (step: "claiming" | "waiting" | "revealing") => void): Promise<FishItem[]>;
  /** Fish owned by `address` (from FishCaught / Transfer logs; poll no faster than every 12 s). */
  loadFish(address: string): Promise<FishItem[]>;
  transferFish(to: string, tokenId: string): Promise<void>;
  explorerTxUrl(txHash: string): string; // https://www.kubscan.com/tx/<hash> style link (check the exact explorer host in docs)
}

export const TIER_NAMES = ["Sardine", "Mackerel", "Tuna", "Swordfish", "Cyber Leviathan"] as const;

/** USDT in-game utility: pay USDT for golden bait (FishShop.sol). Price is in USDT base units (6 decimals). */
export interface ShopApi {
  /** false when FishShop / USDT addresses are not configured for this chain */
  available: boolean;
  info(address: string): Promise<{ priceUnits: string; usdtBalanceUnits: string; bait: number }>;
  /** approve USDT (resetting a non-zero allowance to 0 first) then buyBait(). Returns the buy tx hash. */
  buyBait(qty: number, onStep?: (step: "approving" | "buying") => void): Promise<string>;
}
