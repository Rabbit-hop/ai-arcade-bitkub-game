// web/src/web3/fish.ts
// On-chain FishApi implementation for FishCatch.sol on KUB Mainnet (96) & Testnet (25925).
// Rules enforced:
// - Every write tx is legacy (type: "legacy") with LIVE gasPrice from chain (never hard-coded).
// - Verifies wallet real chainId right before sending.
// - Never polls faster than safe intervals; backs off on HTTP 403/429.
// - loadFish caches per address for POLLING_INTERVAL_MS (12s) and batches contract reads.
import {
  createWalletClient,
  custom,
  decodeEventLog,
  encodeFunctionData,
  parseAbiItem,
  type Abi,
  type Hash,
  type PublicClient,
  type TransactionReceipt,
} from "viem";
import fishCatchAbiJson from "../../../shared/FishCatch.abi.json";
import { POLLING_INTERVAL_MS } from "../../../shared/chain";
import type { ClaimInput, FishApi, FishItem } from "../../../shared/web3-interface";
import {
  explorerTxUrl,
  getDeployBlock,
  getFishCatchAddress,
  TARGET_CHAIN,
  TARGET_CHAIN_ID,
} from "./chains";
import { getKubPublicClient } from "./config";
import { isRateLimitError, toFriendlyWeb3Error, WalletActionError } from "./errors";
import type { EIP1193Like } from "./walletConnect";

export const FISH_CATCH_ABI = fishCatchAbiJson as Abi;

const TRANSFER_EVENT = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)"
);

export interface ActiveSignerContext {
  address: `0x${string}`;
  provider: EIP1193Like;
}

export interface FishTxMeta {
  claimTxHash?: Hash;
  revealTxHash?: Hash;
  transferTxHash?: Hash;
}

let latestTxMeta: FishTxMeta = {};

export function getLastFishTxMeta(): FishTxMeta {
  return { ...latestTxMeta };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRpcBackoff<T>(fn: () => Promise<T>, maxAttempts = 4): Promise<T> {
  let delay = 1500;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRateLimitError(err) || attempt === maxAttempts) {
        throw err;
      }
      await sleep(delay);
      delay = Math.min(delay * 2, 15_000);
    }
  }
  throw lastErr;
}

async function assertProviderOnTargetChain(provider: EIP1193Like): Promise<void> {
  const raw = (await provider.request({ method: "eth_chainId" })) as string | number;
  const chainId =
    typeof raw === "string" && raw.startsWith("0x") ? parseInt(raw, 16) : Number(raw);
  if (chainId !== TARGET_CHAIN_ID) {
    throw new WalletActionError(
      `กระเป๋าอยู่คนละเครือข่าย กรุณาสลับเป็น ${TARGET_CHAIN.name} (chain ${TARGET_CHAIN_ID}) ก่อนทำรายการ`
    );
  }
}

async function sendLegacyContractCall(params: {
  publicClient: PublicClient;
  signer: ActiveSignerContext;
  contractAddress: `0x${string}`;
  functionName: "claim" | "reveal" | "transferFrom";
  args: readonly unknown[];
  fallbackGas: bigint;
}): Promise<Hash> {
  const { publicClient, signer, contractAddress, functionName, args, fallbackGas } = params;

  await assertProviderOnTargetChain(signer.provider);

  const data = encodeFunctionData({
    abi: FISH_CATCH_ABI,
    functionName,
    args,
  });

  const gasPrice = await withRpcBackoff(() => publicClient.getGasPrice());

  let gasLimit = fallbackGas;
  try {
    const estimated = await withRpcBackoff(() =>
      publicClient.estimateGas({
        account: signer.address,
        to: contractAddress,
        data,
      })
    );
    // Add 25% headroom for safety
    gasLimit = (estimated * 125n) / 100n + 15_000n;
  } catch (estErr) {
    // If estimation fails because of a clear contract revert (not smart-account / RPC quirk), surface it early.
    const msg = String((estErr as { shortMessage?: string; message?: string })?.shortMessage || estErr).toLowerCase();
    if (
      msg.includes("ticketused") ||
      msg.includes("ticketexpired") ||
      msg.includes("badsignature") ||
      msg.includes("badcount") ||
      msg.includes("alreadyrevealed") ||
      msg.includes("tooearly") ||
      msg.includes("erc721")
    ) {
      throw estErr;
    }
  }

  const walletClient = createWalletClient({
    account: signer.address,
    chain: TARGET_CHAIN,
    transport: custom(signer.provider as Parameters<typeof custom>[0]),
  });

  return walletClient.sendTransaction({
    account: signer.address,
    chain: TARGET_CHAIN,
    to: contractAddress,
    data,
    gas: gasLimit,
    gasPrice,
    type: "legacy",
  });
}

async function waitForReceiptSafe(
  publicClient: PublicClient,
  hash: Hash,
  timeoutMs = 180_000
): Promise<TransactionReceipt> {
  const deadline = Date.now() + timeoutMs;
  let pollMs = 3500;
  while (Date.now() < deadline) {
    try {
      const receipt = await publicClient.getTransactionReceipt({ hash });
      if (receipt) {
        if (receipt.status !== "success") {
          throw new WalletActionError("ธุรกรรมไม่สำเร็จบนเชน (reverted)");
        }
        return receipt;
      }
      pollMs = 3500;
    } catch (err) {
      if (err instanceof WalletActionError) throw err;
      if (isRateLimitError(err)) {
        pollMs = Math.min(pollMs * 2, 15_000);
      }
      // TransactionReceiptNotFoundError is expected while pending
    }
    await sleep(pollMs);
  }
  throw new WalletActionError("รอยืนยันธุรกรรมนานเกินกำหนด กรุณาตรวจสอบบน KubScan");
}

async function waitUntilBlock(
  publicClient: PublicClient,
  targetBlock: bigint,
  timeoutMs = 90_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let pollMs = 3200;
  while (Date.now() < deadline) {
    try {
      const current = await publicClient.getBlockNumber();
      if (current >= targetBlock) return;
      pollMs = 3200;
    } catch (err) {
      if (isRateLimitError(err)) {
        pollMs = Math.min(pollMs * 2, 15_000);
      }
    }
    await sleep(pollMs);
  }
  throw new WalletActionError("รอบล็อกถัดไปนานเกินกำหนด กรุณาลองใหม่อีกครั้ง");
}

function parseCatchRequestedId(
  receipt: TransactionReceipt,
  contractAddress: `0x${string}`
): bigint | null {
  const lowerAddr = contractAddress.toLowerCase();
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== lowerAddr) continue;
    try {
      const decoded = decodeEventLog({
        abi: FISH_CATCH_ABI,
        data: log.data,
        topics: log.topics,
      });
      if (decoded.eventName === "CatchRequested") {
        const args = decoded.args as unknown as { requestId: bigint };
        return args.requestId;
      }
    } catch {
      // ignore non-matching logs
    }
  }
  return null;
}

function parseFishCaughtItems(
  receipt: TransactionReceipt,
  contractAddress: `0x${string}`,
  requestId: bigint
): FishItem[] {
  const lowerAddr = contractAddress.toLowerCase();
  const items: FishItem[] = [];
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== lowerAddr) continue;
    try {
      const decoded = decodeEventLog({
        abi: FISH_CATCH_ABI,
        data: log.data,
        topics: log.topics,
      });
      if (decoded.eventName === "FishCaught") {
        const args = decoded.args as unknown as {
          requestId: bigint;
          tokenId: bigint;
          tier: number | bigint;
          weightGrams: number | bigint;
        };
        if (args.requestId === requestId) {
          items.push({
            tokenId: args.tokenId.toString(),
            tier: Math.min(4, Math.max(0, Number(args.tier))) as 0 | 1 | 2 | 3 | 4,
            weightGrams: Number(args.weightGrams),
          });
        }
      }
    } catch {
      // ignore non-matching logs
    }
  }
  return items;
}

interface FishCacheEntry {
  fetchedAt: number;
  items: FishItem[];
}

const fishCache = new Map<string, FishCacheEntry>();

export function invalidateFishCache(address?: string): void {
  if (address) {
    fishCache.delete(address.toLowerCase());
  } else {
    fishCache.clear();
  }
}

async function fetchCandidateTokenIds(
  publicClient: PublicClient,
  contractAddress: `0x${string}`,
  owner: `0x${string}`
): Promise<bigint[]> {
  const latestBlock = await withRpcBackoff(() => publicClient.getBlockNumber());
  const configuredStart = getDeployBlock();
  // Never scan from block 0 if deployBlock is unknown; scan recent 5,000 blocks instead.
  const startBlock =
    configuredStart > 0n
      ? configuredStart
      : latestBlock > 5000n
        ? latestBlock - 5000n
        : 0n;

  const tokenIds = new Set<bigint>();
  let chunkSize = 5000n;
  let fromBlock = startBlock;

  while (fromBlock <= latestBlock) {
    const toBlock =
      fromBlock + chunkSize - 1n < latestBlock ? fromBlock + chunkSize - 1n : latestBlock;
    try {
      const logs = await withRpcBackoff(() =>
        publicClient.getLogs({
          address: contractAddress,
          event: TRANSFER_EVENT,
          args: { to: owner },
          fromBlock,
          toBlock,
        })
      );
      for (const log of logs) {
        if (log.args.tokenId !== undefined) {
          tokenIds.add(log.args.tokenId);
        }
      }
      fromBlock = toBlock + 1n;
    } catch (err) {
      // If RPC rejects block span size, shrink chunkSize and retry
      if (chunkSize > 1000n && !isRateLimitError(err)) {
        chunkSize = chunkSize / 2n;
        continue;
      }
      throw err;
    }
  }

  return [...tokenIds].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}

export function createOnChainFishApi(opts: {
  getSigner: () => Promise<ActiveSignerContext>;
  onTxUpdate?: (meta: FishTxMeta) => void;
}): FishApi {
  return {
    async claimFish(input: ClaimInput, onStep) {
      const contractAddress = getFishCatchAddress();
      if (!contractAddress) {
        throw new WalletActionError(
          "ยังไม่ได้ตั้งค่าที่อยู่สัญญา FishCatch (รอ A deploy และอัปเดต shared/addresses.json)"
        );
      }

      const publicClient = getKubPublicClient();
      const signer = await opts.getSigner();

      try {
        onStep?.("claiming");
        const claimTxHash = await sendLegacyContractCall({
          publicClient,
          signer,
          contractAddress,
          functionName: "claim",
          args: [
            input.count,
            BigInt(input.nonce),
            BigInt(input.expiry),
            input.sig as `0x${string}`,
          ],
          fallbackGas: 260_000n,
        });
        latestTxMeta = { ...latestTxMeta, claimTxHash };
        opts.onTxUpdate?.({ claimTxHash });

        const claimReceipt = await waitForReceiptSafe(publicClient, claimTxHash);
        const requestId = parseCatchRequestedId(claimReceipt, contractAddress);
        if (requestId === null) {
          throw new WalletActionError("ไม่พบ event CatchRequested ในธุรกรรม claim");
        }

        onStep?.("waiting");
        // FishCatch.sol requires block.number > p.blockNumber + 1 (i.e. >= claimBlock + 2)
        await waitUntilBlock(publicClient, claimReceipt.blockNumber + 2n);

        onStep?.("revealing");
        const fallbackRevealGas = 140_000n + BigInt(Math.max(1, input.count)) * 135_000n;
        let revealTxHash: Hash;
        try {
          revealTxHash = await sendLegacyContractCall({
            publicClient,
            signer,
            contractAddress,
            functionName: "reveal",
            args: [requestId],
            fallbackGas: fallbackRevealGas,
          });
        } catch (err) {
          // If an RPC node lagged by 1 block and reverted TooEarly, wait 1 more block and retry once
          if (String(err).toLowerCase().includes("tooearly")) {
            await sleep(3500);
            revealTxHash = await sendLegacyContractCall({
              publicClient,
              signer,
              contractAddress,
              functionName: "reveal",
              args: [requestId],
              fallbackGas: fallbackRevealGas,
            });
          } else {
            throw err;
          }
        }
        latestTxMeta = { ...latestTxMeta, claimTxHash, revealTxHash };
        opts.onTxUpdate?.({ claimTxHash, revealTxHash });

        const revealReceipt = await waitForReceiptSafe(publicClient, revealTxHash);
        const caught = parseFishCaughtItems(revealReceipt, contractAddress, requestId);

        invalidateFishCache(signer.address);
        return caught;
      } catch (err) {
        throw toFriendlyWeb3Error(err);
      }
    },

    async loadFish(address: string) {
      const normalized = address.trim().toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(normalized)) return [];

      const contractAddress = getFishCatchAddress();
      if (!contractAddress) return [];

      const cached = fishCache.get(normalized);
      if (cached && Date.now() - cached.fetchedAt < POLLING_INTERVAL_MS) {
        return cached.items;
      }

      const publicClient = getKubPublicClient();
      const owner = normalized as `0x${string}`;

      try {
        const tokenIds = await fetchCandidateTokenIds(publicClient, contractAddress, owner);
        if (tokenIds.length === 0) {
          fishCache.set(normalized, { fetchedAt: Date.now(), items: [] });
          return [];
        }

        const results = await withRpcBackoff(() =>
          Promise.all(
            tokenIds.map(async (tokenId) => {
              const [currentOwner, fishTuple] = await Promise.all([
                publicClient.readContract({
                  address: contractAddress,
                  abi: FISH_CATCH_ABI,
                  functionName: "ownerOf",
                  args: [tokenId],
                }) as Promise<string>,
                publicClient.readContract({
                  address: contractAddress,
                  abi: FISH_CATCH_ABI,
                  functionName: "fishOf",
                  args: [tokenId],
                }) as Promise<readonly [number | bigint, number | bigint, number | bigint]>,
              ]);

              if (currentOwner.toLowerCase() !== normalized) return null;
              const item: FishItem = {
                tokenId: tokenId.toString(),
                tier: Math.min(4, Math.max(0, Number(fishTuple[0]))) as 0 | 1 | 2 | 3 | 4,
                weightGrams: Number(fishTuple[1]),
              };
              return item;
            })
          )
        );

        const owned = results.filter((x): x is FishItem => x !== null);
        fishCache.set(normalized, { fetchedAt: Date.now(), items: owned });
        return owned;
      } catch (err) {
        throw toFriendlyWeb3Error(err);
      }
    },

    async transferFish(to: string, tokenId: string) {
      const contractAddress = getFishCatchAddress();
      if (!contractAddress) {
        throw new WalletActionError("ยังไม่ได้ตั้งค่าที่อยู่สัญญา FishCatch");
      }

      const dest = to.trim().toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(dest)) {
        throw new WalletActionError("ที่อยู่กระเป๋าปลายทางไม่ถูกต้อง (ต้องเป็น 0x และยาว 42 ตัวอักษร)");
      }

      const publicClient = getKubPublicClient();
      const signer = await opts.getSigner();

      if (dest === signer.address.toLowerCase()) {
        throw new WalletActionError("ไม่สามารถโอนปลาให้กระเป๋าตัวเองได้");
      }

      try {
        // Use transferFrom (not safeTransferFrom) so KUB Wallet smart accounts can receive NFTs cleanly
        const transferTxHash = await sendLegacyContractCall({
          publicClient,
          signer,
          contractAddress,
          functionName: "transferFrom",
          args: [signer.address, dest as `0x${string}`, BigInt(tokenId)],
          fallbackGas: 130_000n,
        });
        latestTxMeta = { ...latestTxMeta, transferTxHash };
        opts.onTxUpdate?.({ transferTxHash });
        await waitForReceiptSafe(publicClient, transferTxHash);
        invalidateFishCache(signer.address);
        invalidateFishCache(dest);
      } catch (err) {
        throw toFriendlyWeb3Error(err);
      }
    },

    explorerTxUrl,
  };
}
