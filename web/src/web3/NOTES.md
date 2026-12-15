# NOTES (web/src/web3 & web/src/pages/Inventory)

## สถานะ (อัปเดตโดย C)

### สิ่งที่สร้างและผ่านการคอมไพล์แล้ว (C5–C8)
- `web/src/web3/mock.ts`: `mockWalletApi`, `mockFishApi`, `useMockWallet` (แยก address ต่อแท็บด้วย `sessionStorage`, `claimFish` หน่วง 3 ขั้น ~6 วินาที)
- `web/src/web3/chains.ts`: กำหนด `kubMainnet` (96) และ `kubTestnet` (25925), อ่าน `VITE_FISHCATCH_ADDRESS` / `VITE_DEPLOY_BLOCK` พร้อม fallback ไปอ่าน `shared/addresses.json` อัตโนมัติ, และ `explorerTxUrl` / `explorerAddressUrl`
- `web/src/web3/config.ts`: `wagmi@3.7.7` + `viem@2.57.3`, `pollingInterval: 12_000`, `http(url, { batch: true })` พร้อม mainnet fallback RPC (`rpc.kubchain.io`), เปิด EIP-6963 (`multiInjectedProviderDiscovery: true`), ครอบ `localStorage` ด้วย `try/catch`
- `web/src/web3/walletConnect.ts`: lazy-load `@walletconnect/ethereum-provider@2.25.0` เฉพาะตอนคลิก, ตั้ง `optionalChains: [96]`, `rpcMap`, `customStoragePrefix: "kubwallet"`, `showQrModal: false`, รองรับ deep link `kubwallet://wc?uri=...` (fallback `https://applink.kubwallet.com/wc?uri=...`) และล้าง `wc@2*` key เก่าตอน disconnect/สร้าง QR ใหม่
- `web/src/web3/WalletProvider.tsx`: `<WalletProvider>` + หน้าต่างเลือกกระเป๋า (EIP-6963 `com.kubwallet`, MetaMask/OKX/Rabby, KUB Wallet QR/มือถือ) + ใช้ `useConnection().chainId` (ค่า chain จริงของกระเป๋าใน wagmi v3) + `switchChain` รองรับ `4902` (`wallet_addEthereumChain`) + ไม่มี message signing
- `web/src/web3/fish.ts`: `claimFish` (`claim` legacy type-0 + `gasPrice` สด → รอ receipt อ่าน `CatchRequested` → รอ ≥ 2 บล็อกพร้อม backoff → `reveal` → อ่าน `FishCaught`), `loadFish` (จำกัด cache 12 วินาที, อ่าน `Transfer` log แบบแบ่งช่วงจาก `deployBlock` + อ่าน `ownerOf`/`fishOf`), `transferFish` (legacy `transferFrom` เพื่อรองรับ KUB Wallet smart account)
- `web/src/web3/errors.ts`: แปลง error `4001` เป็น `"คุณกดยกเลิกธุรกรรมในกระเป๋า"` และข้อความภาษาไทยที่เป็นมิตรสำหรับ error ของสัญญา/RPC
- `web/src/pages/Inventory.tsx`: หน้าคลังปลา NFT (สรุป 5 ระดับ, การ์ดปลา SVG + น้ำหนัก, ปุ่มรีเฟรชติด cooldown 12 วินาที, ฟอร์มโอนปลาให้เพื่อน + ลิงก์ KubScan)

### วิธีที่ B เชื่อมใช้งาน (plug-and-play)
1. ครอบแอปด้วย `<WalletProvider>` จาก `src/web3`
2. เรียก `const { wallet, fish, lastTx } = useWeb3()` (หรือ `useWalletApi()`, `useFishApi()`) — ตรงตาม `shared/web3-interface.ts` ทุกเมธอด
3. วาง `<Inventory onBack={() => ...} />` จาก `src/pages/Inventory` (หรือส่ง `wallet={mockWalletApi} fishApi={mockFishApi}` ตอนเทสต์โหมด mock)

### สิ่งที่ยังไม่ได้ทดสอบจริง (ต้องทดสอบหลัง A deploy)
- ทดสอบเชื่อม MetaMask และรัน `claimFish` / `loadFish` / `transferFish` จริงบน KUB Testnet (รอ A deploy และใส่ address ลง `shared/addresses.json`)
- ทดสอบเชื่อมและรับปลา (`_mint`) + โอนปลา (`transferFrom`) ด้วย **KUB Wallet บนมือถือจริงบน Mainnet (chain 96)** (KUB Wallet ไม่รองรับ testnet ผ่าน WalletConnect)
- ทดสอบ CSP / WalletConnect ผ่านโดเมน Vercel จริง (ต้องเพิ่มโดเมน Vercel ใน Reown Cloud)

### เครื่องมือ AI ที่ใช้ช่วย
- Google Antigravity (สร้างชั้น `web/src/web3/`, `web/src/pages/Inventory.tsx`, และตรวจสอบ type/build)
