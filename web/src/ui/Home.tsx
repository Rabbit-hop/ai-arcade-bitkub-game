// Screen 01 · หน้าแรก (design: Main.dc.html)
import { useEffect, useRef, useState } from 'react'
import { createRoom } from '../lib/api'
import { playerName } from './session'
import { unlockAudio, sfx } from '../game/audio'
import { shortAddr } from '../game/fish'
import HomeScene from './scenes/HomeScene'

interface Props {
  onSolo: (code: string) => void
  onRoom: (mode: 'create' | 'join') => void
  onWallet: (thenSolo?: boolean) => void
  /** player already chose "solo" before being sent to connect a wallet: start it now */
  autoSolo?: boolean
  onCollection: () => void
  /** wallet address (lower-case) or null: required before any room action */
  address: string | null
}

export default function Home({ onSolo, onRoom, onWallet, onCollection, autoSolo, address }: Props) {
  const [picking, setPicking] = useState(!!autoSolo)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function solo() {
    unlockAudio()
    sfx.click()
    if (!address) return onWallet(true)
    setBusy(true)
    setErr(null)
    try {
      const { code } = await createRoom({ player: address!, name: playerName(), solo: true })
      onSolo(code)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
      setBusy(false)
    }
  }

  const auto = useRef(false)
  useEffect(() => {
    if (autoSolo && address && !auto.current) {
      auto.current = true
      void solo()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSolo, address])

  return (
    <>
      <HomeScene />
      <div className="a d" style={{ left: 24, top: 24, width: 360, height: 342, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: 54, lineHeight: 1, color: '#f2c14e', textShadow: '0 4px 0 #3a2216', fontWeight: 600 }}>KUB CAST</h1>
        <div style={{ fontSize: 17 }}>ตกปลา แก้ปริศนา แข่งกับเพื่อน</div>
        {!picking ? (
          <button className="b" style={{ minHeight: 56, fontSize: 22 }} onClick={() => { unlockAudio(); sfx.click(); setPicking(true) }}>เริ่มเกม</button>
        ) : (
          <>
            <div className="tm">เลือกโหมดเล่น</div>
            <button className="b" style={{ minHeight: 56, fontSize: 20 }} disabled={busy} onClick={solo}>
              {busy ? 'กำลังเตรียมห้อง...' : 'เล่นคนเดียว'}
            </button>
            <button className="b g" style={{ minHeight: 56, fontSize: 20 }} disabled={busy} onClick={() => { sfx.click(); onRoom('create') }}>
              เล่นหลายคน · สร้าง/เข้าห้อง
            </button>
            <button className="chip" style={{ alignSelf: 'flex-start' }} onClick={() => { sfx.click(); setPicking(false) }}>◀ กลับ</button>
          </>
        )}
        {err ? <div style={{ fontSize: 14, color: '#ffb4a2' }} role="alert">{err} · ลองกดอีกครั้ง</div>
          : <div className="tm">{address ? 'เชื่อม Wallet แล้ว พร้อมเล่น' : 'ต้องเชื่อม Wallet ก่อนสร้างห้องหรือเล่น (ไม่ต้องเซ็นข้อความ)'}</div>}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">2–4 คน</span><span className="chip">รอบละ 3 นาที</span><span className="chip">KUB Mainnet</span>
        </div>
      </div>
      {address && <button className="a chip" style={{ right: 16, top: 66, minHeight: 44, padding: '4px 14px' }} onClick={() => { sfx.click(); onCollection() }}>คลังปลา</button>}
      <button className="a chip" style={{ right: 16, top: 14, minHeight: 44, padding: '4px 14px' }} onClick={() => onWallet()}>
        {address ? shortAddr(address) : 'เชื่อม Wallet'}
      </button>
    </>
  )
}
