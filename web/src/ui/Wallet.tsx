// Screen 02 · เชื่อม Wallet (design: L02_Wallet.dc.html), with a chain choice: KUB Chain (main) or Solana (bonus).
// KUB is needed to play and claim fish (rooms, tickets and the NFT contract are on KUB); Solana is an optional extra record.
// C's modal does the real KUB wallet picking / QR.
import { useEffect, useRef, useState } from 'react'
import { MOCK } from '../lib/api'
import { sfx } from '../game/audio'
import { shortAddr } from '../game/fish'
import { useSolana, CLUSTER } from '../solana'
import type { Game } from './useGame'
import Backdrop from './Backdrop'

const KUB_WALLETS = [
  { name: 'KUB Wallet', note: 'แนะนำ · เปิดในแอปหรือสแกน QR', color: '#8fcf6a', hot: true },
  { name: 'MetaMask', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#f2c14e' },
  { name: 'OKX Wallet', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#5fb4d9' },
  { name: 'Rabby', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#c7a6e8' },
]
const SOL_WALLETS = [
  { name: 'Phantom', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#c7a6e8' },
  { name: 'Solflare', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#f2c14e' },
]

type Chain = 'kub' | 'sol'

export default function Wallet({ game, onBack, onDone }: { game: Game; onBack: () => void; onDone: () => void }) {
  const { address, chainOk } = game
  const sol = useSolana()
  const [chain, setChain] = useState<Chain>('kub')

  // continue by itself when KUB has just been connected (the game needs it to play)
  const hadAddress = useRef(address !== null)
  useEffect(() => {
    if (address && !hadAddress.current) onDone()
    hadAddress.current = address !== null
  }, [address, onDone])

  const chip = (on: boolean, text: string) => <span className={`chip${on ? ' on' : ''}`} style={{ cursor: 'default' }}>{text}</span>
  const tab = (id: Chain, label: string, ok: boolean) => (
    <button className={`chip${chain === id ? ' on' : ''}`} aria-pressed={chain === id} style={{ minHeight: 38, flex: 1, justifyContent: 'center', fontSize: 15 }}
      onClick={() => { sfx.click(); setChain(id) }}>
      {label}{ok ? ' ✓' : ''}
    </button>
  )

  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onBack}>◀ กลับ</button>
        <h1 className="h">เชื่อม Wallet</h1>
        <span className="chip" style={{ cursor: 'default' }}>ไม่ต้องเซ็นข้อความ</span>
      </div>

      <div className="a row" style={{ left: 16, right: 16, top: 58, gap: 8 }}>
        {tab('kub', 'KUB Chain · หลัก (ใช้เล่นและรับปลา)', !!address)}
        {tab('sol', `Solana · โบนัส (${CLUSTER})`, !!sol.address)}
      </div>

      {chain === 'kub' ? (
        <>
          <div className="a col" style={{ left: 16, top: 104, width: 410, gap: 6 }}>
            <div className="tm">{MOCK ? 'โหมดทดลอง · กระเป๋าจำลอง' : 'วอลเล็ตที่ใช้ได้ (เลือกในหน้าต่างถัดไป)'}</div>
            {KUB_WALLETS.map((w) => (
              <div key={w.name} className="c row" style={{ gap: 10, padding: '4px 10px', minHeight: 46, borderColor: w.hot ? '#e0694f' : undefined }}>
                <span className="ic" style={{ background: w.color, width: 28, height: 28 }} />
                <span style={{ flex: 1, lineHeight: 1.15 }}><b style={{ fontSize: 16 }}>{w.name}</b><br /><span className="t">{w.note}</span></span>
                {w.hot && <span className="tag">แนะนำ</span>}
              </div>
            ))}
          </div>

          <div className="a c col" style={{ left: 446, top: 104, width: 382, height: 158, gap: 6 }}>
            <b style={{ fontSize: 17 }}>{address ? 'เชื่อมต่อแล้ว' : 'วิธีเชื่อม'}</b>
            {address ? (
              <>
                <div className="t" style={{ fontFamily: 'monospace', fontSize: 15 }}>{shortAddr(address)}</div>
                <div className="t">{chainOk ? 'อยู่บนเครือข่าย KUB ที่ถูกต้อง' : 'Wallet อยู่คนละเครือข่าย กดสลับเป็น KUB ด้านล่าง'}</div>
                <div style={{ flex: 1 }} />
                <button className="b m" style={{ minHeight: 36, fontSize: 14 }} onClick={() => { sfx.click(); void game.disconnect() }}>ตัดการเชื่อมต่อ</button>
              </>
            ) : (
              <>
                <div className="t">บนคอม: เลือก Wallet ที่ติดตั้งไว้ในเบราว์เซอร์ (ตรวจพบอัตโนมัติ)</div>
                <div className="t">บนมือถือ: เปิดแอป KUB Wallet แล้วสแกน QR (WalletConnect v2) หรือกดเปิดแอปโดยตรง</div>
                {game.walletError && <div role="alert" style={{ color: '#a3261d', fontSize: 14 }}>{game.walletError}</div>}
              </>
            )}
          </div>

          <div className="a row" style={{ left: 446, top: 272, width: 382, gap: 6, flexWrap: 'wrap' }}>
            {chip(!!address, `1 เชื่อม ${address ? '✓' : ''}`)}
            {chip(!!address && chainOk, `2 สลับเป็น KUB ${address && chainOk ? '✓' : ''}`)}
            {chip(!!address && chainOk, '3 พร้อม')}
          </div>
          <div className="a tm" style={{ left: 16, bottom: 14, width: 410 }}>Wallet จะเด้งเฉพาะตอนรับปลาและโอนปลา</div>
          <div className="a" style={{ left: 446, right: 16, bottom: 14 }}>
            {!address ? <button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); game.connect() }}>เชื่อมต่อ KUB</button>
              : !chainOk ? <button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); void game.switchChain() }}>สลับเป็น KUB</button>
              : <button className="b g" style={{ width: '100%' }} onClick={() => { sfx.click(); onDone() }}>ไปต่อ</button>}
          </div>
        </>
      ) : (
        <>
          <div className="a col" style={{ left: 16, top: 104, width: 410, gap: 6 }}>
            <div className="tm">{sol.available ? 'ตรวจพบ Wallet Solana ในเบราว์เซอร์' : 'ยังไม่พบ Wallet Solana ในเบราว์เซอร์นี้'}</div>
            {SOL_WALLETS.map((w) => (
              <div key={w.name} className="c row" style={{ gap: 10, padding: '4px 10px', minHeight: 46 }}>
                <span className="ic" style={{ background: w.color, width: 28, height: 28 }} />
                <span style={{ flex: 1, lineHeight: 1.15 }}><b style={{ fontSize: 16 }}>{w.name}</b><br /><span className="t">{w.note}</span></span>
              </div>
            ))}
            <div className="c" style={{ background: '#f4dcb4', padding: '6px 10px' }}>
              <b style={{ fontSize: 14 }}>Solana เป็นตัวเสริม</b>
              <div className="t" style={{ fontSize: 12 }}>ห้อง ปลา NFT และการรับปลาอยู่บน KUB Chain ต้องเชื่อม KUB เพื่อเล่น</div>
            </div>
          </div>

          <div className="a c col" style={{ left: 446, top: 104, width: 382, height: 158, gap: 6 }}>
            <b style={{ fontSize: 17 }}>{sol.address ? 'เชื่อม Solana แล้ว' : 'ทำอะไรได้บ้าง'}</b>
            {sol.address ? (
              <>
                <div className="t" style={{ fontFamily: 'monospace', fontSize: 15 }}>{shortAddr(sol.address)}</div>
                <div className="t">เครือข่าย {CLUSTER} · หลังจบรอบกด "บันทึกผลรอบบน Solana" ได้</div>
                <div style={{ flex: 1 }} />
                <button className="b m" style={{ minHeight: 36, fontSize: 14 }} onClick={() => { sfx.click(); void sol.disconnect() }}>ตัดการเชื่อมต่อ</button>
              </>
            ) : (
              <>
                <div className="t">บันทึกผลรอบของคุณเป็นหลักฐานบน Solana (ธุรกรรม Memo ค่าธรรมเนียมต่ำมาก)</div>
                <div className="t">{CLUSTER === 'devnet' ? 'ตอนนี้ใช้ devnet ขอ SOL ฟรีที่ faucet.solana.com' : `เครือข่าย ${CLUSTER}`}</div>
                {sol.error && <div role="alert" style={{ color: '#a3261d', fontSize: 14 }}>{sol.error}</div>}
              </>
            )}
          </div>

          <div className="a" style={{ left: 446, right: 16, bottom: 14 }}>
            {!sol.address
              ? <button className="b" style={{ width: '100%' }} disabled={sol.busy || !sol.available} onClick={() => { sfx.click(); sol.connect().catch(() => {}) }}>{sol.busy ? 'กำลังเชื่อม...' : sol.available ? 'เชื่อมต่อ Solana' : 'ติดตั้ง Phantom หรือ Solflare ก่อน'}</button>
              : address
                ? <button className="b g" style={{ width: '100%' }} onClick={() => { sfx.click(); onDone() }}>ไปต่อ</button>
                : <button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); setChain('kub') }}>ไปเชื่อม KUB เพื่อเล่น</button>}
          </div>
          <div className="a tm" style={{ left: 16, bottom: 14, width: 410 }}>เชื่อมได้ทั้งสองเครือข่ายพร้อมกัน</div>
        </>
      )}
    </>
  )
}
