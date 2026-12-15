// web/src/web3/shop.ts
// USDT in-game utility: buy golden bait from FishShop.sol with USDT.
// KUB's USDT is an old Tether: approve() reverts if the allowance is non-zero and the new value is
// non-zero, and approve/transferFrom return nothing. So: read allowance, reset to 0 if needed, then approve.
import { createWalletClient, custom, encodeFunctionData, parseAbi, type Hash } from "viem";
import type { ShopApi } from "../../../shared/web3-interface";
import { getFishShopAddress, getUsdtAddress, TARGET_CHAIN } from "./chains";
import { getKubPublicClient } from "./config";
import { toFriendlyWeb3Error, WalletActionError } from "./errors";
import type { ActiveSignerContext } from "./fish";

const SHOP_ABI = parseAbi([
  "function price() view returns (uint256)",
  "function baitOf(address) view returns (uint256)",
  "function buyBait(uint8 qty)",
]);
const USDT_ABI = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address spender, uint256 value)", // old Tether: no return value
]);

export const BAIT_MAX_QTY = 20;

export function createOnChainShopApi(opts: { getSigner: () => Promise<ActiveSignerContext> }): ShopApi {
  const shop = getFishShopAddress();
  const usdt = getUsdtAddress();
  const available = !!shop && !!usdt;

  async function send(signer: ActiveSignerContext, to: `0x${string}`, data: `0x${string}`, fallbackGas: bigint): Promise<Hash> {
    const pc = getKubPublicClient();
    const gasPrice = await pc.getGasPrice(); // always live, never hard-coded
    let gas = fallbackGas;
    try {
      gas = ((await pc.estimateGas({ account: signer.address, to, data })) * 125n) / 100n + 15_000n;
    } catch (e) {
      throw toFriendlyWeb3Error(e); // a real revert (no allowance, no USDT...) should stop here
    }
    const wc = createWalletClient({
      account: signer.address,
      chain: TARGET_CHAIN,
      transport: custom(signer.provider as Parameters<typeof custom>[0]),
    });
    const hash = await wc.sendTransaction({ account: signer.address, chain: TARGET_CHAIN, to, data, gas, gasPrice, type: "legacy" });
    const receipt = await pc.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 3500 });
    if (receipt.status !== "success") throw new WalletActionError("Transaction reverted.");
    return hash;
  }

  return {
    available,
    async info(address) {
      if (!shop || !usdt) throw new WalletActionError("Bait shop is not deployed on this network yet.");
      const pc = getKubPublicClient();
      const a = address as `0x${string}`;
      const [price, bal, bait] = await Promise.all([
        pc.readContract({ address: shop, abi: SHOP_ABI, functionName: "price" }),
        pc.readContract({ address: usdt, abi: USDT_ABI, functionName: "balanceOf", args: [a] }),
        pc.readContract({ address: shop, abi: SHOP_ABI, functionName: "baitOf", args: [a] }),
      ]);
      return { priceUnits: price.toString(), usdtBalanceUnits: bal.toString(), bait: Number(bait) };
    },
    async buyBait(qty, onStep) {
      if (!shop || !usdt) throw new WalletActionError("Bait shop is not deployed on this network yet.");
      if (!Number.isInteger(qty) || qty < 1 || qty > BAIT_MAX_QTY) throw new WalletActionError(`Choose 1-${BAIT_MAX_QTY} bait.`);
      try {
        const signer = await opts.getSigner();
        const pc = getKubPublicClient();
        const price = await pc.readContract({ address: shop, abi: SHOP_ABI, functionName: "price" });
        const total = price * BigInt(qty);
        const bal = await pc.readContract({ address: usdt, abi: USDT_ABI, functionName: "balanceOf", args: [signer.address] });
        if (bal < total) throw new WalletActionError("Not enough USDT in this wallet.");
        const allowance = await pc.readContract({ address: usdt, abi: USDT_ABI, functionName: "allowance", args: [signer.address, shop] });
        if (allowance < total) {
          onStep?.("approving");
          if (allowance > 0n) {
            await send(signer, usdt, encodeFunctionData({ abi: USDT_ABI, functionName: "approve", args: [shop, 0n] }), 80_000n);
          }
          await send(signer, usdt, encodeFunctionData({ abi: USDT_ABI, functionName: "approve", args: [shop, total] }), 80_000n);
        }
        onStep?.("buying");
        return await send(signer, shop, encodeFunctionData({ abi: SHOP_ABI, functionName: "buyBait", args: [qty] }), 150_000n);
      } catch (e) {
        throw e instanceof WalletActionError ? e : toFriendlyWeb3Error(e);
      }
    },
  };
}
