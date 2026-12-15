// web/src/web3/walletConnect.ts
// Lazy-loaded WalletConnect v2 provider for KUB Wallet mobile app & QR pairing.
// Follows Builder Hub kits (tougue-wallet-kit.md & kub-wallet-connect.md):
// - Dynamic import on click only (not loaded on initial page render)
// - optionalChains: [96] (KUB Wallet mobile approves eip155:96) + rpcMap + customStoragePrefix
// - showQrModal: false so we draw our own QR + mobile deep links cleanly
// - Clears stale wc@2* keys on disconnect to prevent "QR Code Already Used"
import { KUB_MAINNET, KUB_TESTNET } from "../../../shared/chain";
import { getReownProjectId, TARGET_CHAIN_ID } from "./chains";

export interface EIP1193Like {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
  disconnect?(): Promise<void>;
  session?: { expiry?: number; namespaces?: Record<string, { accounts?: string[] }> };
}

export interface WcSessionState {
  address: string;
  chainId: number;
  provider: EIP1193Like;
}

const CUSTOM_PREFIX = "kubwallet";
let activeProvider: EIP1193Like | null = null;

export function getActiveWcProvider(): EIP1193Like | null {
  return activeProvider;
}

export function clearStaleWalletConnectStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith("wc@2") || k.startsWith(`${CUSTOM_PREFIX}:wc@2`) || k.includes("walletconnect"))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors in private mode
  }
}

export function isValidWcUri(uri: string): boolean {
  return typeof uri === "string" && /^wc:[^@\s]+@2\?/.test(uri);
}

/** Opens KUB Wallet mobile app via native scheme, falling back to universal link after 1.5s. */
export function openKubWalletDeepLink(wcUri: string): void {
  if (!isValidWcUri(wcUri) || typeof window === "undefined") return;
  const encoded = encodeURIComponent(wcUri);
  const nativeUrl = `kubwallet://wc?uri=${encoded}`;
  const universalUrl = `https://applink.kubwallet.com/wc?uri=${encoded}`;

  window.location.href = nativeUrl;
  window.setTimeout(() => {
    if (document.visibilityState === "visible") {
      window.location.href = universalUrl;
    }
  }, 1500);
}

export async function disconnectWalletConnect(): Promise<void> {
  const prev = activeProvider;
  activeProvider = null;
  try {
    await prev?.disconnect?.();
  } catch {
    // ignore disconnect errors
  }
  clearStaleWalletConnectStorage();
}

export async function connectWalletConnect(opts: {
  onUri: (uri: string) => void;
  onAccountsChanged?: (accounts: string[]) => void;
  onChainChanged?: (chainId: number) => void;
  onDisconnect?: () => void;
  fresh?: boolean;
}): Promise<WcSessionState> {
  const projectId = getReownProjectId();
  if (!projectId) {
    throw new Error("ยังไม่ได้ตั้งค่า VITE_REOWN_PROJECT_ID สำหรับ WalletConnect");
  }

  if (opts.fresh) {
    await disconnectWalletConnect();
  }

  const { EthereumProvider } = await import("@walletconnect/ethereum-provider");

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://kub-cast.vercel.app";

  // KUB Wallet mobile approves eip155:96; include TARGET_CHAIN_ID when on testnet for generic WC wallets.
  const optionalChains: [number, ...number[]] =
    TARGET_CHAIN_ID === 96 ? [96] : [96, 25925];

  const provider = await EthereumProvider.init({
    projectId,
    optionalChains,
    optionalMethods: [
      "eth_sendTransaction",
      "wallet_switchEthereumChain",
      "wallet_addEthereumChain",
    ],
    optionalEvents: ["chainChanged", "accountsChanged"],
    rpcMap: {
      96: KUB_MAINNET.rpc,
      25925: KUB_TESTNET.rpc,
    },
    customStoragePrefix: CUSTOM_PREFIX,
    metadata: {
      name: "KUB Cast",
      description: "Fishing & puzzle web game on KUB Chain",
      url: origin,
      icons: [`${origin}/favicon.svg`],
    },
    showQrModal: false,
    disableProviderPing: true,
    telemetryEnabled: false,
  });

  const handleDisplayUri = (uri: string) => {
    if (isValidWcUri(uri)) {
      opts.onUri(uri);
    }
  };
  provider.on("display_uri", handleDisplayUri);

  try {
    const existing = provider.session;
    const isExpired = !existing || (existing.expiry ?? 0) * 1000 <= Date.now();
    if (isExpired) {
      await provider.connect();
    }
  } catch (err) {
    provider.removeListener("display_uri", handleDisplayUri);
    throw err;
  }

  provider.removeListener("display_uri", handleDisplayUri);

  const accounts = (await provider.request({
    method: "eth_accounts",
  })) as string[];
  const address = accounts?.[0]?.toLowerCase();
  if (!address) {
    throw new Error("ไม่ได้รับที่อยู่กระเป๋าจาก WalletConnect");
  }

  const rawChain = (await provider.request({
    method: "eth_chainId",
  })) as string | number;
  const chainId =
    typeof rawChain === "string" && rawChain.startsWith("0x")
      ? parseInt(rawChain, 16)
      : Number(rawChain);

  const wrapped = provider as unknown as EIP1193Like;
  activeProvider = wrapped;

  provider.on("accountsChanged", (accs: string[]) => {
    opts.onAccountsChanged?.(accs.map((a) => a.toLowerCase()));
  });
  provider.on("chainChanged", (cid: string | number) => {
    const parsed =
      typeof cid === "string" && cid.startsWith("0x")
        ? parseInt(cid, 16)
        : Number(cid);
    opts.onChainChanged?.(parsed);
  });
  provider.on("disconnect", () => {
    if (activeProvider === wrapped) activeProvider = null;
    opts.onDisconnect?.();
  });

  return { address, chainId, provider: wrapped };
}
