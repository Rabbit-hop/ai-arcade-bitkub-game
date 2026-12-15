# ใบงาน C — API, กระเป๋า/เชน, Deploy และการส่งงาน

**ให้ AI ของคุณอ่านก่อน:** `docs/00-MASTER-SPEC.md` (ทั้งไฟล์) แล้วไฟล์นี้ แล้ว `shared/api-types.ts`, `shared/web3-interface.ts`, `shared/chain.ts`
**โฟลเดอร์ของคุณ:** `web/api/`, `web/dev-server.ts`, `web/src/web3/`, `web/src/pages/Inventory`, และเรื่องส่งงานทั้งหมด

## คัดลอกข้อความนี้ให้ AI ของคุณ
> คุณคือผู้ช่วยของ C ในทีม KUB Cast อ่าน docs/00-MASTER-SPEC.md, docs/03-brief-C-api-wallet-submit.md, shared/api-types.ts, shared/web3-interface.ts และ shared/chain.ts ก่อน ทำเฉพาะ web/api/, web/dev-server.ts, web/src/web3/ และ web/src/pages/Inventory ห้ามแก้ shared/api-types.ts โดยไม่แจ้ง B ผู้เล่นต้องไม่เซ็นข้อความ มีแค่ธุรกรรม ทุกธุรกรรมต้อง legacy type 0 และอ่าน gasPrice สดจากเชน ข้อมูลเชน KUB ดูเอกสารต้นฉบับ https://builder-hub-three.vercel.app/llms-full.txt (ส่วน KUB Wallet connect และ tougue-wallet-kit) ทุกอย่างต้องรันจริงก่อนรายงาน

## สถานะตอนนี้
ยังไม่มีโค้ดของส่วนนี้ สัญญา `FishCatch` มีแล้ว (A เป็นเจ้าของ) ดู ABI ใน `shared/FishCatch.abi.json`

## สิ่งที่ต้องทำก่อนทุกอย่าง (ทำพร้อมกัน ~15 นาที)
1. **สร้าง GitHub repo แบบ public** `kub-cast` ใส่โครงโฟลเดอร์ตามสเปก ข้อ 6 + `.gitignore` (`node_modules`, `.env`, `.env.*` ยกเว้น `.env.example`, `contracts/entropy/`, `web/src/lib/durian-entropy.*`, `artifacts/`) เชิญ A และ B
2. **สมัคร Vercel** (ล็อกอินด้วย GitHub) และ import repo ยังไม่ต้อง deploy เสร็จ แค่เตรียมไว้ **เช็คว่าเพิ่มที่เก็บ KV/Redis ได้ไหม** (Storage / Marketplace ชนิด Redis หรือ KV ระดับฟรี) จดชื่อตัวแปร env ที่ได้
3. **สมัคร Reown Cloud** (cloud.reown.com) ได้ Project ID สำหรับ WalletConnect ใส่โดเมนที่อนุญาตเมื่อมีลิงก์ Vercel (และ `http://localhost:5173`)
4. **สมัคร KUB Developer Center** (developers.kubchain.com) สร้างโปรเจกต์ จดลิงก์
5. **สร้างกุญแจ "ticket signer" ใหม่** (กระเป๋าใหม่ ไม่ใช้ซ้ำกับของ A หรือกระเป๋าส่วนตัว) เก็บ private key ไว้ใน env ของ Vercel/ไฟล์ `.env` ในเครื่องคุณเท่านั้น (ห้ามลง repo/แชท) แล้ว **ส่งเฉพาะ "ที่อยู่" ให้ A ภายใน 14:00** เพื่อใส่ใน constructor ของสัญญา กุญแจนี้ไม่ต้องมี KUB

## งานของคุณ เรียงลำดับ
| # | งาน | เสร็จเมื่อ | ถึงเวลา |
|---|---|---|---|
| C1 | โครง repo + `web/` (Vite + React + TS) push ถึง `main` (ตกลงกับ B ว่าใครตั้ง) | A และ B clone ได้ | 13:55 |
| C2 | **ที่เก็บ (store)**: `web/api/_lib/store.ts` อินเทอร์เฟซเดียว (get/set/incr/ลิสต์) มี 2 ตัว: **memory** (ค่าเริ่มต้นสำหรับ dev ไม่ต้องมีบัญชีใดๆ) และ **Redis/KV REST** (ใช้เมื่อมี env) | สลับด้วย env ได้ | 14:00 |
| C3 | **ชุด puzzle**: ให้ AI สร้าง `web/api/_data/puzzles.json` อย่างน้อย **60 ข้อ** ภาษาไทย (ครึ่งเลขง่ายๆ ที่ตอบได้ใน 5–8 วินาที ครึ่งปริศนาสั้น) รูปแบบ `{id, kind, question, options:[4], answerIndex}` **ตรวจให้มีคำตอบถูกเพียงข้อเดียว ไม่กำกวม** ไฟล์นี้อยู่ฝั่ง server เท่านั้น ห้ามส่งไปเว็บ | ตรวจโดยสคริปต์ผ่าน | 14:10 |
| C4 | **API** ใน `web/api/` ตาม `shared/api-types.ts` ทุก endpoint (ดูรายละเอียดด้านล่าง) + `web/dev-server.ts` รัน handler เดียวกันในเครื่อง (`npm run api`) | B เรียกจาก `localhost` ได้ครบ | 14:10 |
| C5 | **`web3/mock.ts`**: ใช้งาน `WalletApi` และ `FishApi` แบบปลอม (คืนปลาสุ่ม หน่วงเวลา ~6 วินาที) ให้ B ทำ UI ได้ | B เรียกได้ | 14:10 |
| C6 | **กระเป๋าจริง** (`web3/`): wagmi + viem (เวอร์ชันตามชุดเอกสาร: wagmi 3.7.7, viem 2.57.3, TanStack Query 5.104.1) รายการกระเป๋า EIP-6963, ระบุ KUB Wallet ด้วย `rdns`, WalletConnect (KUB Wallet QR) ตั้ง `pollingInterval: 12_000`, `http(url,{batch:true})`, ตรวจ/สลับ chain | เชื่อมด้วย MetaMask ได้ | 14:45 |
| C7 | **`claimFish`**: ตามสเปก ส่ง `claim(count,nonce,expiry,sig)` แบบ **legacy** + `gasPrice` สด → รอ receipt → อ่าน `requestId` จาก event `CatchRequested` → รอ ≥ 2 บล็อก (ตรวจทุก ~3 วินาที แต่ไม่ยิงเร็วเกินไป) → `reveal(requestId)` → อ่าน event `FishCaught` คืนรายการปลา รองรับ error 4001 ด้วยข้อความ "คุณกดยกเลิก" | รับปลาจริงบน testnet ได้ | 15:15 |
| C8 | **`loadFish` และ `transferFish` + หน้า Inventory**: อ่านปลาจาก event (`FishCaught`/`Transfer`) ตั้งแต่ `deployBlock` ช่วงที่แคบ ไม่ poll เร็วกว่า 12 วินาที; โอนด้วย `transferFrom` แบบ legacy | โอนให้เพื่อนได้ | 15:15 |
| C9 | **Deploy Vercel**: ตั้ง env (ดูรายการด้านล่าง) ได้ลิงก์จริง เพิ่มโดเมนใน Reown และตรวจ CSP (`wss://relay.walletconnect.org` ใน `connect-src`, `https://verify.walletconnect.org` ใน `frame-src` ถ้ามี CSP) | ลิงก์เล่นได้บนมือถือ | 15:15 |
| C10 | หลัง A deploy **mainnet** (15:30): เปลี่ยน env เป็น mainnet และทดสอบเต็มรอบด้วย **KUB Wallet บนมือถือจริง** | tx จริงผ่าน | 16:15 |
| C11 | **ชุดส่งงาน**: README (วิธีรัน, address, AI ช่วยส่วนไหน), วิดีโอเดโม < 3 นาที (อัดสำรองด้วย), ภาพปก 16:9, รวบรวม tx hash จาก A, ลิงก์ทั้งหมด ตามสเปก ข้อ 8 | ฟอร์มกรอกครบ **ส่งก่อน 17:25** | 17:25 |

## รายละเอียด API (server)
Endpoint ทั้งหมดตาม `shared/api-types.ts` (JSON, พารามิเตอร์ `player` เป็น address ตัวพิมพ์เล็ก)

- `POST /api/room/create` → สร้างรหัส 4 ตัว (A–Z และ 2–9 ไม่มี 0/O/1/I) ที่ไม่ซ้ำ; `solo:true` → ห้องที่มี 1 คนและเริ่มทันที (`status:"playing"`, `endsAt = now + ROUND_MS`)
- `POST /api/room/join` → ได้สูงสุด `MAX_PLAYERS` คน เข้าห้องที่ `lobby` เท่านั้น
- `POST /api/room/start` → เฉพาะ host, ตั้ง `startsAt = now`, `endsAt = now + ROUND_MS`, `status:"playing"`
- `GET /api/room/state?code=` → คืน `RoomState` (เรียงตามปลา มาก→น้อย แล้ว `lastCatchAt` น้อย→มาก) เมื่อ `now > endsAt` ให้ถือเป็น `finished`
- `POST /api/puzzle/new` → สุ่ม puzzle (ไม่ซ้ำข้อที่ผู้เล่นเพิ่งเจอ) ส่ง `question`+`options` **ไม่ส่ง `answerIndex`** คืน `token` = `base64url(payload).HMAC-SHA256(PUZZLE_SECRET)` โดย payload มี `{pid, player, roomCode, iat}`
- `POST /api/puzzle/answer` → ตรวจ HMAC, ตรวจ `player`/`roomCode` ตรงกับใน token, **ใช้ได้ครั้งเดียว** (เก็บ `used:{pid+iat}` ใน store), `inTime = now - iat <= PUZZLE_TIME_MS + 1500` นับปลา (`caught`) เมื่อ `correct && inTime && room playing (now <= endsAt + 1500) && catches < MAX_CATCHES` อัปเดต `catches` และ `lastCatchAt`
- `POST /api/ticket` → ต้อง `finished` และ `catches >= 1` สร้างตั๋ว **ครั้งเดียวต่อ (ห้อง, ผู้เล่น)** แล้วเก็บไว้: `count = catches`, `nonce` = สุ่ม 128 บิต (สตริงทศนิยม), `expiry = nowSeconds + 3600` เซ็น: `hash = keccak256(abi.encode(chainId, contractAddress, player, count, nonce, expiry))` แล้ว `signer.signMessage(getBytes(hash))` (ethers v6) ขอซ้ำ → คืนใบเดิมจนกว่าจะหมดอายุ
- ข้อผิดพลาด: คืน `{error}` พร้อม HTTP code ที่เหมาะสม (400 ข้อมูลผิด, 404 ไม่พบห้อง, 409 สถานะไม่ถูก)

## รายการ env (ห้าม commit จริง ใส่ใน `.env.example` เฉพาะชื่อ)
```
CHAIN_ID=25925            # 96 สำหรับ mainnet
FISHCATCH_ADDRESS=0x...   # จาก shared/addresses.json
TICKET_SIGNER_PRIVATE_KEY=0x...   # C สร้างเอง เก็บใน env เท่านั้น ไม่ส่งให้ใคร
PUZZLE_SECRET=<สุ่มยาว ๆ>
STORE=memory|redis
REDIS_REST_URL=... REDIS_REST_TOKEN=...   # ใช้ชื่อตามที่ Vercel Storage ให้มา
VITE_CHAIN_ID=25925
VITE_FISHCATCH_ADDRESS=0x...
VITE_DEPLOY_BLOCK=...
VITE_REOWN_PROJECT_ID=...
VITE_MOCK_API=0
```

## กฎของคุณ
- ผู้เล่น **ไม่เซ็นข้อความ** (KUB Wallet = ERC-1271) ที่เซ็นมีแค่ server ด้วยกุญแจ EOA
- ทุกธุรกรรม legacy + `gasPrice` สด + อย่ายิง RPC ถี่
- ถ้า KV เปิดไม่ได้ภายใน 14:30 ให้แจ้งทีมทันที ทางถอยอยู่ในสเปก ข้อ 7
- ต้องทดสอบ `_mint` กับ KUB Wallet จริงให้เร็วที่สุด และแจ้ง A ถ้ามีปัญหา
- สัญญาของ A เปลี่ยน event/ฟังก์ชันหลัง 14:30 ต้องได้รับแจ้งก่อน

## ส่งมอบให้คนอื่น
| ให้ | อะไร | เมื่อไหร่ |
|---|---|---|
| B | `web3/mock.ts`, API ที่รันใน dev-server | 14:10 |
| A | **ที่อยู่** ของ ticket signer (ไม่ใช่ private key) | 14:00 |
| ทุกคน | ลิงก์ Vercel, Reown Project ID (ถ้าจำเป็น), ลิงก์ Developer Center | ทันทีที่ได้ |
| ทุกคน | `web/api/NOTES.md`: อะไรยังไม่ได้ทดสอบ + เครื่องมือ AI ที่ใช้ช่วย | ตลอดวัน |
