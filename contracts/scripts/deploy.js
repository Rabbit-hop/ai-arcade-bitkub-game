// Deploy FishCatch to KUB (testnet or mainnet) with a LEGACY transaction and a live gasPrice.
//
//   1. node ../tools/compile-check.js .          (must say OK; creates artifacts/FishCatch.json)
//   2. create contracts/.env  (never commit it):
//        DEPLOYER_KEY=0x...               # your deployer wallet; needs KUB for gas
//        TICKET_SIGNER_ADDRESS=0x...      # ADDRESS from person C (not a private key)
//        RPC_URL=https://rpc-testnet.bitkubchain.io    # or https://rpc.bitkubchain.io for mainnet
//        CHAIN_ID=25925                                # or 96
//   3. node --env-file=.env scripts/deploy.js
//
// It writes the address and deploy block into ../shared/addresses.json and refreshes ../shared/FishCatch.abi.json.
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

function need(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing ${name} (see the header of scripts/deploy.js)`);
    process.exit(1);
  }
  return v;
}

async function main() {
  const rpc = need("RPC_URL");
  const chainId = Number(need("CHAIN_ID"));
  const signerAddr = ethers.getAddress(need("TICKET_SIGNER_ADDRESS"));
  if (![96, 25925].includes(chainId)) throw new Error(`CHAIN_ID must be 96 or 25925, got ${chainId}`);

  const art = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "artifacts", "FishCatch.json"), "utf8"));
  const provider = new ethers.JsonRpcProvider(rpc, chainId, { staticNetwork: true });
  const net = await provider.getNetwork();
  if (Number(net.chainId) !== chainId) throw new Error(`RPC reports chain ${net.chainId}, expected ${chainId}`);

  const wallet = new ethers.Wallet(need("DEPLOYER_KEY"), provider);
  const balance = await provider.getBalance(wallet.address);
  console.log(`Chain ${chainId}  deployer ${wallet.address}  balance ${ethers.formatEther(balance)}`);
  if (balance === 0n) throw new Error("Deployer has no KUB for gas");
  if (wallet.address.toLowerCase() === signerAddr.toLowerCase()) {
    throw new Error("TICKET_SIGNER_ADDRESS must be a different key than the deployer");
  }

  const fee = await provider.getFeeData();
  const gasPrice = fee.gasPrice; // read from the chain; never hard-code
  if (!gasPrice) throw new Error("Could not read gasPrice from RPC");
  console.log(`gasPrice ${ethers.formatUnits(gasPrice, "gwei")} gwei (legacy tx, type 0)`);

  const factory = new ethers.ContractFactory(art.abi, art.bytecode, wallet);
  const contract = await factory.deploy(signerAddr, { type: 0, gasPrice });
  const tx = contract.deploymentTransaction();
  console.log("deploy tx:", tx.hash);
  const receipt = await tx.wait();
  const address = await contract.getAddress();
  console.log("FishCatch deployed at", address, "block", receipt.blockNumber);

  const file = path.join(__dirname, "..", "..", "shared", "addresses.json");
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  const key = chainId === 96 ? "mainnet" : "testnet";
  json[key] = { chainId, FishCatch: address, deployBlock: receipt.blockNumber, ticketSigner: signerAddr, deployTx: tx.hash };
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
  fs.writeFileSync(path.join(__dirname, "..", "..", "shared", "FishCatch.abi.json"), JSON.stringify(art.abi, null, 2) + "\n");
  console.log(`Wrote shared/addresses.json (${key}) and shared/FishCatch.abi.json. Commit them and tell B and C.`);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
