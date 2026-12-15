// web/src/pages/Inventory.tsx
// Fish NFT Inventory & Transfer page (Person C).
// Can be mounted directly inside <WalletProvider> with zero props, or passed custom
// wallet/fishApi (e.g. mockWalletApi/mockFishApi) and an optional onBack handler.
import { useCallback, useEffect, useMemo, useState } from "react";
import { POLLING_INTERVAL_MS } from "../../../shared/chain";
import {
  TIER_NAMES,
  type FishApi,
  type FishItem,
  type WalletApi,
} from "../../../shared/web3-interface";
import {
  explorerAddressUrl,
  getLastFishTxMeta,
  invalidateFishCache,
  TARGET_CHAIN,
  toFriendlyWeb3Error,
  useWeb3,
} from "../web3";

export interface InventoryProps {
  wallet?: WalletApi;
  fishApi?: FishApi;
  onBack?: () => void;
}

const TIER_META = [
  { label: TIER_NAMES[0], thai: "ธรรมดา", color: "#9fb4c7", accent: "#d9e6f2", bg: "rgba(159,180,199,0.14)" },
  { label: TIER_NAMES[1], thai: "ไม่ธรรมดา", color: "#3fa7a0", accent: "#a7ece6", bg: "rgba(63,167,160,0.16)" },
  { label: TIER_NAMES[2], thai: "หายาก", color: "#3f6fd1", accent: "#b4caff", bg: "rgba(63,111,209,0.18)" },
  { label: TIER_NAMES[3], thai: "เอพิค", color: "#8a4fd6", accent: "#e0c4ff", bg: "rgba(138,79,214,0.20)" },
  { label: TIER_NAMES[4], thai: "ตำนาน", color: "#ff4fa3", accent: "#00f0ff", bg: "rgba(255,79,163,0.22)" },
] as const;

function formatWeight(grams: number): string {
  if (grams >= 1000) {
    return `${(grams / 1000).toFixed(grams >= 10000 ? 1 : 2)} กก.`;
  }
  return `${grams} กรัม`;
}

function shortAddr(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function FishGraphic({ tier }: { tier: 0 | 1 | 2 | 3 | 4 }) {
  const m = TIER_META[tier];
  return (
    <svg
      viewBox="0 0 120 64"
      width="88"
      height="48"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <polygon points="8,32 28,16 28,48" fill={m.accent} opacity="0.85" />
      <ellipse cx="64" cy="32" rx="40" ry="20" fill={m.color} />
      <path d="M52,14 Q64,4 74,14" fill={m.accent} opacity="0.9" />
      <path d="M54,48 Q64,58 72,49" fill={m.accent} opacity="0.7" />
      <circle cx="88" cy="27" r="4" fill="#071525" />
      <circle cx="89.5" cy="25.5" r="1.4" fill="#ffffff" />
      {tier >= 3 && (
        <path
          d="M102,32 L116,29 L104,35 Z"
          fill={m.accent}
        />
      )}
    </svg>
  );
}

function InventoryInner({
  wallet,
  fishApi,
  onBack,
}: {
  wallet: WalletApi;
  fishApi: FishApi;
  onBack?: () => void;
}) {
  const [items, setItems] = useState<FishItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<number>(0);
  const [cooldownSec, setCooldownSec] = useState<number>(0);

  const [selectedFish, setSelectedFish] = useState<FishItem | null>(null);
  const [toAddress, setToAddress] = useState("");
  const [transferring, setTransferring] = useState(false);
  const [transferTxUrl, setTransferTxUrl] = useState<string | null>(null);

  const fetchList = useCallback(
    async (forceBypassCache = false) => {
      if (!wallet.address) {
        setItems([]);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        if (forceBypassCache) {
          invalidateFishCache(wallet.address);
        }
        const list = await fishApi.loadFish(wallet.address);
        setItems(list);
        setLastFetchedAt(Date.now());
      } catch (err) {
        setError(toFriendlyWeb3Error(err).message);
      } finally {
        setLoading(false);
      }
    },
    [wallet.address, fishApi]
  );

  useEffect(() => {
    void fetchList(false);
  }, [fetchList]);

  useEffect(() => {
    if (!lastFetchedAt) return;
    const tick = () => {
      const remainMs = POLLING_INTERVAL_MS - (Date.now() - lastFetchedAt);
      setCooldownSec(remainMs > 0 ? Math.ceil(remainMs / 1000) : 0);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lastFetchedAt]);

  const tierCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const f of items) counts[f.tier] += 1;
    return counts;
  }, [items]);

  const handleTransfer = async () => {
    if (!selectedFish || !wallet.address) return;
    const dest = toAddress.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(dest)) {
      setError("กรุณากรอกที่อยู่กระเป๋าเพื่อนให้ถูกต้อง (ขึ้นต้นด้วย 0x ยาว 42 ตัวอักษร)");
      return;
    }

    setTransferring(true);
    setError(null);
    setNotice(null);
    setTransferTxUrl(null);
    try {
      await fishApi.transferFish(dest, selectedFish.tokenId);
      const freshHash = getLastFishTxMeta().transferTxHash;
      const txUrl = freshHash ? fishApi.explorerTxUrl(freshHash) : null;
      setTransferTxUrl(txUrl);
      setNotice(`โอนปลา #${selectedFish.tokenId} (${TIER_NAMES[selectedFish.tier]}) ให้ ${shortAddr(dest)} สำเร็จแล้ว!`);
      setSelectedFish(null);
      setToAddress("");
      await fetchList(true);
    } catch (err) {
      setError(toFriendlyWeb3Error(err).message);
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "linear-gradient(180deg, #07182b 0%, #0d2a45 100%)",
        color: "#eef6ff",
        padding: "14px 16px 28px",
        fontFamily: "system-ui, -apple-system, sans-serif",
        boxSizing: "border-box",
      }}
    >
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                style={{
                  background: "rgba(255,255,255,0.12)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  padding: "8px 14px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                ← กลับ
              </button>
            )}
            <div>
              <h1 style={{ margin: 0, fontSize: 22 }}>คลังปลา NFT</h1>
              <div style={{ fontSize: 12, color: "#93c5fd" }}>
                {TARGET_CHAIN.name} · ERC-721
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {wallet.address ? (
              <>
                <a
                  href={explorerAddressUrl(wallet.address)}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    background: "rgba(255,255,255,0.08)",
                    color: "#bae6fd",
                    textDecoration: "none",
                    padding: "7px 12px",
                    borderRadius: 10,
                    fontSize: 13,
                    fontFamily: "monospace",
                  }}
                >
                  {shortAddr(wallet.address)}
                </a>
                {!wallet.chainOk && (
                  <button
                    type="button"
                    onClick={() => void wallet.switchChain()}
                    style={{
                      background: "#f59e0b",
                      color: "#1c1917",
                      border: "none",
                      borderRadius: 10,
                      padding: "8px 12px",
                      fontWeight: 700,
                      cursor: "pointer",
                      fontSize: 13,
                    }}
                  >
                    สลับเป็น {TARGET_CHAIN.name}
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading || cooldownSec > 0}
                  onClick={() => void fetchList(true)}
                  style={{
                    background: "rgba(56, 189, 248, 0.2)",
                    color: "#e0f2fe",
                    border: "1px solid rgba(56, 189, 248, 0.45)",
                    borderRadius: 10,
                    padding: "8px 12px",
                    cursor: loading || cooldownSec > 0 ? "not-allowed" : "pointer",
                    opacity: loading || cooldownSec > 0 ? 0.6 : 1,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {loading
                    ? "กำลังโหลด..."
                    : cooldownSec > 0
                      ? `รีเฟรช (${cooldownSec}วิ)`
                      : "รีเฟรช"}
                </button>
                <button
                  type="button"
                  onClick={() => void wallet.disconnect()}
                  style={{
                    background: "rgba(255,255,255,0.08)",
                    color: "#cbd5e1",
                    border: "none",
                    borderRadius: 10,
                    padding: "8px 12px",
                    cursor: "pointer",
                    fontSize: 13,
                  }}
                >
                  ตัดการเชื่อมต่อ
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void wallet.connect()}
                style={{
                  background: "#00d084",
                  color: "#052e16",
                  border: "none",
                  borderRadius: 10,
                  padding: "10px 18px",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: 15,
                }}
              >
                เชื่อมต่อกระเป๋า
              </button>
            )}
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div
            style={{
              background: "rgba(251, 191, 36, 0.16)",
              border: "1px solid rgba(251, 191, 36, 0.45)",
              color: "#fde68a",
              borderRadius: 12,
              padding: "10px 14px",
              marginBottom: 12,
              fontSize: 14,
            }}
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            style={{
              background: "rgba(16, 185, 129, 0.18)",
              border: "1px solid rgba(16, 185, 129, 0.5)",
              color: "#a7f3d0",
              borderRadius: 12,
              padding: "10px 14px",
              marginBottom: 12,
              fontSize: 14,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <span>{notice}</span>
            {transferTxUrl && (
              <a
                href={transferTxUrl}
                target="_blank"
                rel="noreferrer"
                style={{ color: "#6ee7b7", fontWeight: 700 }}
              >
                ดูบน KubScan ↗
              </a>
            )}
          </div>
        )}

        {/* Body */}
        {!wallet.address ? (
          <div
            style={{
              textAlign: "center",
              padding: "40px 20px",
              background: "rgba(255,255,255,0.05)",
              borderRadius: 16,
              border: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
              เชื่อมต่อกระเป๋าเพื่อดูคลังปลาของคุณ
            </div>
            <div style={{ fontSize: 14, color: "#94a3b8", marginBottom: 16 }}>
              ปลาที่คุณตกได้และรับขึ้นเชนแล้วจะแสดงที่นี่ และสามารถโอนให้เพื่อนได้ทันที
            </div>
            <button
              type="button"
              onClick={() => void wallet.connect()}
              style={{
                background: "#00d084",
                color: "#052e16",
                border: "none",
                borderRadius: 12,
                padding: "12px 24px",
                fontWeight: 700,
                cursor: "pointer",
                fontSize: 15,
              }}
            >
              เชื่อมต่อกระเป๋า
            </button>
          </div>
        ) : (
          <>
            {/* Tier summary strip */}
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  background: "rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  padding: "6px 12px",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                ทั้งหมด: {items.length} ตัว
              </div>
              {TIER_META.map((m, idx) => (
                <div
                  key={m.label}
                  style={{
                    background: m.bg,
                    border: `1px solid ${m.color}66`,
                    borderRadius: 10,
                    padding: "6px 10px",
                    fontSize: 12,
                    color: m.accent,
                  }}
                >
                  {m.label}: <b>{tierCounts[idx]}</b>
                </div>
              ))}
            </div>

            {items.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "36px 20px",
                  background: "rgba(255,255,255,0.04)",
                  borderRadius: 16,
                  color: "#cbd5e1",
                }}
              >
                {loading
                  ? "กำลังอ่านข้อมูลปลาจาก KUB Chain..."
                  : "ยังไม่มีปลาในกระเป๋า ลองตกปลาและกดรับปลาหลังจบรอบดูสิ!"}
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))",
                  gap: 12,
                }}
              >
                {items.map((fish) => {
                  const meta = TIER_META[fish.tier];
                  return (
                    <div
                      key={fish.tokenId}
                      style={{
                        background: meta.bg,
                        border: `1px solid ${meta.color}88`,
                        borderRadius: 14,
                        padding: 12,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                        <span style={{ fontWeight: 700, color: meta.accent }}>{meta.thai}</span>
                        <span style={{ color: "#cbd5e1", fontFamily: "monospace" }}>
                          #{fish.tokenId}
                        </span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "center", padding: "4px 0" }}>
                        <FishGraphic tier={fish.tier} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{meta.label}</div>
                        <div style={{ fontSize: 13, color: "#cbd5e1" }}>
                          น้ำหนัก {formatWeight(fish.weightGrams)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!wallet.chainOk}
                        onClick={() => {
                          setSelectedFish(fish);
                          setToAddress("");
                          setError(null);
                        }}
                        style={{
                          marginTop: "auto",
                          background: "rgba(255,255,255,0.14)",
                          color: "#ffffff",
                          border: "1px solid rgba(255,255,255,0.22)",
                          borderRadius: 10,
                          padding: "8px 10px",
                          fontWeight: 600,
                          fontSize: 13,
                          cursor: wallet.chainOk ? "pointer" : "not-allowed",
                          opacity: wallet.chainOk ? 1 : 0.5,
                        }}
                      >
                        โอนให้เพื่อน
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Transfer modal */}
      {selectedFish && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="โอนปลาให้เพื่อน"
          onClick={(e) => {
            if (e.target === e.currentTarget && !transferring) setSelectedFish(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9998,
            background: "rgba(5, 16, 30, 0.78)",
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
              background: "#0f2238",
              border: "1px solid rgba(125, 211, 252, 0.4)",
              borderRadius: 16,
              padding: 18,
              color: "#eef6ff",
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
              โอนปลา #{selectedFish.tokenId} ({TIER_NAMES[selectedFish.tier]})
            </div>
            <div style={{ fontSize: 13, color: "#93c5fd", marginBottom: 12 }}>
              น้ำหนัก {formatWeight(selectedFish.weightGrams)} · ส่งธุรกรรม ERC-721 transferFrom บนเชน
            </div>
            <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
              ที่อยู่กระเป๋าเพื่อน (0x...)
            </label>
            <input
              type="text"
              placeholder="0x..."
              value={toAddress}
              disabled={transferring}
              onChange={(e) => setToAddress(e.target.value)}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid rgba(148,163,184,0.4)",
                background: "#071525",
                color: "#fff",
                fontFamily: "monospace",
                fontSize: 14,
                marginBottom: 14,
              }}
            />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button
                type="button"
                disabled={transferring}
                onClick={() => setSelectedFish(null)}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  padding: "10px 14px",
                  cursor: "pointer",
                }}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={transferring || !toAddress.trim()}
                onClick={() => void handleTransfer()}
                style={{
                  background: "#00d084",
                  color: "#052e16",
                  border: "none",
                  borderRadius: 10,
                  padding: "10px 18px",
                  fontWeight: 700,
                  cursor: transferring ? "wait" : "pointer",
                  opacity: transferring || !toAddress.trim() ? 0.6 : 1,
                }}
              >
                {transferring ? "กำลังยืนยันในกระเป๋า..." : "ยืนยันโอนปลา"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ConnectedInventory({ onBack }: { onBack?: () => void }) {
  const { wallet, fish } = useWeb3();
  return <InventoryInner wallet={wallet} fishApi={fish} onBack={onBack} />;
}

export default function Inventory({ wallet, fishApi, onBack }: InventoryProps) {
  if (wallet && fishApi) {
    return <InventoryInner wallet={wallet} fishApi={fishApi} onBack={onBack} />;
  }
  return <ConnectedInventory onBack={onBack} />;
}
