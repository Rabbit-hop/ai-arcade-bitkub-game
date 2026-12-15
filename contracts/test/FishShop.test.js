// Behaviour tests for FishShop (USDT in-game utility) on a local istanbul ganache chain.
//   cd contracts && npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const ganache = require("ganache");
const { ethers } = require("ethers");
const shopArt = require("../artifacts/FishShop.json");
const usdtArt = require("../artifacts/MockUSDT.json");

const PRICE = 100_000n; // 0.1 USDT

async function setup() {
  const gp = ganache.provider({
    wallet: { deterministic: true, totalAccounts: 6 },
    chain: { hardfork: "istanbul", vmErrorsOnRPCResponse: true },
    logging: { quiet: true },
  });
  const provider = new ethers.BrowserProvider(gp);
  const [owner, alice, treasury, server] = await Promise.all([0, 1, 2, 3].map((i) => provider.getSigner(i)));
  const usdt = await new ethers.ContractFactory(usdtArt.abi, usdtArt.bytecode, owner).deploy();
  await usdt.waitForDeployment();
  const shop = await new ethers.ContractFactory(shopArt.abi, shopArt.bytecode, owner).deploy(
    await usdt.getAddress(), PRICE, await treasury.getAddress());
  await shop.waitForDeployment();
  await (await usdt.mint(await alice.getAddress(), 5_000_000n)).wait();
  return { gp, usdt, shop, owner, alice, treasury, server, shopAddr: await shop.getAddress() };
}

test("buyBait pays the treasury and credits bait", async () => {
  const s = await setup();
  await (await s.usdt.connect(s.alice).approve(s.shopAddr, PRICE * 3n)).wait();
  await (await s.shop.connect(s.alice).buyBait(3)).wait();
  assert.equal(await s.shop.baitOf(await s.alice.getAddress()), 3n);
  assert.equal(await s.usdt.balanceOf(await s.treasury.getAddress()), PRICE * 3n);
  await s.gp.disconnect();
});

test("buyBait reverts without allowance / bad qty, and credits nothing", async () => {
  const s = await setup();
  await assert.rejects(s.shop.connect(s.alice).buyBait(1));
  await (await s.usdt.connect(s.alice).approve(s.shopAddr, PRICE * 30n)).wait();
  await assert.rejects(s.shop.connect(s.alice).buyBait(0));
  await assert.rejects(s.shop.connect(s.alice).buyBait(21));
  assert.equal(await s.shop.baitOf(await s.alice.getAddress()), 0n);
  await s.gp.disconnect();
});

test("only the consumer can use bait, and not more than owned", async () => {
  const s = await setup();
  const a = await s.alice.getAddress();
  await (await s.usdt.connect(s.alice).approve(s.shopAddr, PRICE * 2n)).wait();
  await (await s.shop.connect(s.alice).buyBait(2)).wait();
  await (await s.shop.setConsumer(await s.server.getAddress())).wait();
  await (await s.shop.connect(s.server).useBait(a, 1)).wait();
  assert.equal(await s.shop.baitOf(a), 1n);
  await assert.rejects(s.shop.connect(s.server).useBait(a, 5));
  await assert.rejects(s.shop.connect(s.alice).useBait(a, 1)); // not the consumer
  await s.gp.disconnect();
});

test("owner can change the price; others cannot", async () => {
  const s = await setup();
  await (await s.shop.setPrice(200_000n)).wait();
  assert.equal(await s.shop.price(), 200_000n);
  await assert.rejects(s.shop.connect(s.alice).setPrice(1n));
  await s.gp.disconnect();
});
