# ใบงาน A — Contracts & Deploy

**ให้ AI ของคุณอ่านก่อน:** `docs/00-MASTER-SPEC.md` (ทั้งไฟล์) แล้วไฟล์นี้ แล้ว `contracts/contracts/FishCatch.sol`
**โฟลเดอร์ของคุณ:** `contracts/`, `tools/`, และคุณเป็นเจ้าของ `shared/FishCatch.abi.json` กับ `shared/addresses.json`

## คัดลอกข้อความนี้ให้ AI ของคุณ
> คุณคือผู้ช่วยของ A ในทีม KUB Cast อ่าน docs/00-MASTER-SPEC.md และ docs/01-brief-A-contracts.md ก่อน ทำเฉพาะโฟลเดอร์ contracts/ และ tools/ ห้ามแก้ shared/api-types.ts หรือโค้ดของคนอื่น ทุกอย่างที่ทำแล้วต้องรันจริงและรายงานผลตรงๆ (อะไรผ่าน อะไรยังไม่ได้ทดสอบ) ข้อมูลเชน KUB อยู่ใน shared/chain.ts และเอกสารต้นฉบับ https://builder-hub-three.vercel.app/llms-full.txt

## สถานะตอนนี้
`contracts/contracts/FishCatch.sol` **เขียนแล้ว คอมไพล์ผ่าน istanbul** (ไม่มี PUSH0/MCOPY/TSTORE/BASEFEE, ~7.9 KB) **มีเทสต์ 12 ข้อผ่านทั้งหมด** (`cd contracts && pnpm install && pnpm test`, รันบนเชนจำลอง hardfork istanbul) มี **สคริปต์ deploy** (`scripts/deploy.js`) และ **deploy ขึ้น testnet แล้ว** (address และ deployBlock อยู่ใน `shared/addresses.json`) ยังไม่ได้ deploy mainnet **ตัวสุ่มเป็นตัวจำลอง (blockhash) ไม่ปลอดภัยพอสำหรับเงินจริง** รายละเอียดว่าอะไรทดสอบแล้ว/ยังไม่ได้ทดสอบอยู่ใน `contracts/NOTES.md`

## งานของคุณ เรียงลำดับ
| # | งาน | เสร็จเมื่อ | ถึงเวลา |
|---|---|---|---|
| A1 ✅ | (เสร็จแล้ว ใช้ pnpm: `cd contracts && pnpm install`) ตั้ง `contracts/` ให้รันได้: solc 0.8.24, OpenZeppelin 5.0.2, ethers (หรือ Hardhat 2 ตามเอกสาร ถ้าชอบ) และรัน `node tools/compile-check.js contracts` ผ่าน | ขึ้น OK ทุกสัญญา | 14:00 |
| A2 ✅ | (เสร็จแล้ว: `contracts/test/FishCatch.test.js` มี 12 เทสต์ ผ่านทั้งหมด) **เขียนเทสต์พฤติกรรม**: ตั๋วถูกต้อง → claim ได้, nonce ซ้ำ revert, ตั๋วหมดอายุ revert, ลายเซ็นผิดคน revert, `count` 0 หรือ >10 revert, `reveal` ก่อนครบ 2 บล็อก revert (`TooEarly`), `reveal` ซ้ำ revert, mint จำนวนถูกและเป็นของผู้เล่น, โอนปลาได้ | เทสต์ผ่านทั้งหมด | 14:30 |
| A3 ✅ | (เสร็จแล้ว `contracts/scripts/deploy.js` รัน `pnpm deploy` ต้องมี `contracts/.env`; ใช้ deploy testnet จริงสำเร็จแล้ว ยังไม่เคยรันกับ mainnet) สคริปต์ deploy ด้วย ethers v6: **legacy tx (type 0)**, `gasPrice` จาก `provider.getFeeData().gasPrice`, อ่าน `.env` (`DEPLOYER_KEY`, `TICKET_SIGNER_ADDRESS`, `RPC_URL`, `CHAIN_ID`) | deploy ได้ทั้ง testnet และ mainnet จากคำสั่งเดียว | 14:30 |
| A4 ✅ | (ได้ address จาก C แล้ว: `0x563E9bfABFf20Bc08a845226c9fFAdb7D0A99f3C`) **รับที่อยู่ของ ticket signer จาก C** (C เป็นคนสร้างกุญแจนี้และเก็บ private key ไว้ที่ Vercel เท่านั้น **ไม่มีการส่ง private key ให้ใคร**) นำที่อยู่ไปใส่ constructor ของ `FishCatch` กุญแจนี้ต้องคนละอันกับกุญแจ deployer ของคุณ ถ้าถึง 14:15 ยังไม่ได้ที่อยู่ ให้ทักถาม C | ได้ที่อยู่ | 14:15 |
| A5 ✅ | (เสร็จแล้ว: `0x558239e2ec4a454e2f8113194BB53F130920c4Ae` block 37437884) deploy `FishCatch` ขึ้น **testnet (25925)** เขียน address + deployBlock ลง `shared/addresses.json` และคัดลอก ABI ใหม่ไป `shared/FishCatch.abi.json` ประกาศในแชททีม | B, C เห็นค่าใน repo | **14:30** |
| A6 ❌ ยกเลิก | (A ตัดสินใจแล้ว **ไม่ทำ Durian** flow `claim`→`reveal` เดิมไม่เปลี่ยน ใช้ตัวสุ่มจำลอง และต้องบอกตรงๆ ในคำอธิบายส่งงาน ห้ามอ้างว่าใช้ Durian เหตุผลอยู่ใน `contracts/NOTES.md`) **ดึงชุด Durian Entropy** จากเอกสารต้นฉบับ (ส่วน Durian Entropy kit) ดาวน์โหลด SDK ตามที่เอกสารบอก **ห้าม commit SDK** ใส่ใน `.gitignore` (`contracts/entropy/`) แล้วสร้าง `FishCatchDurian.sol` (สืบทอด `FishCatch` เปลี่ยนวิธีสุ่มจาก `_randomSeed` เป็น `_roll(seed, CB_GAS)` / `_onRandomness`) ผู้เล่นต้องจ่ายค่าธรรมเนียม ~0.016 KUB ที่ cbGas 150,000 ตามเอกสาร ต้องออกแบบให้ `claim` รับ `msg.value` และคืนส่วนเกิน ถ้า flow ต่างจาก `claim`→`reveal` ให้แจ้ง B และ C **ทันที** เพราะกระทบ `claimFish` | คอมไพล์ผ่านและทดสอบได้บน mainnet (Durian ไม่มี testnet) | 15:15 |
| A7 | **15:30 freeze:** deploy mainnet ด้วย `FishCatch` เดิม (ไม่ใช้ Durian ตามการตัดสินใจของ A) เขียน `shared/addresses.json` ส่วน mainnet | ทีมเห็น address | 15:30 |
| A8 | verify สัญญาบน KubScan ถ้าทำได้ เก็บ tx hash ของ deploy/claim/reveal ส่งให้ C ลงฟอร์ม | C ได้ hash | 16:15 |

## กฎของคุณ
- ทุกครั้งก่อน deploy mainnet: `node tools/compile-check.js contracts` ต้องผ่าน (istanbul, ไม่มี opcode ต้องห้าม, ขนาด ≤ 24,576 ไบต์)
- ธุรกรรมทุกใบ legacy และอ่าน `gasPrice` สด
- ผ่าน testnet ≠ ผ่าน mainnet (testnet รับ PUSH0) เชื่อผลจากสคริปต์ตรวจ opcode ไม่ใช่การ deploy testnet
- ห้ามเปลี่ยนชื่อ/พารามิเตอร์ของ `claim`, `reveal`, event ใดๆ หลัง 14:30 โดยไม่แจ้ง B และ C (เว็บอ่าน event เหล่านี้)
- ไม่มี `tx.origin`, ไม่ใช้ `_safeMint`, ไม่ใช้ OpenZeppelin เกิน 5.0.2
- `KUB Wallet` ยังไม่ยืนยันว่า `_mint` ผ่านทุกกรณี: ทดสอบกับ KUB Wallet จริงให้เร็วที่สุดหลัง deploy testnet/mainnet (ที่ testnet ไม่รองรับ KUB Wallet ผ่าน WalletConnect ตามเอกสาร จึงต้องทดสอบจริงบน mainnet)

## ส่งมอบให้คนอื่น
| ให้ | อะไร | เมื่อไหร่ |
|---|---|---|
| C | address ของ `FishCatch` + deployBlock ใน `shared/addresses.json` | 14:30 |
| B | `shared/FishCatch.abi.json` (ใช้แค่ฟังก์ชัน/event ที่ระบุในสเปก) | 14:30 |
| C | tx hash ของ deploy/claim/reveal สำหรับฟอร์มส่งงาน | 16:15 |
| ทุกคน | บันทึก `contracts/NOTES.md`: อะไรทดสอบแล้ว/ไม่แน่ใจ + เครื่องมือ AI ที่ใช้ช่วย | ตลอดวัน |
