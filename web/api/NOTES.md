# NOTES (web/api)

## สถานะ (อัปเดตโดย C)

### สิ่งที่สร้างและทดสอบจริงแล้ว
- `web/api/_lib/store.ts`: รองรับทั้ง `memory` (ค่าเริ่มต้น local dev) และ `redis` REST (รองรับชื่อ env `REDIS_REST_*`, `UPSTASH_REDIS_REST_*`, `KV_REST_API_*` อัตโนมัติ)
- `web/api/_data/puzzles.json`: โจทย์ภาษาไทย 70 ข้อ (เลข 35 + ปริศนา/ความรู้รอบตัวไม่กำกวม 35) ตรวจด้วยสคริปต์แล้วว่า ID ไม่ซ้ำ ตัวเลือก 4 ข้อไม่ซ้ำ และคำตอบเลขถูกต้องทุกข้อ
- 7 endpoints ตาม `shared/api-types.ts`:
  - `POST /api/room/create` (รองรับ `solo: true` เริ่มทันที)
  - `POST /api/room/join` (idempotent rejoin, สูงสุด 4 คน, เฉพาะสถานะ `lobby`)
  - `POST /api/room/start` (เฉพาะ host)
  - `GET /api/room/state?code=ABCD` (เรียงตาม catches desc, lastCatchAt asc, auto-finish เมื่อ `now > endsAt`)
  - `POST /api/puzzle/new` (ไม่ส่ง `answerIndex`, ไม่ซ้ำข้อล่าสุดของผู้เล่น, HMAC-SHA256 token)
  - `POST /api/puzzle/answer` (single-use ผ่าน `setNx`, เผื่อเวลาเครือข่าย 1,500 ms, cap ที่ `MAX_CATCHES=10`)
  - `POST /api/ticket` (ออกได้เมื่อ `finished` และ `catches >= 1`, idempotent คืนใบเดิมถ้ายังไม่หมดอายุ, เซ็นด้วย ethers v6 ตรงสูตร `FishCatch.sol`)
- `web/dev-server.ts` (`npm --prefix web run api`, พอร์ตเริ่มต้น `3001`): รัน handler ชุดเดียวกับ Vercel, เปิด CORS และโหลด `.env` อัตโนมัติ
- ทดสอบ E2E ผ่าน live HTTP + ตรวจ ECDSA signature recovery ตรงกับ `TICKET_SIGNER_ADDRESS` (`0x563E9bfABFf20Bc08a845226c9fFAdb7D0A99f3C`) แล้ว

### สิ่งที่ยังไม่ได้ทดสอบ (ต้องทดสอบต่อ)
- Backend `redis` REST บน Vercel/Upstash จริง (ยังทดสอบเฉพาะ `memory` store ในเครื่อง)
- การ deploy จริงบน Vercel Serverless Functions (`web/api/**/*.ts`)
- การส่งตั๋วที่เซ็นแล้วไปเรียก `FishCatch.claim()` บน KUB Testnet / Mainnet จริง (รอ A deploy contract และอัปเดต `shared/addresses.json`)

### หมายเหตุสำหรับ B (ฝั่งหน้าเว็บ)
- รันเซิร์ฟเวอร์ API ในเครื่องด้วย `cd web && npm run api` (ฟังที่ `http://localhost:3001`)
- ถ้าเรียก `/api/...` แบบ relative path ใน Vite ให้เพิ่ม `server: { proxy: { '/api': 'http://localhost:3001' } }` ใน `web/vite.config.ts` (หรือเรียก `http://localhost:3001/api/...` ตรงๆ ก็ได้เพราะเปิด CORS ไว้แล้ว)

### เครื่องมือ AI ที่ใช้ช่วย
- Google Antigravity (เขียนโครงสร้าง API, store, สคริปต์ตรวจ puzzle 70 ข้อ, dev-server, และการทดสอบ E2E + ECDSA)
