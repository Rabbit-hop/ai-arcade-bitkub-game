// Deploy FishShop (USDT bait shop) to KUB. Legacy tx, live gasPrice.
//   node ../tools/compile-check.js .
//   .env: DEPLOYER_KEY, RPC_URL, CHAIN_ID (96 | 25925), TREASURY_ADDRESS (receives the USDT),
//         USDT_ADDRESS (mainnet: 0x21CdC3706B8C7B1836Df0E533Dd884069521350B; testnet: leave empty to deploy MockUSDT),
//         PRICE_UNITS (optional, default 100000 = 0.1 USDT)
//   node --env-file=.env scripts/deploy-shop.js
// Writes FishShop (and USDT on testnet) into ../shared/addresses.json.
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const need = (n) => { const v = process.env[n]; if (!v) { console.error(`Missing ${n}`); process.exit(1); } return v; };
const art = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "artifacts", `${n}.json`), "utf8"));

async function main() {
  const chainId = Number(need("CHAIN_ID"));
  if (![96, 25925].includes(chainId)) throw new Error("CHAIN_ID must be 96 or 25925");
  const provider = new ethers.JsonRpcProvider(need("RPC_URL"), chainId, { staticNetwork: true });
  const wallet = new ethers.Wallet(need("DEPLOYER_KEY"), provider);
  const gasPrice = (await provider.getFeeData()).gasPrice;
  const opts = { type: 0, gasPrice };
  const treasury = ethers.getAddress(need("TREASURY_ADDRESS"));
  const price = BigInt(process.env.PRICE_UNITS || "100000");

  let usdt = process.env.USDT_ADDRESS ? ethers.getAddress(process.env.USDT_ADDRESS) : null;
  if (!usdt) {
    if (chainId === 96) throw new Error("Mainnet needs USDT_ADDRESS");
    const m = art("MockUSDT");
    const c = await new ethers.ContractFactory(m.abi, m.bytecode, wallet).deploy(opts);
    await c.waitForDeployment();
    usdt = await c.getAddress();
    console.log("MockUSDT", usdt, "(call mint(address,amount) to fund testers)");
  }
  const s = art("FishShop");
  const shop = await new ethers.ContractFactory(s.abi, s.bytecode, wallet).deploy(usdt, price, treasury, opts);
  await shop.waitForDeployment();
  const addr = await shop.getAddress();
  console.log("FishShop", addr, "tx", shop.deploymentTransaction().hash);

  const f = path.join(__dirname, "..", "..", "shared", "addresses.json");
  const j = JSON.parse(fs.readFileSync(f, "utf8"));
  const net = chainId === 96 ? "mainnet" : "testnet";
  j[net].FishShop = addr;
  j[net].USDT = usdt;
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
  fs.writeFileSync(path.join(__dirname, "..", "..", "shared", "FishShop.abi.json"), JSON.stringify(s.abi, null, 2) + "\n");
  console.log("Updated shared/addresses.json");
}
main().catch((e) => { console.error(e.message || e); process.exit(1); });
