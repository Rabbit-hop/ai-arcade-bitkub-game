// Screen 03 · Create/join room (design: L03_Room.dc.html)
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
  const [codeHint, setCodeHint] = useState(false) // true when the last typed chars were rejected (e.g. a Thai keyboard)
  const [codeFocused, setCodeFocused] = useState(false) // the code field has focus: blink the box that takes the next character

  async function create() {
    sfx.click()
    if (!address) return onNeedWallet()
    setBusy('create')
    setErr(null)
    try {
      const { code } = await createRoom({ player: address!, name: playerName(), solo: false })
      onEnter(code, false, players)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create the room')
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
      setErr(e instanceof Error ? e.message : 'Could not join the room')
      setBusy(null)
    }
  }

  return (
    <>
      <RoomScene />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onBack}>◀ Back</button>
        <h1 className="h">Play room</h1>
        <button className="chip" style={{ minHeight: 44 }} onClick={onNeedWallet}>{address ? `Wallet ✓ ${shortAddr(address)}` : 'Connect Wallet ✕ not connected'}</button>
      </div>

      <div className="a c col" style={{ left: 16, top: 66, width: 400, height: 252, gap: 10 }}>
        <b style={{ fontSize: 20 }}>Create room</b>
        <div className="t">Players</div>
        <div className="row" style={{ gap: 8 }}>
          {[2, 3, 4].map((n) => (
            <button key={n} className={`chip${players === n ? ' on' : ''}`} aria-pressed={players === n}
              style={{ minHeight: 44, width: 80, justifyContent: 'center' }} onClick={() => { sfx.click(); setPlayers(n) }}>
              {n} players
            </button>
          ))}
        </div>
        <div className="t">180 s · max 10 fish</div>
        <div style={{ flex: 1 }} />
        <button className="b" disabled={busy !== null} onClick={create}>{busy === 'create' ? 'Creating...' : 'Create room'}</button>
      </div>

      <div className="a c col" style={{ left: 428, top: 66, width: 400, height: 252, gap: 10 }}>
        <b style={{ fontSize: 20 }}>Join with a code</b>
        <div style={{ position: 'relative', paddingTop: 6 }}>
          <div className="row" style={{ gap: 8 }} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => {
              const active = codeFocused && i === Math.min(code.length, 3) // the next box to fill (or the last one when full)
              return <span key={i} className={`codebox${active ? ' active' : ''}${active && !code[i] ? ' empty' : ''}`}>{code[i] ?? ''}</span>
            })}
          </div>
          <input className="codeinput" aria-label="Room code (4 characters)" inputMode="text" autoCapitalize="characters" autoComplete="off"
            maxLength={4} value={code}
            onFocus={() => setCodeFocused(true)} onBlur={() => setCodeFocused(false)}
            onChange={(e) => {
              const raw = e.target.value
              const next = clean(raw)
              // chars were dropped (Thai keyboard, or 0 O 1 I): tell the player instead of silently typing nothing
              setCodeHint(raw.length > 0 && next.length < Math.min(raw.length, 4))
              setCode(next)
            }}
            onKeyDown={(e) => { if (e.key === 'Enter' && CODE_RE.test(code)) void join() }} />
        </div>
        <div className="t" role={codeHint ? 'status' : undefined} style={codeHint ? { color: '#ffb4a2' } : undefined}>
          {codeHint
            ? 'ใช้ได้เฉพาะ A-Z และ 2-9 (ไม่มี 0 O 1 I) · ถ้าพิมพ์ไม่ติด ให้สลับคีย์บอร์ดเป็นภาษาอังกฤษ'
            : 'or open the link a friend sent you'}
        </div>
        <div style={{ flex: 1 }} />
        <button className="b g" disabled={busy !== null || !CODE_RE.test(code)} onClick={join}>{busy === 'join' ? 'Joining...' : 'Join room'}</button>
      </div>

      {err
        ? <div className="a" role="alert" style={{ left: 16, right: 16, bottom: 14, textAlign: 'center', color: '#ffb4a2', fontSize: 16 }}>{err} · Try again</div>
        : <div className="a tm" style={{ left: 16, right: 16, bottom: 16, textAlign: 'center' }}>Pick player count, then share the code.</div>}
    </>
  )
}
