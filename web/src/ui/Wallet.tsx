// Screen 02 · เชื่อม Wallet (design: L02_Wallet.dc.html). C's modal does the real wallet picking / QR.
import { useEffect, useRef } from 'react'
import { MOCK } from '../lib/api'
import { sfx } from '../game/audio'
import { shortAddr } from '../game/fish'
import { useSolana, CLUSTER } from '../solana'
import type { Game } from './useGame'
import Backdrop from './Backdrop'

const WALLETS = [
  { name: 'KUB Wallet', note: 'แนะนำ · เปิดในแอปหรือสแกน QR', color: '#8fcf6a', hot: true },
  { name: 'MetaMask', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#f2c14e' },
  { name: 'OKX Wallet', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#5fb4d9' },
  { name: 'Rabby', note: 'ตรวจพบอัตโนมัติถ้าติดตั้งไว้', color: '#c7a6e8' },
]

export default function Wallet({ game, onBack, onDone }: { game: Game; onBack: () => void; onDone: () => void }) {
  const { address, chainOk } = game
  const sol = useSolana()
  // continue by itself when the player has just finished connecting
  const hadAddress = useRef(address !== null)
  useEffect(() => {
    if (address && !hadAddress.current) onDone()
    hadAddress.current = address !== null
  }, [address, onDone])

  const chip = (on: boolean, text: string) => <span className={`chip${on ? ' on' : ''}`} style={{ cursor: 'default' }}>{text}</span>

  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onBack}>◀ กลับ</button>
        <h1 className="h">เชื่อม Wallet</h1>
        <span className="chip" style={{ cursor: 'default' }}>ไม่ต้องเซ็นข้อความ</span>
      </div>

      <div className="a col" style={{ left: 16, top: 64, width: 410, gap: 8 }}>
        <div className="tm">{MOCK ? 'โหมดทดลอง · กระเป๋าจำลอง' : 'วอลเล็ตที่ใช้ได้ (เลือกในหน้าต่างถัดไป)'}</div>
        {WALLETS.map((w) => (
          <div key={w.name} className="c row" style={{ gap: 10, padding: '6px 10px', minHeight: 52, borderColor: w.hot ? '#e0694f' : undefined }}>
            <span className="ic" style={{ background: w.color, width: 30, height: 30 }} />
            <span style={{ flex: 1, lineHeight: 1.2 }}><b style={{ fontSize: 17 }}>{w.name}</b><br /><span className="t">{w.note}</span></span>
            {w.hot && <span className="tag">แนะนำ</span>}
          </div>
        ))}
      </div>

      <div className="a c col" style={{ left: 446, top: 64, width: 382, height: 152, gap: 6 }}>
        <b style={{ fontSize: 17 }}>{address ? 'เชื่อมต่อแล้ว' : 'วิธีเชื่อม'}</b>
        {address ? (
          <>
            <div className="t" style={{ fontFamily: 'monospace', fontSize: 15 }}>{shortAddr(address)}</div>
            <div className="t">{chainOk ? 'อยู่บนเครือข่าย KUB ที่ถูกต้อง' : 'Wallet อยู่คนละเครือข่าย กดสลับเป็น KUB ด้านล่าง'}</div>
            <div style={{ flex: 1 }} />
            <button className="b m" style={{ minHeight: 44, fontSize: 15 }} onClick={() => { sfx.click(); void game.disconnect() }}>ตัดการเชื่อมต่อ</button>
          </>
        ) : (
          <>
            <div className="t">บนคอม: เลือก Wallet ที่ติดตั้งไว้ในเบราว์เซอร์ (ตรวจพบอัตโนมัติ)</div>
            <div className="t">บนมือถือ: เปิดแอป KUB Wallet แล้วสแกน QR (WalletConnect v2) หรือกดเปิดแอปโดยตรง</div>
            <div className="t">หน้าต่างเลือก Wallet และ QR จะขึ้นหลังกด "เชื่อมต่อ"</div>
            {game.walletError && <div role="alert" style={{ color: '#a3261d', fontSize: 14 }}>{game.walletError}</div>}
          </>
        )}
      </div>

      <div className="a c row" style={{ left: 446, top: 226, width: 382, gap: 10, padding: '4px 10px', minHeight: 48, boxSizing: 'border-box' }}>
        <span className="ic" style={{ background: '#c7a6e8', width: 28, height: 28 }} />
        <span style={{ flex: 1, lineHeight: 1.15 }}>
          <b style={{ fontSize: 15 }}>Solana (โบนัส) · {CLUSTER}</b><br />
          <span className="t" style={{ fontSize: 12, fontFamily: sol.address ? 'monospace' : undefined }}>
            {sol.address ? shortAddr(sol.address) : sol.error ?? (sol.available ? 'บันทึกผลรอบเป็นหลักฐานบน Solana' : 'ติดตั้ง Phantom หรือ Solflare ก่อน')}
          </span>
        </span>
        {sol.address
          ? <button className="chip" style={{ minHeight: 36 }} onClick={() => { sfx.click(); void sol.disconnect() }}>ตัด</button>
          : <button className="chip on" style={{ minHeight: 36 }} disabled={sol.busy || !sol.available} onClick={() => { sfx.click(); sol.connect().catch(() => {}) }}>{sol.busy ? '...' : 'เชื่อม Solana'}</button>}
      </div>
      <div className="a row" style={{ left: 446, top: 288, width: 382, gap: 6, flexWrap: 'wrap' }}>
        {chip(!!address, `1 เชื่อม ${address ? '✓' : ''}`)}
        {chip(!!address && chainOk, `2 สลับเป็น KUB ${address && chainOk ? '✓' : ''}`)}
        {chip(!!address && chainOk, '3 พร้อม')}
      </div>
      <div className="a tm" style={{ left: 16, bottom: 14, width: 410 }}>Wallet จะเด้งเฉพาะตอนรับปลาและโอนปลา</div>
      <div className="a" style={{ left: 446, right: 16, bottom: 14 }}>
        {!address ? <button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); game.connect() }}>เชื่อมต่อ</button>
          : !chainOk ? <button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); void game.switchChain() }}>สลับเป็น KUB</button>
          : <button className="b g" style={{ width: '100%' }} onClick={() => { sfx.click(); onDone() }}>ไปต่อ</button>}
      </div>
    </>
  )
}
