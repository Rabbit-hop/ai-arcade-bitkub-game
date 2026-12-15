// Screen 04 · ห้องรอ (design: L04_Waiting.dc.html)
import { useEffect, useState } from 'react'
import { startRoom } from '../lib/api'
import { useRoom } from '../game/useRoom'
import { MAX_PLAYERS } from '../../../shared/api-types'
import { guestAddress } from './session'
import { sfx } from '../game/audio'
import RoomScene from './scenes/RoomScene'

const COLORS = ['#4aa3a2', '#c7a6e8', '#f2c14e', '#e0694f']

interface Props {
  code: string
  onLeave: () => void
  onStarted: () => void
}

export default function Waiting({ code, onLeave, onStarted }: Props) {
  const { room, error } = useRoom(code)
  const me = guestAddress()
  const [starting, setStarting] = useState(false)
  const [startErr, setStartErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // everyone moves to the game as soon as the room is playing
  useEffect(() => {
    if (room && room.status !== 'lobby') onStarted()
  }, [room, onStarted])

  const link = `${location.host}/?room=${code}`
  const isHost = room?.host === me
  const players = room?.players ?? []

  async function copy() {
    sfx.click()
    try {
      await navigator.clipboard.writeText(`${location.origin}/?room=${code}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked: the link is still visible to copy by hand */
    }
  }

  async function start() {
    sfx.click()
    setStarting(true)
    setStartErr(null)
    try {
      await startRoom({ code, player: me })
    } catch (e) {
      setStartErr(e instanceof Error ? e.message : 'เริ่มไม่ได้')
      setStarting(false)
    }
  }

  return (
    <>
      <RoomScene />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onLeave}>◀ ออกจากห้อง</button>
        <span className="chip" style={{ cursor: 'default' }}>{error ? 'เชื่อมต่อใหม่... ✕' : 'อัปเดตทุก ~1.5 วิ ✓'}</span>
      </div>

      <div className="a col" style={{ left: 16, top: 62, width: 380, gap: 8 }}>
        <div className="tm">รหัสห้อง</div>
        <div style={{ fontSize: 76, lineHeight: 1, fontWeight: 600, color: '#f2c14e', letterSpacing: 6, textShadow: '0 5px 0 #3a2216' }}>{code}</div>
        <div className="c row" style={{ padding: '6px 12px' }}>
          <span className="t" style={{ flex: 1 }}>{link}</span>
          <button className="chip" style={{ background: '#f2c14e', color: '#2b1810', borderColor: '#3a2216', minHeight: 36 }} onClick={copy}>{copied ? 'คัดลอกแล้ว ✓' : 'คัดลอก'}</button>
        </div>
        <div className="tm">ส่งรหัสหรือลิงก์ให้เพื่อน แล้วรอครบ 2–4 คน</div>
      </div>

      <div className="a col" style={{ left: 420, top: 62, width: 408, gap: 8 }}>
        <div className="tm">ผู้เล่น {players.length} / {MAX_PLAYERS}</div>
        {Array.from({ length: MAX_PLAYERS }, (_, i) => {
          const p = players[i]
          return p ? (
            <div key={p.address} className="c row" style={{ padding: '4px 12px', minHeight: 46 }}>
              <span className="ic" style={{ width: 28, height: 28, background: COLORS[i % COLORS.length] }} />
              <b style={{ flex: 1, fontSize: 18 }}>
                {p.address === me ? 'YOU' : p.name}{p.address === room?.host ? ' (เจ้าของห้อง)' : ''}
              </b>
              <span className="tag">พร้อม</span>
            </div>
          ) : (
            <div key={`empty${i}`} className="c row" style={{ padding: '4px 12px', minHeight: 46, borderStyle: 'dashed', boxShadow: 'none' }}>
              <span className="ic" style={{ width: 28, height: 28, background: '#f4dcb4' }} />
              <span className="t" style={{ flex: 1 }}>ว่าง</span>
            </div>
          )
        })}
      </div>

      <div className="a" style={{ left: 16, right: 16, bottom: 14 }}>
        {startErr && <div role="alert" style={{ color: '#ffb4a2', fontSize: 14, textAlign: 'center', marginBottom: 4 }}>{startErr}</div>}
        {isHost
          ? <button className="b" style={{ minHeight: 56, fontSize: 22, width: '100%' }} disabled={starting || !room} onClick={start}>{starting ? 'กำลังเริ่ม...' : 'เริ่มแข่ง 3 นาที'}</button>
          : <div className="b m" style={{ minHeight: 56, fontSize: 20, cursor: 'default' }}>รอเจ้าของห้องกดเริ่ม...</div>}
      </div>
    </>
  )
}
