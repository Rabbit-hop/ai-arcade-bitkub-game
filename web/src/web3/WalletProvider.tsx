// web/src/web3/WalletProvider.tsx
// React provider + wallet picker modal supporting:
// 1) KUB Wallet in-app EIP-6963 provider (info.rdns === "com.kubwallet")
// 2) KUB Wallet mobile app / QR via lazy-loaded WalletConnect v2
// 3) Desktop EIP-6963 extensions (MetaMask, OKX, Rabby, etc.) via wagmi v3
//
// Exposes WalletApi & FishApi matching shared/web3-interface.ts via useWeb3() / useWalletApi() / useFishApi().
import { createOnChainShopApi } from "./shop";
import type { ShopApi } from "../../../shared/web3-interface";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  WagmiProvider,
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  useSwitchChain,
  type Connector,
} from "wagmi";
import { KUB_WALLET_RDNS } from "../../../shared/chain";
import type { FishApi, WalletApi } from "../../../shared/web3-interface";
import {
  getReownProjectId,
  TARGET_CHAIN,
  TARGET_CHAIN_HEX,
  TARGET_CHAIN_ID,
  TARGET_RPC_URL,
} from "./chains";
import { wagmiConfig } from "./config";
import { toFriendlyWeb3Error, WalletActionError } from "./errors";
import {
  createOnChainFishApi,
  invalidateFishCache,
  type ActiveSignerContext,
  type FishTxMeta,
} from "./fish";
import {
  connectWalletConnect,
  disconnectWalletConnect,
  getActiveWcProvider,
  openKubWalletDeepLink,
  type WcSessionState,
} from "./walletConnect";

export interface Web3ContextValue {
  wallet: WalletApi;
  fish: FishApi;
  shop: ShopApi;
  chainId: number | null;
  lastTx: FishTxMeta;
  walletError: string | null;
  clearWalletError: () => void;
  openConnectModal: () => void;
  closeConnectModal: () => void;
}

const Web3Context = createContext<Web3ContextValue | null>(null);

const KNOWN_WALLET_LABELS: Record<string, { label: string; priority: number }> = {
  [KUB_WALLET_RDNS]: { label: "KUB Wallet (in-app)", priority: 0 },
  "com.okex.wallet": { label: "OKX Wallet", priority: 1 },
  "io.rabby": { label: "Rabby Wallet", priority: 2 },
  "io.metamask": { label: "MetaMask", priority: 3 },
  "io.metamask.flask": { label: "MetaMask Flask", priority: 4 },
};

const SPOOF_KEYWORDS = /metamask|okx|rabby|kub|walletconnect|privy/i;

function formatConnectorLabel(c: Connector): { label: string; priority: number } {
  const known = KNOWN_WALLET_LABELS[c.id];
  if (known) return known;
  if (c.id === "injected") {
    return { label: "Browser Wallet", priority: 90 };
  }
  // Avoid rendering untrusted wallet names blindly (see tougue-wallet-kit gotchas)
  const cleanId = c.id.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 32);
  if (!c.name || SPOOF_KEYWORDS.test(c.name)) {
    return { label: `Detected · ${cleanId || "wallet"}`, priority: 50 };
  }
  return { label: c.name.slice(0, 28), priority: 40 };
}

function isSafeDataIcon(icon?: string): boolean {
  return typeof icon === "string" && icon.startsWith("data:image/") && icon.length <= 140_000;
}

function isMobileViewport(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

type Eip1193Requester = { request(args: { method: string; params?: unknown[] }): Promise<unknown> };

/** Make the wallet use the KUB chain: switch if it knows it, add it (4902) if it does not. No-op when already there. */
async function ensureKubChain(provider: Eip1193Requester): Promise<void> {
  const current = Number(await provider.request({ method: "eth_chainId" }));
  if (current === TARGET_CHAIN_ID) return;
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: TARGET_CHAIN_HEX }] });
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code !== 4902 && code !== -32603) throw err;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: TARGET_CHAIN_HEX,
          chainName: TARGET_CHAIN.name,
          nativeCurrency: TARGET_CHAIN.nativeCurrency,
          rpcUrls: [TARGET_RPC_URL],
          blockExplorerUrls: [TARGET_CHAIN.blockExplorers?.default.url || "https://www.kubscan.com"],
        },
      ],
    });
  }
}

function WalletInner({ children }: { children: ReactNode }) {
  // In wagmi v3, useConnection().chainId is the wallet's REAL chainId
  const connection = useConnection();
  const connectors = useConnectors();
  const { connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();

  const [wcSession, setWcSession] = useState<WcSessionState | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wcUri, setWcUri] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<FishTxMeta>({});

  const connectResolveRef = useRef<(() => void) | null>(null);

  const address = useMemo(() => {
    if (wcSession?.address) return wcSession.address.toLowerCase();
    if (connection.status === "connected" && connection.address) {
      return connection.address.toLowerCase();
    }
    return null;
  }, [wcSession?.address, connection.status, connection.address]);

  const activeChainId = useMemo<number | null>(() => {
    if (wcSession) return wcSession.chainId;
    if (connection.status === "connected" && typeof connection.chainId === "number") {
      return connection.chainId;
    }
    return null;
  }, [wcSession, connection.status, connection.chainId]);

  const chainOk = address !== null && activeChainId === TARGET_CHAIN_ID;

  const closeConnectModal = useCallback(() => {
    setModalOpen(false);
    setWcUri(null);
    setModalError(null);
    setBusy(false);
    const resolve = connectResolveRef.current;
    connectResolveRef.current = null;
    resolve?.();
  }, []);

  const openConnectModal = useCallback(() => {
    setModalError(null);
    setWcUri(null);
    setModalOpen(true);
  }, []);

  const connect = useCallback(async () => {
    if (address) return;
    setModalError(null);
    setWcUri(null);
    setModalOpen(true);
    await new Promise<void>((resolve) => {
      connectResolveRef.current = resolve;
    });
  }, [address]);

  const disconnect = useCallback(async () => {
    setWalletError(null);
    invalidateFishCache();
    if (wcSession || getActiveWcProvider()) {
      await disconnectWalletConnect();
      setWcSession(null);
    }
    if (connection.status === "connected") {
      try {
        await disconnectAsync();
      } catch {
        // ignore disconnect errors
      }
    }
  }, [wcSession, connection.status, disconnectAsync]);

  const switchChain = useCallback(async () => {
    setWalletError(null);
    try {
      if (wcSession) {
        try {
          await wcSession.provider.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: TARGET_CHAIN_HEX }],
          });
          setWcSession((prev) => (prev ? { ...prev, chainId: TARGET_CHAIN_ID } : null));
          return;
        } catch (err) {
          const code = (err as { code?: number })?.code;
          if (code === 4902) {
            await wcSession.provider.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: TARGET_CHAIN_HEX,
                  chainName: TARGET_CHAIN.name,
                  nativeCurrency: TARGET_CHAIN.nativeCurrency,
                  rpcUrls: [TARGET_RPC_URL],
                  blockExplorerUrls: [TARGET_CHAIN.blockExplorers?.default.url || "https://www.kubscan.com"],
                },
              ],
            });
            setWcSession((prev) => (prev ? { ...prev, chainId: TARGET_CHAIN_ID } : null));
            return;
          }
          throw err;
        }
      }

      if (connection.status === "connected") {
        try {
          await switchChainAsync({ chainId: TARGET_CHAIN_ID });
        } catch (err) {
          // Fallback to manual wallet_addEthereumChain when extension doesn't know KUB Chain yet
          const provider = (await connection.connector?.getProvider()) as
            | { request(args: { method: string; params?: unknown[] }): Promise<unknown> }
            | undefined;
          if (provider) {
            try {
              await provider.request({
                method: "wallet_addEthereumChain",
                params: [
                  {
                    chainId: TARGET_CHAIN_HEX,
                    chainName: TARGET_CHAIN.name,
                    nativeCurrency: TARGET_CHAIN.nativeCurrency,
                    rpcUrls: [TARGET_RPC_URL],
                    blockExplorerUrls: [
                      TARGET_CHAIN.blockExplorers?.default.url || "https://www.kubscan.com",
                    ],
                  },
                ],
              });
              return;
            } catch {
              // surface original friendly error below
            }
          }
          throw err;
        }
      }
    } catch (err) {
      const friendly = toFriendlyWeb3Error(err);
      setWalletError(friendly.message);
      throw friendly;
    }
  }, [wcSession, connection.status, connection.connector, switchChainAsync]);

  const handleSelectConnector = useCallback(
    async (connector: Connector) => {
      setBusy(true);
      setModalError(null);
      try {
        if (wcSession || getActiveWcProvider()) {
          await disconnectWalletConnect();
          setWcSession(null);
        }
        await connectAsync({ connector, chainId: TARGET_CHAIN_ID });
        // connecting must land on KUB: if the wallet is on another chain (e.g. MetaMask on Ethereum), switch / add KUB now
        try {
          const provider = (await connector.getProvider()) as Eip1193Requester | undefined;
          if (provider) await ensureKubChain(provider);
        } catch {
          // user declined the switch: the Wallet screen still offers "Switch to KUB"
        }
        closeConnectModal();
      } catch (err) {
        const friendly = toFriendlyWeb3Error(err);
        setModalError(friendly.message);
      } finally {
        setBusy(false);
      }
    },
    [wcSession, connectAsync, closeConnectModal]
  );

  const handleSelectWalletConnect = useCallback(
    async (fresh = false) => {
      setBusy(true);
      setModalError(null);
      setWcUri(null);
      try {
        if (connection.status === "connected") {
          await disconnectAsync().catch(() => {});
        }
        const session = await connectWalletConnect({
          fresh,
          onUri: (uri) => {
            setWcUri(uri);
            setBusy(false);
          },
          onAccountsChanged: (accounts) => {
            if (accounts.length === 0) {
              setWcSession(null);
            } else {
              setWcSession((prev) => (prev ? { ...prev, address: accounts[0] } : null));
            }
          },
          onChainChanged: (cid) => {
            setWcSession((prev) => (prev ? { ...prev, chainId: cid } : null));
          },
          onDisconnect: () => {
            setWcSession(null);
          },
        });
        setWcSession(session);
        try {
          await ensureKubChain(session.provider as Eip1193Requester);
          setWcSession((prev) => (prev ? { ...prev, chainId: TARGET_CHAIN_ID } : null));
        } catch {
          // user declined: the Wallet screen still offers "Switch to KUB"
        }
        closeConnectModal();
      } catch (err) {
        const friendly = toFriendlyWeb3Error(err);
        setModalError(friendly.message);
      } finally {
        setBusy(false);
      }
    },
    [connection.status, disconnectAsync, closeConnectModal]
  );

  const getActiveSigner = useCallback(async (): Promise<ActiveSignerContext> => {
    if (wcSession) {
      return {
        address: wcSession.address as `0x${string}`,
        provider: wcSession.provider,
      };
    }
    if (connection.status === "connected" && connection.address && connection.connector) {
      const provider = (await connection.connector.getProvider()) as ActiveSignerContext["provider"];
      if (!provider) {
        throw new WalletActionError("Wallet provider not found. Reconnect.");
      }
      return {
        address: connection.address.toLowerCase() as `0x${string}`,
        provider,
      };
    }
    throw new WalletActionError("Connect a wallet first.");
  }, [wcSession, connection.status, connection.address, connection.connector]);

  const fish = useMemo<FishApi>(
    () =>
      createOnChainFishApi({
        getSigner: getActiveSigner,
        onTxUpdate: (meta) => setLastTx((prev) => ({ ...prev, ...meta })),
      }),
    [getActiveSigner]
  );

  const shop = useMemo<ShopApi>(() => createOnChainShopApi({ getSigner: getActiveSigner }), [getActiveSigner]);

  const wallet = useMemo<WalletApi>(
    () => ({
      address,
      chainOk,
      connect,
      disconnect,
      switchChain,
    }),
    [address, chainOk, connect, disconnect, switchChain]
  );

  const sortedConnectors = useMemo(() => {
    const hasSpecificEip6963 = connectors.some((c) => c.id !== "injected");
    return connectors
      .filter((c) => (hasSpecificEip6963 ? c.id !== "injected" : true))
      .map((c) => ({ connector: c, meta: formatConnectorLabel(c) }))
      .sort((a, b) => a.meta.priority - b.meta.priority);
  }, [connectors]);

  const hasReownId = Boolean(getReownProjectId());
  const mobile = isMobileViewport();

  const ctxValue = useMemo<Web3ContextValue>(
    () => ({
      wallet,
      fish,
      shop,
      chainId: activeChainId,
      lastTx,
      walletError,
      clearWalletError: () => setWalletError(null),
      openConnectModal,
      closeConnectModal,
    }),
    [wallet, fish, shop, activeChainId, lastTx, walletError, openConnectModal, closeConnectModal]
  );

  return (
    <Web3Context.Provider value={ctxValue}>
      {children}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Connect wallet"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeConnectModal();
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(5, 16, 30, 0.78)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 12,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 420,
              maxHeight: "92dvh",
              overflowY: "auto",
              background: "#0f2238",
              color: "#eef6ff",
              border: "1px solid rgba(125, 211, 252, 0.35)",
              borderRadius: 16,
              padding: 18,
              boxShadow: "0 16px 40px rgba(0,0,0,0.45)",
              fontFamily: "system-ui, -apple-system, sans-serif",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>Connect wallet</div>
                <div style={{ fontSize: 12, color: "#93c5fd" }}>
                  Network: {TARGET_CHAIN.name} (Chain {TARGET_CHAIN_ID})
                </div>
              </div>
              <button
                type="button"
                onClick={closeConnectModal}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  padding: "6px 12px",
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                Close
              </button>
            </div>

            {modalError && (
              <div
                style={{
                  background: "rgba(251, 191, 36, 0.16)",
                  border: "1px solid rgba(251, 191, 36, 0.45)",
                  color: "#fde68a",
                  borderRadius: 10,
                  padding: "8px 12px",
                  fontSize: 13,
                  marginBottom: 12,
                }}
              >
                {modalError}
              </div>
            )}

            {wcUri ? (
              <div style={{ textAlign: "center", padding: "8px 0" }}>
                <div style={{ fontSize: 14, marginBottom: 10, color: "#bae6fd" }}>
                  Scan with the <b>KUB Wallet</b> app
                </div>
                <div
                  style={{
                    display: "inline-block",
                    background: "#ffffff",
                    padding: 12,
                    borderRadius: 12,
                    marginBottom: 12,
                  }}
                >
                  <QRCodeSVG value={wcUri} size={184} includeMargin={false} />
                </div>
                <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                  {mobile && (
                    <button
                      type="button"
                      onClick={() => openKubWalletDeepLink(wcUri)}
                      style={{
                        background: "#00d084",
                        color: "#042318",
                        border: "none",
                        borderRadius: 10,
                        padding: "10px 16px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Open KUB Wallet
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSelectWalletConnect(true)}
                    style={{
                      background: "rgba(255,255,255,0.12)",
                      color: "#fff",
                      border: "none",
                      borderRadius: 10,
                      padding: "10px 14px",
                      cursor: "pointer",
                    }}
                  >
                    New QR code
                  </button>
                  <button
                    type="button"
                    onClick={() => setWcUri(null)}
                    style={{
                      background: "transparent",
                      color: "#93c5fd",
                      border: "1px solid rgba(147,197,253,0.35)",
                      borderRadius: 10,
                      padding: "10px 14px",
                      cursor: "pointer",
                    }}
                  >
                    Choose another wallet
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {hasReownId && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectWalletConnect(false)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      width: "100%",
                      padding: "12px 14px",
                      borderRadius: 12,
                      border: "1px solid rgba(0, 208, 132, 0.55)",
                      background: "rgba(0, 208, 132, 0.14)",
                      color: "#e6fff5",
                      fontWeight: 700,
                      fontSize: 15,
                      cursor: busy ? "wait" : "pointer",
                    }}
                  >
                    <span>KUB Wallet (mobile / QR)</span>
                    <span style={{ fontSize: 12, color: "#6ee7b7" }}>
                      {TARGET_CHAIN_ID === 96 ? "Recommended" : "Mainnet only"}
                    </span>
                  </button>
                )}

                {!hasReownId && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: 12,
                      border: "1px dashed rgba(0, 208, 132, 0.45)",
                      color: "#a7f3d0",
                      fontSize: 12,
                      lineHeight: 1.45,
                    }}
                  >
                    <b>KUB Wallet (mobile / QR)</b> is off: set <code>VITE_REOWN_PROJECT_ID</code> in <code>web/.env</code> (free id from
                    cloud.reown.com) and restart. Until then only wallets installed in this browser are listed.
                  </div>
                )}

                {sortedConnectors.map(({ connector, meta }) => (
                  <button
                    key={connector.uid}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectConnector(connector)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      width: "100%",
                      padding: "12px 14px",
                      borderRadius: 12,
                      border: "1px solid rgba(148, 163, 184, 0.3)",
                      background: "rgba(255, 255, 255, 0.06)",
                      color: "#f1f5f9",
                      fontWeight: 600,
                      fontSize: 15,
                      cursor: busy ? "wait" : "pointer",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {isSafeDataIcon(connector.icon) && (
                        <img
                          src={connector.icon}
                          alt=""
                          width={22}
                          height={22}
                          style={{ borderRadius: 6 }}
                        />
                      )}
                      {meta.label}
                    </span>
                    <span style={{ fontSize: 12, color: "#94a3b8" }}>
                      {connector.id === KUB_WALLET_RDNS ? "EIP-6963" : "Browser"}
                    </span>
                  </button>
                ))}

                {sortedConnectors.length === 0 && !hasReownId && (
                  <div style={{ fontSize: 13, color: "#cbd5e1", padding: 8 }}>
                    No wallet found. Install MetaMask or OKX Wallet.
                  </div>
                )}

                <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>
                  No message signing. Transactions only when claiming or sending fish.
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Web3Context.Provider>
  );
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <WagmiProvider config={wagmiConfig} reconnectOnMount>
      <QueryClientProvider client={queryClient}>
        <WalletInner>{children}</WalletInner>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export function useWeb3(): Web3ContextValue {
  const ctx = useContext(Web3Context);
  if (!ctx) {
    throw new Error("useWeb3 must be used inside <WalletProvider>");
  }
  return ctx;
}

export function useWalletApi(): WalletApi {
  return useWeb3().wallet;
}

export function useFishApi(): FishApi {
  return useWeb3().fish;
}
