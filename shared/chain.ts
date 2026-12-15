// shared/chain.ts - constants every part shares. Source: Builder Hub (llms-full.txt), checked 2026-12-15.
export const KUB_MAINNET = {
  id: 96,
  name: "KUB Network (chain ID 96)",
  rpc: "https://rpc.bitkubchain.io",
  rpcFallback: "https://rpc.kubchain.io",
  nativeCurrency: { name: "KUB", symbol: "KUB", decimals: 18 },
} as const;

export const KUB_TESTNET = {
  id: 25925,
  name: "KUB Testnet (chain ID 25925)",
  rpc: "https://rpc-testnet.bitkubchain.io",
  nativeCurrency: { name: "tKUB", symbol: "tKUB", decimals: 18 },
} as const;

// Never poll faster than this (public RPC bans IPs that do: HTTP 403 "error code: 1006").
export const POLLING_INTERVAL_MS = 12_000;

// Multicall3 (batch reads)
export const MULTICALL3 = "0xcA11bde05977b3631167028862bE2a173976CA11";

// Durian Entropy V2.1, MAINNET ONLY (no testnet deployment)
export const DURIAN_ENTROPY_V21_MAINNET = "0xa32236611eC11980B1F15760eB3432f7e25EFdC8";

// Identify KUB Wallet by EIP-6963 rdns, never by name or window.ethereum.
export const KUB_WALLET_RDNS = "com.kubwallet";
