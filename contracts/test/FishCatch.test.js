// Behaviour tests for FishCatch. Runs on a local ganache chain with hardfork "istanbul"
// (the same opcode set as KUB mainnet), so a successful run also proves istanbul compatibility.
//   cd contracts && npm test
//
// The ticket-signing code below (signTicket) is the REFERENCE for person C's /api/ticket.
const test = require("node:test");
const assert = require("node:assert/strict");
const ganache = require("ganache");
const { ethers } = require("ethers");
const art = require("../artifacts/FishCatch.json");

const abi = ethers.AbiCoder.defaultAbiCoder();

async function setup() {
  const gp = ganache.provider({
    wallet: { deterministic: true, totalAccounts: 6 },
    chain: { hardfork: "istanbul", vmErrorsOnRPCResponse: true },
    logging: { quiet: true },
  });
  const provider = new ethers.BrowserProvider(gp);
  const [owner, alice, bob, mallory] = await Promise.all([0, 1, 2, 3].map((i) => provider.getSigner(i)));
  const serverKey = ethers.Wallet.createRandom(); // the "ticket signer" (person C holds this key in production)
  const factory = new ethers.ContractFactory(art.abi, art.bytecode, owner);
  const fish = await factory.deploy(serverKey.address);
  await fish.waitForDeployment();
  const network = await provider.getNetwork();
  const address = await fish.getAddress();
  return { gp, provider, fish, address, owner, alice, bob, mallory, serverKey, chainId: network.chainId };
}

/** Same formula as docs/00-MASTER-SPEC.md section 5. expiry is in SECONDS. */
async function signTicket(serverKey, { chainId, contract, player, count, nonce, expiry }) {
  const hash = ethers.keccak256(
    abi.encode(["uint256", "address", "address", "uint8", "uint256", "uint64"], [chainId, contract, player, count, nonce, expiry])
  );
  return serverKey.signMessage(ethers.getBytes(hash));
}

async function mine(provider, n = 1) {
  for (let i = 0; i < n; i++) await provider.send("evm_mine", []);
}

/** Simulate a call and assert that it reverts with the given custom error, e.g. "TicketUsed()". */
async function expectRevert(ctx, from, data, errSignature) {
  let revertData = null;
  try {
    await ctx.gp.request({ method: "eth_call", params: [{ from, to: ctx.address, data }, "latest"] });
  } catch (e) {
    revertData = e.data;
  }
  assert.ok(revertData, `expected revert ${errSignature}, but the call succeeded`);
  assert.equal(String(revertData).slice(0, 10), ethers.id(errSignature).slice(0, 10), `wrong revert, data=${revertData}`);
}

const future = () => Math.floor(Date.now() / 1000) + 3600;
let n = 1;
const nextNonce = () => BigInt(n++) * 1000003n;

/** Build a claim() call. Returns calldata + the pieces. */
async function buildClaim(ctx, signer, count, opts = {}) {
  const player = await signer.getAddress();
  const nonce = opts.nonce ?? nextNonce();
  const expiry = opts.expiry ?? future();
  const sig = await signTicket(opts.key ?? ctx.serverKey, {
    chainId: ctx.chainId,
    contract: ctx.address,
    player: opts.signFor ?? player,
    count: opts.signCount ?? count,
    nonce,
    expiry,
  });
  const data = ctx.fish.interface.encodeFunctionData("claim", [count, nonce, expiry, sig]);
  return { player, nonce, expiry, sig, data };
}

async function claim(ctx, signer, count, opts = {}) {
  const c = await buildClaim(ctx, signer, count, opts);
  const rc = await (await ctx.fish.connect(signer).claim(count, c.nonce, c.expiry, c.sig)).wait();
  const ev = rc.logs.map((l) => ctx.fish.interface.parseLog(l)).find((x) => x?.name === "CatchRequested");
  return { ...c, requestId: ev.args.requestId };
}

test("claim then reveal mints the claimed number of fish to the player", async () => {
  const ctx = await setup();
  const { requestId } = await claim(ctx, ctx.alice, 5);
  await mine(ctx.provider, 2);
  const rc = await (await ctx.fish.connect(ctx.bob).reveal(requestId)).wait(); // anyone may reveal
  const caught = rc.logs.map((l) => ctx.fish.interface.parseLog(l)).filter((x) => x?.name === "FishCaught");
  assert.equal(caught.length, 5);
  const aliceAddr = await ctx.alice.getAddress();
  assert.equal(await ctx.fish.balanceOf(aliceAddr), 5n);
  const ranges = [[200, 800], [800, 3000], [3000, 12000], [12000, 40000], [40000, 150000]];
  for (const c of caught) {
    const tier = Number(c.args.tier);
    const w = Number(c.args.weightGrams);
    assert.ok(tier >= 0 && tier <= 4, "tier in range");
    assert.ok(w >= ranges[tier][0] && w < ranges[tier][1], `weight ${w} in range of tier ${tier}`);
    assert.equal(await ctx.fish.ownerOf(c.args.tokenId), aliceAddr);
    const f = await ctx.fish.fishOf(c.args.tokenId);
    assert.equal(Number(f.tier), tier);
    assert.equal(Number(f.weightGrams), w);
  }
});

test("the maximum batch (10 fish) fits in one reveal", async () => {
  const ctx = await setup();
  const { requestId } = await claim(ctx, ctx.alice, 10);
  await mine(ctx.provider, 2);
  const rc = await (await ctx.fish.reveal(requestId)).wait();
  assert.equal(await ctx.fish.balanceOf(await ctx.alice.getAddress()), 10n);
  console.log("    gas used by reveal(10 fish):", rc.gasUsed.toString());
});

test("a nonce can only be used once", async () => {
  const ctx = await setup();
  const first = await claim(ctx, ctx.alice, 2);
  const again = await buildClaim(ctx, ctx.alice, 2, { nonce: first.nonce });
  await expectRevert(ctx, first.player, again.data, "TicketUsed()");
});

test("an expired ticket is rejected", async () => {
  const ctx = await setup();
  const c = await buildClaim(ctx, ctx.alice, 2, { expiry: Math.floor(Date.now() / 1000) - 60 });
  await expectRevert(ctx, c.player, c.data, "TicketExpired()");
});

test("a ticket signed for someone else is rejected", async () => {
  const ctx = await setup();
  const c = await buildClaim(ctx, ctx.mallory, 3, { signFor: await ctx.bob.getAddress() });
  await expectRevert(ctx, c.player, c.data, "BadSignature()");
});

test("a ticket signed by a different key is rejected", async () => {
  const ctx = await setup();
  const c = await buildClaim(ctx, ctx.alice, 3, { key: ethers.Wallet.createRandom() });
  await expectRevert(ctx, c.player, c.data, "BadSignature()");
});

test("a ticket cannot be changed to claim more fish than were signed", async () => {
  const ctx = await setup();
  const c = await buildClaim(ctx, ctx.alice, 10, { signCount: 2 });
  await expectRevert(ctx, c.player, c.data, "BadSignature()");
});

test("count 0 and count above 10 are rejected", async () => {
  const ctx = await setup();
  const zero = await buildClaim(ctx, ctx.alice, 0);
  await expectRevert(ctx, zero.player, zero.data, "BadCount()");
  const eleven = await buildClaim(ctx, ctx.alice, 11);
  await expectRevert(ctx, eleven.player, eleven.data, "BadCount()");
});

test("reveal is too early right after claim, then works, then cannot repeat", async () => {
  const ctx = await setup();
  const { requestId, player } = await claim(ctx, ctx.alice, 2);
  const revealData = ctx.fish.interface.encodeFunctionData("reveal", [requestId]);
  // a reveal sent now would be mined in the very next block, which is still too early
  await expectRevert(ctx, player, revealData, "TooEarly()");
  await mine(ctx.provider, 1);
  await (await ctx.fish.reveal(requestId)).wait();
  await expectRevert(ctx, player, revealData, "AlreadyRevealed()");
});

test("revealing an unknown request fails", async () => {
  const ctx = await setup();
  const data = ctx.fish.interface.encodeFunctionData("reveal", [999]);
  await expectRevert(ctx, await ctx.alice.getAddress(), data, "UnknownRequest()");
});

test("fish can be transferred to a friend", async () => {
  const ctx = await setup();
  const { requestId } = await claim(ctx, ctx.alice, 1);
  await mine(ctx.provider, 2);
  const rc = await (await ctx.fish.reveal(requestId)).wait();
  const ev = rc.logs.map((l) => ctx.fish.interface.parseLog(l)).find((x) => x?.name === "FishCaught");
  const bobAddr = await ctx.bob.getAddress();
  await (await ctx.fish.connect(ctx.alice).transferFrom(await ctx.alice.getAddress(), bobAddr, ev.args.tokenId)).wait();
  assert.equal(await ctx.fish.ownerOf(ev.args.tokenId), bobAddr);
});

test("only the owner can rotate the ticket signer; the old signer stops working", async () => {
  const ctx = await setup();
  const newKey = ethers.Wallet.createRandom();
  const rotate = ctx.fish.interface.encodeFunctionData("setTicketSigner", [newKey.address]);
  await expectRevert(ctx, await ctx.mallory.getAddress(), rotate, "OwnableUnauthorizedAccount(address)");
  await (await ctx.fish.connect(ctx.owner).setTicketSigner(newKey.address)).wait();
  const stale = await buildClaim(ctx, ctx.alice, 1); // signed by the old key
  await expectRevert(ctx, stale.player, stale.data, "BadSignature()");
  const ok = await claim(ctx, ctx.alice, 1, { key: newKey });
  assert.ok(ok.requestId > 0n);
});
