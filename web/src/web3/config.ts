// web/src/web3/config.ts
// wagmi v3 + viem v2 config tuned for KUB Chain:
// - pollingInterval: 12_000 ms (public RPC bans faster polling with HTTP 403 error code 1006)
// - http(url, { batch: true }) + mainnet fallback RPC
// - EIP-6963 multiInjectedProviderDiscovery enabled (KUB Wallet rdns = "com.kubwallet")
// - try/catch localStorage wrapper for private browsing compatibility
import { createPublicClient, fallback, http, type PublicClient } from "viem";
import { createConfig, createStorage, injected } from "wagmi";
import { KUB_MAINNET, KUB_TESTNET, POLLING_INTERVAL_MS } from "../../../shared/chain";
import { kubMainnet, kubTestnet, TARGET_CHAIN, TARGET_CHAIN_ID } from "./chains";

function createSafeStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const testKey = "__kub_cast_storage_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return window.localStorage;
  } catch {
    return undefined;
  }
}

const mainnetTransport = fallback([
  http(KUB_MAINNET.rpc, { batch: true, retryCount: 2, retryDelay: 2500 }),
  http(KUB_MAINNET.rpcFallback, { batch: true, retryCount: 2, retryDelay: 2500 }),
]);

const testnetTransport = http(KUB_TESTNET.rpc, {
  batch: true,
  retryCount: 2,
  retryDelay: 2500,
});

export const wagmiConfig = createConfig({
  chains: TARGET_CHAIN_ID === 96 ? [kubMainnet, kubTestnet] : [kubTestnet, kubMainnet],
  connectors: [injected({ shimDisconnect: true })],
  transports: {
    [kubMainnet.id]: mainnetTransport,
    [kubTestnet.id]: testnetTransport,
  },
  pollingInterval: POLLING_INTERVAL_MS,
  storage: createStorage({
    storage: createSafeStorage(),
    key: "kub-cast.wagmi",
  }),
  multiInjectedProviderDiscovery: true,
});

let cachedPublicClient: PublicClient | null = null;

export function getKubPublicClient(): PublicClient {
  if (!cachedPublicClient) {
    cachedPublicClient = createPublicClient({
      chain: TARGET_CHAIN,
      transport: TARGET_CHAIN_ID === 96 ? mainnetTransport : testnetTransport,
      pollingInterval: POLLING_INTERVAL_MS,
      batch: { multicall: TARGET_CHAIN_ID === 96 },
    });
  }
  return cachedPublicClient;
}
