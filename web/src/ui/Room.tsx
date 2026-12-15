// Screen 03 · สร้าง/เข้าห้อง (design: L03_Room.dc.html)
import { useState } from 'react'
import { createRoom, joinRoom } from '../lib/api'
import { playerName } from './session'
import { shortAddr } from '../game/fish'
import { sfx } from '../game/audio'
import RoomScene from './scenes/RoomScene'

const CODE_RE = /^[A-HJ-NP-Z2-9]{4}$/ // A-Z and 2-9 without 0/O/1/I (matches the server)
const clean = (v: string) => v.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 4)

interface Props {
  initialCode?: string
  address: string | null
  onNeedWallet: () => void
  onBack: () => void
  onEnter: (code: string, solo: boolean, size: number) => void
}

export default function Room({ initialCode = '', address, onNeedWallet, onBack, onEnter }: Props) {
  const [players, setPlayers] = useState(2) // target room size, 2..4 (the server only enforces the max of 4)
  const [code, setCode] = useState(clean(initialCode))
  const [busy, setBusy] = useState<'create' | 'join' | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function create() {
    sfx.click()
    if (!address) return onNeedWallet()
    setBusy('create')
    setErr(null)
    try {
      const { code } = await createRoom({ player: address!, name: playerName(), solo: false })
      onEnter(code, false, players)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'สร้างห้องไม่ได้')
      setBusy(null)
    }
  }

  async function join() {
    sfx.click()
    if (!address) return onNeedWallet()
    setBusy('join')
    setErr(null)
    try {
      await joinRoom({ code, player: address!, name: playerName() })
      onEnter(code, false, 4)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'เข้าห้องไม่ได้')
      setBusy(null)
    }
  }

  return (
    <>
      <RoomScene />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onBack}>◀ กลับ</button>
        <h1 className="h">ห้องเล่น</h1>
        <button className="chip" style={{ minHeight: 44 }} onClick={onNeedWallet}>{address ? `Wallet ✓ ${shortAddr(address)}` : 'เชื่อม Wallet ✕ ยังไม่เชื่อม'}</button>
      </div>

      <div className="a c col" style={{ left: 16, top: 66, width: 400, height: 252, gap: 10 }}>
        <b style={{ fontSize: 20 }}>สร้างห้อง</b>
        <div className="t">จำนวนผู้เล่น</div>
        <div className="row" style={{ gap: 8 }}>
          {[2, 3, 4].map((n) => (
            <button key={n} className={`chip${players === n ? ' on' : ''}`} aria-pressed={players === n}
              style={{ minHeight: 44, width: 80, justifyContent: 'center' }} onClick={() => { sfx.click(); setPlayers(n) }}>
              {n} คน
            </button>
          ))}
        </div>
        <div className="t">รอบละ 180 วินาที · ปลาสูงสุด 10 ตัวต่อคน</div>
        <div style={{ flex: 1 }} />
        <button className="b" disabled={busy !== null} onClick={create}>{busy === 'create' ? 'กำลังสร้าง...' : 'สร้างห้อง'}</button>
      </div>

      <div className="a c col" style={{ left: 428, top: 66, width: 400, height: 252, gap: 10 }}>
        <b style={{ fontSize: 20 }}>เข้าห้องด้วยรหัส</b>
        <div style={{ position: 'relative', paddingTop: 6 }}>
          <div className="row" style={{ gap: 8 }} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => <span key={i} className="codebox">{code[i] ?? ''}</span>)}
          </div>
          <input className="codeinput" aria-label="รหัสห้อง 4 ตัว" inputMode="text" autoCapitalize="characters" autoComplete="off"
            maxLength={4} value={code} onChange={(e) => setCode(clean(e.target.value))}
            onKeyDown={(e) => { if (e.key === 'Enter' && CODE_RE.test(code)) void join() }} />
        </div>
        <div className="t">หรือเปิดลิงก์ที่เพื่อนส่งให้</div>
        <div style={{ flex: 1 }} />
        <button className="b g" disabled={busy !== null || !CODE_RE.test(code)} onClick={join}>{busy === 'join' ? 'กำลังเข้า...' : 'เข้าห้อง'}</button>
      </div>

      {err
        ? <div className="a" role="alert" style={{ left: 16, right: 16, bottom: 14, textAlign: 'center', color: '#ffb4a2', fontSize: 16 }}>{err} · ลองอีกครั้ง</div>
        : <div className="a tm" style={{ left: 16, right: 16, bottom: 16, textAlign: 'center' }}>เลือกจำนวนผู้เล่นที่ต้องการ แล้วส่งรหัสให้เพื่อน (เล่นคนเดียวเริ่มได้จากหน้าแรก)</div>}
    </>
  )
}
