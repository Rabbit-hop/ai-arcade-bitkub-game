// web/api/_lib/ticket.ts
// Signs claim tickets matching FishCatch.sol:
//   digest = MessageHashUtils.toEthSignedMessageHash(
//     keccak256(abi.encode(block.chainid, address(this), msg.sender, count, nonce, expiry))
//   );
// Also provides read-only on-chain nonceUsed(uint256) verification before any expired ticket reissue.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AbiCoder, Contract, JsonRpcProvider, Wallet, getBytes, keccak256 } from "ethers";
import type { TicketRes } from "../../../shared/api-types.ts";
import { TICKET_TTL_SECONDS } from "./constants.ts";

const ETH_ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

// Wait 15s past ticket expiry before allowing a reissue so block.timestamp skew
// can never leave both old and new tickets valid on-chain at the same time.
export const EXPIRY_SKEW_SECONDS = 15;

const NONCE_USED_ABI = ["function nonceUsed(uint256) view returns (bool)"];

export interface StoredTicket extends TicketRes {
  chainId: number;
  contractAddress: string;
  claimed?: boolean;
}

interface AddressesJson {
  testnet?: { chainId?: number; FishCatch?: string | null };
  mainnet?: { chainId?: number; FishCatch?: string | null };
}

function isProductionRuntime(): boolean {
  return process.env.VERCEL === "1" || process.env.NODE_ENV === "production";
}

function readAddressFromSharedJson(chainId: number): string | null {
  const candidates: (string | URL)[] = [
    new URL("../../../shared/addresses.json", import.meta.url),
    path.join(process.cwd(), "..", "shared", "addresses.json"),
    path.join(process.cwd(), "shared", "addresses.json"),
  ];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(fs.readFileSync(candidate, "utf8")) as AddressesJson;
      const entry = chainId === 96 ? parsed.mainnet : parsed.testnet;
      if (entry?.FishCatch && ETH_ADDR_RE.test(entry.FishCatch)) {
        return entry.FishCatch;
      }
    } catch {
      // ignore fallback miss
    }
  }
  return null;
}

export function getTicketSigningConfig(): {
  chainId: number;
  contractAddress: string;
  signerPrivateKey: string;
  isPlaceholderContract: boolean;
} {
  const prod = isProductionRuntime();
  const rawChainId = (process.env.CHAIN_ID || "").trim();

  if (prod && !rawChainId) {
    throw new Error("CHAIN_ID env var must be explicitly set in production (96 or 25925)");
  }

  const chainId = Number(rawChainId || "25925");
  if (!Number.isInteger(chainId) || (chainId !== 96 && chainId !== 25925)) {
    throw new Error(`Invalid CHAIN_ID: ${rawChainId} (expected 96 or 25925)`);
  }

  const envAddr = (process.env.FISHCATCH_ADDRESS || "").trim();
  if (prod && !ETH_ADDR_RE.test(envAddr)) {
    // Do not rely on ../shared/addresses.json on Vercel when Root Directory is web/
    throw new Error("FISHCATCH_ADDRESS env var must be explicitly set in production");
  }

  let contractAddress = ETH_ADDR_RE.test(envAddr)
    ? envAddr
    : readAddressFromSharedJson(chainId);

  let isPlaceholderContract = false;
  if (!contractAddress) {
    if (chainId === 96 || prod) {
      throw new Error("FISHCATCH_ADDRESS is not configured");
    }
    contractAddress = ZERO_ADDRESS;
    isPlaceholderContract = true;
  }

  const signerPrivateKey = (process.env.TICKET_SIGNER_PRIVATE_KEY || "").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(signerPrivateKey)) {
    throw new Error("TICKET_SIGNER_PRIVATE_KEY is missing or invalid");
  }

  return { chainId, contractAddress, signerPrivateKey, isPlaceholderContract };
}

export function computeTicketHash(params: {
  chainId: number;
  contractAddress: string;
  player: string;
  count: number;
  nonce: string;
  expiry: number;
}): string {
  const encoded = AbiCoder.defaultAbiCoder().encode(
    ["uint256", "address", "address", "uint8", "uint256", "uint64"],
    [
      BigInt(params.chainId),
      params.contractAddress,
      params.player,
      params.count,
      BigInt(params.nonce),
      BigInt(params.expiry),
    ]
  );
  return keccak256(encoded);
}

export async function signCatchTicket(params: {
  player: string;
  count: number;
  nowSeconds?: number;
}): Promise<StoredTicket> {
  const cfg = getTicketSigningConfig();
  const nowSeconds = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const expiry = nowSeconds + TICKET_TTL_SECONDS;
  // 128-bit random unsigned integer encoded as decimal string (matches uint256)
  const nonce = BigInt("0x" + crypto.randomBytes(16).toString("hex")).toString(10);

  const hash = computeTicketHash({
    chainId: cfg.chainId,
    contractAddress: cfg.contractAddress,
    player: params.player,
    count: params.count,
    nonce,
    expiry,
  });

  const wallet = new Wallet(cfg.signerPrivateKey);
  const sig = await wallet.signMessage(getBytes(hash));

  return {
    count: params.count,
    nonce,
    expiry,
    sig,
    chainId: cfg.chainId,
    contractAddress: cfg.contractAddress,
    claimed: false,
  };
}

function rpcUrlsForChain(chainId: number): string[] {
  const override = (process.env.RPC_URL || "").trim();
  if (chainId === 96) {
    return override
      ? [override, "https://rpc.bitkubchain.io", "https://rpc.kubchain.io"]
      : ["https://rpc.bitkubchain.io", "https://rpc.kubchain.io"];
  }
  return override
    ? [override, "https://rpc-testnet.bitkubchain.io"]
    : ["https://rpc-testnet.bitkubchain.io"];
}

export type NonceUsedChecker = (params: {
  chainId: number;
  contractAddress: string;
  nonce: string;
}) => Promise<boolean>;

let customNonceChecker: NonceUsedChecker | null = null;

/** Test hook only: override on-chain nonceUsed() lookup. */
export function setNonceUsedCheckerForTest(fn: NonceUsedChecker | null): void {
  customNonceChecker = fn;
}

/**
 * Checks FishCatch.nonceUsed(nonce) via a single read-only eth_call (zero gas).
 * Only called when an existing ticket has strictly expired and a player asks for a reissue.
 */
export async function checkNonceUsedOnChain(params: {
  chainId: number;
  contractAddress: string;
  nonce: string;
}): Promise<boolean> {
  if (customNonceChecker) {
    return customNonceChecker(params);
  }
  if (params.contractAddress === ZERO_ADDRESS) {
    return false;
  }

  const urls = rpcUrlsForChain(params.chainId);
  let lastErr: unknown;
  for (const url of urls) {
    try {
      const provider = new JsonRpcProvider(url, params.chainId, { staticNetwork: true });
      const contract = new Contract(params.contractAddress, NONCE_USED_ABI, provider);
      const used = await Promise.race<boolean>([
        contract.nonceUsed(BigInt(params.nonce)) as Promise<boolean>,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("RPC timeout checking nonceUsed")), 8000)
        ),
      ]);
      return Boolean(used);
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(`Failed to verify nonceUsed on-chain: ${String(lastErr)}`);
}
