// Screen 01 · หน้าแรก (design: Main.dc.html)
import { useState } from 'react'
import { createRoom } from '../lib/api'
import { guestAddress, playerName } from './session'
import { unlockAudio, sfx } from '../game/audio'
import HomeScene from './scenes/HomeScene'

interface Props {
  onSolo: (code: string) => void
  onRoom: (mode: 'create' | 'join') => void
  onWallet: () => void
  walletLabel?: string
}

export default function Home({ onSolo, onRoom, onWallet, walletLabel }: Props) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function solo() {
    unlockAudio()
    sfx.click()
    setBusy(true)
    setErr(null)
    try {
      const { code } = await createRoom({ player: guestAddress(), name: playerName(), solo: true })
      onSolo(code)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
      setBusy(false)
    }
  }

  return (
    <>
      <HomeScene />
      <div className="a d" style={{ left: 24, top: 24, width: 360, height: 342, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: 54, lineHeight: 1, color: '#f2c14e', textShadow: '0 4px 0 #3a2216', fontWeight: 600 }}>KUB CAST</h1>
        <div style={{ fontSize: 17 }}>ตกปลา แก้ปริศนา แข่งกับเพื่อน</div>
        <button className="b" style={{ minHeight: 56, fontSize: 22 }} disabled={busy} onClick={solo}>
          {busy ? 'กำลังเตรียมห้อง...' : 'เล่นคนเดียว · เริ่มเลย'}
        </button>
        <div className="row">
          <button className="b m" style={{ flex: 1, fontSize: 16 }} onClick={() => { unlockAudio(); sfx.click(); onRoom('create') }}>สร้างห้อง</button>
          <button className="b m" style={{ flex: 1, fontSize: 16 }} onClick={() => { unlockAudio(); sfx.click(); onRoom('join') }}>เข้าห้อง</button>
        </div>
        {err ? <div style={{ fontSize: 14, color: '#ffb4a2' }} role="alert">{err} · ลองกดอีกครั้ง</div>
          : <div className="tm">ยังไม่ต้องต่อ Wallet ต่อตอนรับปลาก็ได้</div>}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="chip">2–4 คน</span><span className="chip">รอบละ 3 นาที</span><span className="chip">KUB Mainnet</span>
        </div>
      </div>
      <button className="a chip" style={{ right: 16, top: 14, minHeight: 44, padding: '4px 14px' }} onClick={onWallet}>
        {walletLabel ?? 'ต่อ Wallet'}
      </button>
    </>
  )
}
