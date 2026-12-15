// web/api/_lib/ticket.ts
// Signs claim tickets matching FishCatch.sol:
//   digest = MessageHashUtils.toEthSignedMessageHash(
//     keccak256(abi.encode(block.chainid, address(this), msg.sender, count, nonce, expiry))
//   );
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AbiCoder, Wallet, getBytes, keccak256 } from "ethers";
import type { TicketRes } from "../../../shared/api-types.ts";
import { TICKET_TTL_SECONDS } from "./constants.ts";

const ETH_ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export interface StoredTicket extends TicketRes {
  chainId: number;
  contractAddress: string;
}

interface AddressesJson {
  testnet?: { chainId?: number; FishCatch?: string | null };
  mainnet?: { chainId?: number; FishCatch?: string | null };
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
  const chainId = Number(process.env.CHAIN_ID || "25925");
  if (!Number.isInteger(chainId) || chainId <= 0) {
    throw new Error(`Invalid CHAIN_ID: ${process.env.CHAIN_ID}`);
  }

  const envAddr = (process.env.FISHCATCH_ADDRESS || "").trim();
  let contractAddress = ETH_ADDR_RE.test(envAddr)
    ? envAddr
    : readAddressFromSharedJson(chainId);

  let isPlaceholderContract = false;
  if (!contractAddress) {
    if (chainId === 96 || process.env.VERCEL === "1") {
      throw new Error("FISHCATCH_ADDRESS is not configured");
    }
    // Local dev before Person A deploys to testnet: allow zero-address placeholder so B can test API flow.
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
  };
}
