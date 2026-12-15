// web/src/web3/chains.ts
// KUB Mainnet (96) & Testnet (25925) definitions and contract config helpers.
import { defineChain, type Chain } from "viem";
import addressesJson from "../../../shared/addresses.json";
import { KUB_MAINNET, KUB_TESTNET, MULTICALL3 } from "../../../shared/chain";

export const kubMainnet: Chain = defineChain({
  id: KUB_MAINNET.id,
  name: "KUB Mainnet",
  nativeCurrency: { name: "KUB", symbol: "KUB", decimals: 18 },
  rpcUrls: {
    default: { http: [KUB_MAINNET.rpc, KUB_MAINNET.rpcFallback] },
  },
  blockExplorers: {
    default: { name: "KubScan", url: "https://www.kubscan.com" },
  },
  contracts: {
    multicall3: { address: MULTICALL3 },
  },
  fees: { baseFeeMultiplier: 1 },
});

export const kubTestnet: Chain = defineChain({
  id: KUB_TESTNET.id,
  name: "KUB Testnet",
  nativeCurrency: { name: "tKUB", symbol: "tKUB", decimals: 18 },
  rpcUrls: {
    default: { http: [KUB_TESTNET.rpc] },
  },
  blockExplorers: {
    default: { name: "KubScan Testnet", url: "https://testnet.kubscan.com" },
  },
  testnet: true,
  fees: { baseFeeMultiplier: 1 },
});

const rawEnvChainId = Number(import.meta.env.VITE_CHAIN_ID || "25925");
export const TARGET_CHAIN_ID: 96 | 25925 = rawEnvChainId === 96 ? 96 : 25925;
export const TARGET_CHAIN: Chain = TARGET_CHAIN_ID === 96 ? kubMainnet : kubTestnet;
export const TARGET_CHAIN_HEX = `0x${TARGET_CHAIN_ID.toString(16)}`;
export const TARGET_RPC_URL =
  TARGET_CHAIN_ID === 96 ? KUB_MAINNET.rpc : KUB_TESTNET.rpc;

const ETH_ADDR_RE = /^0x[0-9a-fA-F]{40}$/;

interface NetworkAddressEntry {
  chainId?: number;
  FishCatch?: string | null;
  deployBlock?: number | null;
  ticketSigner?: string | null;
}

interface AddressesConfig {
  testnet?: NetworkAddressEntry;
  mainnet?: NetworkAddressEntry;
}

const addresses = addressesJson as AddressesConfig;

export function getFishCatchAddress(): `0x${string}` | null {
  const fromEnv = (import.meta.env.VITE_FISHCATCH_ADDRESS || "").trim();
  if (ETH_ADDR_RE.test(fromEnv)) return fromEnv as `0x${string}`;

  const net = TARGET_CHAIN_ID === 96 ? addresses.mainnet : addresses.testnet;
  const fromJson = typeof net?.FishCatch === "string" ? net.FishCatch.trim() : "";
  if (ETH_ADDR_RE.test(fromJson)) return fromJson as `0x${string}`;
  return null;
}

export function getDeployBlock(): bigint {
  const fromEnv = Number(import.meta.env.VITE_DEPLOY_BLOCK || "");
  if (Number.isInteger(fromEnv) && fromEnv > 0) return BigInt(fromEnv);

  const net = TARGET_CHAIN_ID === 96 ? addresses.mainnet : addresses.testnet;
  if (typeof net?.deployBlock === "number" && net.deployBlock > 0) {
    return BigInt(net.deployBlock);
  }
  return 0n;
}

export function getReownProjectId(): string {
  return (import.meta.env.VITE_REOWN_PROJECT_ID || "").trim();
}

export function explorerTxUrl(txHash: string): string {
  const base =
    TARGET_CHAIN_ID === 96
      ? "https://www.kubscan.com"
      : "https://testnet.kubscan.com";
  return `${base}/tx/${txHash}`;
}

export function explorerAddressUrl(address: string): string {
  const base =
    TARGET_CHAIN_ID === 96
      ? "https://www.kubscan.com"
      : "https://testnet.kubscan.com";
  return `${base}/address/${address}`;
}

/** FishShop (USDT bait shop) address, from env or shared/addresses.json. null until deployed. */
export function getFishShopAddress(): `0x${string}` | null {
  const fromEnv = (import.meta.env.VITE_FISHSHOP_ADDRESS || "").trim();
  if (ETH_ADDR_RE.test(fromEnv)) return fromEnv as `0x${string}`;
  const net = (addressesJson as unknown as Record<string, Record<string, unknown>>)[TARGET_CHAIN_ID === 96 ? "mainnet" : "testnet"];
  const v = typeof net?.FishShop === "string" ? net.FishShop.trim() : "";
  return ETH_ADDR_RE.test(v) ? (v as `0x${string}`) : null;
}

/** USDT token address (real USDT on mainnet; a MockUSDT on testnet). */
export function getUsdtAddress(): `0x${string}` | null {
  const fromEnv = (import.meta.env.VITE_USDT_ADDRESS || "").trim();
  if (ETH_ADDR_RE.test(fromEnv)) return fromEnv as `0x${string}`;
  const net = (addressesJson as unknown as Record<string, Record<string, unknown>>)[TARGET_CHAIN_ID === 96 ? "mainnet" : "testnet"];
  const v = typeof net?.USDT === "string" ? net.USDT.trim() : "";
  return ETH_ADDR_RE.test(v) ? (v as `0x${string}`) : null;
}
