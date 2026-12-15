// Compile FishCatch with solc-js (istanbul) and scan runtime bytecode for
// opcodes KUB mainnet rejects: PUSH0 (0x5f), MCOPY (0x5e), TSTORE (0x5d),
// TLOAD (0x5c), BASEFEE (0x48). Also checks the EIP-170 size limit (24576).
const fs = require("fs");
const path = require("path");

if (!process.argv[2]) {
  console.error("usage: node tools/compile-check.js <contracts-project-dir>   e.g. node tools/compile-check.js contracts");
  process.exit(2);
}
const root = path.resolve(process.argv[2]);
const solc = require(path.join(root, "node_modules", "solc"));

const srcDir = path.join(root, "contracts");
const sources = {};
for (const f of fs.readdirSync(srcDir)) {
  if (f.endsWith(".sol")) sources[`contracts/${f}`] = { content: fs.readFileSync(path.join(srcDir, f), "utf8") };
}

const input = {
  language: "Solidity",
  sources,
  settings: {
    evmVersion: "istanbul",
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
  },
};

function findImports(p) {
  const candidates = [path.join(root, "node_modules", p), path.join(root, p)];
  for (const c of candidates) {
    if (fs.existsSync(c)) return { contents: fs.readFileSync(c, "utf8") };
  }
  return { error: "not found: " + p };
}

const out = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
let failed = false;
for (const e of out.errors || []) {
  console.log(`${e.severity.toUpperCase()}: ${e.formattedMessage.trim()}`);
  if (e.severity === "error") failed = true;
}
if (failed) process.exit(1);

const BANNED = { 0x5f: "PUSH0", 0x5e: "MCOPY", 0x5d: "TSTORE", 0x5c: "TLOAD", 0x48: "BASEFEE" };

function scan(hex) {
  const buf = Buffer.from(hex, "hex");
  const found = new Set();
  for (let i = 0; i < buf.length; i++) {
    const op = buf[i];
    if (BANNED[op]) found.add(BANNED[op]);
    if (op >= 0x60 && op <= 0x7f) i += op - 0x5f; // skip PUSH data
  }
  return { size: buf.length, found: [...found] };
}

fs.mkdirSync(path.join(root, "artifacts"), { recursive: true });
for (const file of Object.keys(out.contracts)) {
  for (const name of Object.keys(out.contracts[file])) {
    const c = out.contracts[file][name];
    const runtime = c.evm.deployedBytecode.object;
    if (!runtime) continue;
    const r = scan(runtime);
    const ok = r.found.length === 0 && r.size <= 24576;
    console.log(`${name}: runtime ${r.size} bytes, banned opcodes: ${r.found.join(",") || "none"} -> ${ok ? "OK" : "FAIL"}`);
    if (!ok) failed = true;
    fs.writeFileSync(
      path.join(root, "artifacts", `${name}.json`),
      JSON.stringify({ abi: c.abi, bytecode: "0x" + c.evm.bytecode.object }, null, 2)
    );
  }
}
process.exit(failed ? 1 : 0);
