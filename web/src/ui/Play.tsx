// Screens 05-08 · เล่น: cast -> puzzle -> caught / escaped, with the HUD (design: L05..L08, L15 keyboard hints).
import { useEffect, useState } from 'react'
import { MAX_CATCHES } from '../../../shared/api-types'
import { mockEndRoom, MOCK } from '../lib/api'
import { useRoom } from '../game/useRoom'
import { useCastLoop, type EscapeReason } from '../game/useCastLoop'
import { fmtClock } from '../game/fish'
import { sfx } from '../game/audio'
import CastScene from './scenes/CastScene'
import PuzzleScene from './scenes/PuzzleScene'
import CaughtScene from './scenes/CaughtScene'
import MysteryFish from './scenes/MysteryFish'

const REASON: Record<EscapeReason, { head: string; sub: string }> = {
  wrong: { head: 'ตอบผิด', sub: 'เซิร์ฟเวอร์ตรวจแล้วคำตอบไม่ถูก ไม่เสียอะไร ลองใหม่ได้ทันที' },
  timeout: { head: 'หมดเวลา', sub: 'หมดเวลา 10 วินาที ก็หลุดเหมือนกัน ไม่เสียอะไร ลองใหม่ได้ทันที' },
  late: { head: 'ตอบช้าไป', sub: 'ตอบถูกแต่เกินเวลา ปลาเลยหลุด ลองใหม่ได้ทันที' },
  closed: { head: 'ไม่นับครั้งนี้', sub: 'รอบจบแล้วหรือถังเต็ม จึงไม่นับปลาตัวนี้' },
  network: { head: 'เครือข่ายขัดข้อง', sub: 'ส่งคำตอบไม่สำเร็จ ปลาเลยหลุด ลองเหวี่ยงใหม่ได้' },
}

const finePointer = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches

interface Props {
  code: string
  address: string
  onFinished: () => void
  onLeave: () => void
}

export default function Play({ code, address, onFinished, onLeave }: Props) {
  const { room, error, msLeft } = useRoom(code)
  const me = room?.players.find((p) => p.address === address)
  const playing = room?.status === 'playing'
  const finished = room?.status === 'finished'
  const loop = useCastLoop({ code, player: address, playing, finished, serverCatches: me?.catches ?? 0 })
  const { phase, puzzle, picked, catches, reason } = loop

  // 4 Hz repaint for the clock and the puzzle bar
  const [, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 250)
    return () => clearInterval(t)
  }, [])
  const [barNow, setBarNow] = useState(0)
  useEffect(() => {
    if (phase !== 'puzzle') return
    let raf = 0
    const f = () => { setBarNow(performance.now()); raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  // room lobby -> someone sent us here early; round over -> results
  useEffect(() => {
    if (finished) onFinished()
  }, [finished, onFinished])

  // the clock ran out but the server could not confirm (network down): go to the results screen anyway.
  // It keeps polling and only unlocks "claim" once the server says the room is finished.
  const clockOver = !!room?.endsAt && msLeft() === 0
  useEffect(() => {
    if (!clockOver || finished) return
    const t = setTimeout(onFinished, 3000)
    return () => clearTimeout(t)
  }, [clockOver, finished, onFinished])

  // sounds
  useEffect(() => {
    if (phase === 'casting') sfx.cast()
    else if (phase === 'puzzle') sfx.splash()
    else if (phase === 'caught' || phase === 'bucketFull') sfx.caught()
    else if (phase === 'escaped') sfx.escaped()
  }, [phase])

  // keyboard: Space = cast, 1-4 = answer
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        ;(document.activeElement as HTMLElement | null)?.blur()
        loop.cast()
      } else if (e.key >= '1' && e.key <= '4') loop.choose(Number(e.key) - 1)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [loop])

  const left = msLeft()
  const top3 = (room?.players ?? []).slice(0, 3)
  const inPuzzle = phase === 'puzzle' || phase === 'resolving'
  const overlay = inPuzzle || phase === 'caught' || phase === 'escaped' || phase === 'bucketFull'
  const shown = Math.min(MAX_CATCHES, Math.max(catches, me?.catches ?? 0))
  const canCast = phase === 'caught' || phase === 'escaped'
  const pct = puzzle ? Math.max(0, 1 - (barNow - loop.puzzleShownAt) / puzzle.timeLimitMs) : 0
  const secs = Math.max(0, Math.ceil(pct * (puzzle?.timeLimitMs ?? 0) / 1000))

  return (
    <>
      {phase === 'casting' ? <CastScene /> : inPuzzle ? <PuzzleScene /> : <CaughtScene />}
      {overlay && <div className="a" style={{ left: 0, top: 0, width: 844, height: 390, background: '#10262b', opacity: 0.62 }} />}

      {/* HUD: bucket, clock, top 3 (hidden while the puzzle card is up, like the design) */}
      {!inPuzzle && (
        <>
          <div className="a c" style={{ left: 12, top: 12, width: 210 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><b>YOU</b><span className="t">ปลา {shown} / {MAX_CATCHES}</span></div>
            <span className="row" style={{ gap: 2 }}>
              {Array.from({ length: MAX_CATCHES }, (_, i) => (
                <span key={i} style={{ width: 12, height: 12, border: '2px solid #3a2216', background: i < shown ? '#f2c14e' : '#f4dcb4' }} />
              ))}
            </span>
          </div>
          <div className="a" style={{ left: 372, top: 10, width: 100, textAlign: 'center', background: '#3a2216', border: '3px solid #f3e6c8', padding: '2px 0' }}>
            <div className="tm" style={{ fontSize: 12 }}>เหลือ</div>
            <div style={{ fontSize: 30, fontWeight: 600, lineHeight: 1, color: left < 15000 && room ? '#e0694f' : '#f2c14e' }}>{room?.endsAt ? fmtClock(left) : '-:--'}</div>
          </div>
          <div className="a c" style={{ right: 12, top: 12, width: 190 }}>
            {top3.length === 0 && <span className="t">กำลังโหลด...</span>}
            {top3.map((p, i) => (
              <div key={p.address} className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
                <b>{i + 1}. {p.address === address ? 'YOU' : p.name.toUpperCase().slice(0, 8)}</b><b>{p.catches}</b>
              </div>
            ))}
          </div>
        </>
      )}

      {error && <div className="a chip" role="status" style={{ left: 240, top: 62, background: '#c8372d' }}>เชื่อมต่อห้องใหม่... ลองต่อทุก 1.5 วินาที</div>}

      {/* 05 cast */}
      {phase === 'casting' && <div className="a chip" style={{ left: 330, bottom: 14, minHeight: 44, cursor: 'default' }}>กำลังเหวี่ยงเบ็ด...</div>}

      {/* 06 puzzle */}
      {inPuzzle && puzzle && (
        <>
          <div className="a chip" style={{ left: 16, top: 12, background: '#e0694f', color: '#3a2216', borderColor: '#3a2216', fontWeight: 600, fontSize: 16 }}>! ปลากินเบ็ด ตอบให้ทัน</div>
          <div className="a c col" style={{ left: 40, top: 66, width: 340, height: 262, gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>ปริศนา</b><b style={{ fontSize: 28, color: pct < 0.35 ? '#e0694f' : '#2b1810' }}>{fmtClock(secs * 1000)}</b>
            </div>
            <div style={{ height: 18, border: '3px solid #3a2216', background: '#f4dcb4' }}>
              <div style={{ width: `${pct * 100}%`, height: '100%', background: pct < 0.35 ? '#e0694f' : '#8fcf6a' }} />
            </div>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: puzzle.question.length > 14 ? 26 : 48, fontWeight: 600 }}>{puzzle.question}</div>
            <div className="t">เซิร์ฟเวอร์เป็นคนตรวจคำตอบ ข้ามไม่ได้</div>
          </div>
          <div className="a" style={{ left: 410, top: 66, width: 394, display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 14 }}>
            {puzzle.options.map((o, i) => (
              <button key={i} className={`b ${picked === i ? '' : 'm'}`} disabled={phase !== 'puzzle'} style={{ position: 'relative', minHeight: 76, fontSize: o.length > 6 ? 20 : 30, filter: phase !== 'puzzle' && picked !== i ? 'brightness(.8)' : undefined }} onClick={() => loop.choose(i)}>
                {finePointer && <span className="tag" style={{ position: 'absolute', left: 6, top: 6, fontSize: 12 }}>{i + 1}</span>}{o}
              </button>
            ))}
          </div>
          <div className="a tm" style={{ left: 410, top: 262, width: 394 }}>
            {phase === 'resolving' ? 'กำลังตรวจคำตอบ...' : 'คอม: กด 1–4 เลือกคำตอบ · มือถือ: แตะ'}
          </div>
        </>
      )}

      {/* 07 caught */}
      {(phase === 'caught' || phase === 'bucketFull') && (
        <div className="a c col" style={{ left: 212, top: 92, width: 420, height: 262, alignItems: 'center', textAlign: 'center', gap: 6 }}>
          <h1 className="h" style={{ fontSize: 30 }}>{phase === 'bucketFull' ? 'ถังเต็ม!' : 'ปลากินเบ็ด!'}</h1>
          <div style={{ background: '#10262b', border: '3px solid #3a2216', padding: '6px 20px' }}><MysteryFish w={110} /></div>
          <b style={{ fontSize: 19 }}>ปลาปริศนา +1 · ถัง {shown} / {MAX_CATCHES}</b>
          <div className="t">{phase === 'bucketFull' ? 'ถังเต็ม ตกเพิ่มไม่ได้แล้ว รอจบรอบแล้วไปรับปลา' : 'ชนิดและน้ำหนักจะเปิดตอนรับปลา'}</div>
          <div className="row" style={{ width: '100%' }}>
            {phase === 'caught' && <button className="b" style={{ flex: 1, minHeight: 64 }} onClick={() => loop.cast()}>เหวี่ยงต่อ</button>}
            {phase === 'bucketFull' && <div className="b m" style={{ flex: 1, minHeight: 48, cursor: 'default' }}>รอจบรอบ {room?.endsAt ? fmtClock(left) : ''}</div>}
            {MOCK && <button className="b m" style={{ flex: 1, minHeight: 48, fontSize: 15 }} onClick={() => mockEndRoom(code)}>(เดโม) จบรอบ</button>}
          </div>
        </div>
      )}

      {/* 08 escaped (the server never reveals the right answer, so none is shown) */}
      {phase === 'escaped' && (
        <div className="a c col" style={{ left: 212, top: 96, width: 420, height: 230, alignItems: 'center', textAlign: 'center', gap: 8, background: '#f4dcb4' }}>
          <h1 className="h" style={{ fontSize: 30, color: '#c8372d' }}>ปลาหลุดเบ็ด</h1>
          <div style={{ fontSize: 19 }}><b>{REASON[reason ?? 'wrong'].head}</b></div>
          <div className="t">{REASON[reason ?? 'wrong'].sub}</div>
          <div style={{ flex: 1 }} />
          <button className="b" style={{ width: '100%', minHeight: 64 }} onClick={() => loop.cast()}>เหวี่ยงใหม่</button>
        </div>
      )}

      {/* bottom bar */}
      {!inPuzzle && (
        <>
          <button className="a chip" style={{ left: 12, bottom: 14, minHeight: 44 }} onClick={onLeave}>◀ ออก</button>
          <div className="a chip" style={{ left: 100, bottom: 14, minHeight: 44, cursor: 'default' }}>ห้อง {code}</div>
          {finePointer && canCast && <div className="a chip" style={{ left: 200, bottom: 14, minHeight: 44, cursor: 'default' }}>Space = เหวี่ยง · 1–4 = ตอบ</div>}
        </>
      )}
      {phase === 'over' && <div className="a chip" style={{ left: 340, top: 180 }}>จบรอบแล้ว กำลังไปหน้าผลลัพธ์...</div>}
    </>
  )
}
