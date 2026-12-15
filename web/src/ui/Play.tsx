// Screens 05-08 · Play: cast -> puzzle -> caught / escaped, with the HUD (design: L05..L08, L15 keyboard hints).
import { useEffect, useRef, useState } from 'react'
import { MAX_CATCHES } from '../../../shared/api-types'
import { mockEndRoom, MOCK } from '../lib/api'
import { useRoom } from '../game/useRoom'
import { useCastLoop, type EscapeReason } from '../game/useCastLoop'
import { fmtClock } from '../game/fish'
import { sfx, isMuted, setMuted } from '../game/audio'
import { Ripples, Confetti, Banner } from './Effects'
import CastScene from './scenes/CastScene'
import PuzzleScene from './scenes/PuzzleScene'
import CaughtScene from './scenes/CaughtScene'
import MysteryFish from './scenes/MysteryFish'

const REASON: Record<EscapeReason, { head: string; sub: string }> = {
  wrong: { head: 'Wrong answer', sub: 'Cast again.' },
  timeout: { head: 'Time is up', sub: 'It got away. Cast again.' },
  late: { head: 'Too slow', sub: 'Correct, but too late. Cast again.' },
  closed: { head: 'Not counted', sub: 'Round over or bucket full.' },
  network: { head: 'Network error', sub: 'Answer not sent. Cast again.' },
}

const finePointer = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches

interface Props {
  code: string
  address: string
  onFinished: () => void
  /** claim the fish caught so far, without waiting for the round to end */
  onSaveNow: (count: number) => void
  /** playing without a wallet: fish cannot be saved */
  guest?: boolean
  onLeave: () => void
}

export default function Play({ code, address, onFinished, onSaveNow, guest, onLeave }: Props) {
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

  // sounds + moments
  const [muted, setMutedState] = useState(isMuted())
  const [banner, setBanner] = useState<{ text: string; color: string } | null>(null)
  const [cardReady, setCardReady] = useState(true) // the caught card waits for the fish jump
  useEffect(() => {
    if (phase === 'casting') sfx.cast()
    else if (phase === 'puzzle') { sfx.splash(); sfx.bite() }
    else if (phase === 'caught' || phase === 'bucketFull') { sfx.caught(); sfx.plus() }
    else if (phase === 'escaped') sfx.escaped()
    if (phase === 'caught' || phase === 'bucketFull') {
      setCardReady(false)
      const t = setTimeout(() => setCardReady(true), 950)
      return () => clearTimeout(t)
    }
    setCardReady(true)
  }, [phase])

  const startedRef = useRef(false)
  useEffect(() => {
    if (playing && !startedRef.current) {
      startedRef.current = true
      setBanner({ text: 'Go!', color: '#8fcf6a' })
      sfx.go()
      const t = setTimeout(() => setBanner(null), 1300)
      return () => clearTimeout(t)
    }
  }, [playing])
  useEffect(() => {
    if (!clockOver) return
    setBanner({ text: 'Time is up!', color: '#e0694f' })
    sfx.timeup()
  }, [clockOver])

  // tick in the last 10 seconds
  const secLeftInt = Math.ceil(msLeft() / 1000)
  useEffect(() => {
    if (playing && secLeftInt > 0 && secLeftInt <= 10) sfx.tick()
  }, [secLeftInt, playing])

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
  const memorizing = !!puzzle?.reveal && phase === 'puzzle' && barNow - loop.puzzleShownAt < puzzle.reveal.showMs

  return (
    <>
      <div className={`a${phase === 'puzzle' && pct < 0.3 ? ' tense' : ''}`} style={{ left: 0, top: 0, width: 844, height: 390 }}>
        {/* the design's dock picture; the *Scene components below only draw the characters, rod and bobber on top of it */}
        <img className="a" alt="" src="/scene.png" style={{ left: 0, top: 0, width: 844, height: 390, imageRendering: 'pixelated' }} />
        {phase === 'casting' ? <CastScene /> : inPuzzle ? <PuzzleScene /> : <CaughtScene />}
        {phase !== 'caught' && phase !== 'bucketFull' && <Ripples tense={phase === 'puzzle' || phase === 'resolving'} />}
      </div>
      {overlay && <div className="a" style={{ left: 0, top: 0, width: 844, height: 390, background: '#10262b', opacity: 0.62 }} />}

      {inPuzzle && <div className="a" aria-hidden="true" style={{ left: 480, top: 286, fontSize: 34, fontWeight: 600, color: '#e0694f', textShadow: '0 3px 0 #3a2216', animation: 'bang .4s ease-in-out infinite' }}>!</div>}
      {(phase === 'caught' || phase === 'bucketFull') && !cardReady && (
        <>
          <div className="a" aria-hidden="true" style={{ left: 490, top: 300, animation: 'jump .95s ease-out both' }}><MysteryFish w={70} /></div>
          <div className="a" aria-hidden="true" style={{ left: 380, top: 220 }}><Confetti x={0} y={0} count={22} spread={120} /></div>
        </>
      )}

      {/* HUD: bucket, clock, top 3 (hidden while the puzzle card is up, like the design) */}
      {!inPuzzle && (
        <>
          <div className="a c" style={{ left: 12, top: 12, width: 210 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><b>YOU</b><span className="t">Fish {shown} / {MAX_CATCHES}</span></div>
            <span className="row" style={{ gap: 2 }}>
              {Array.from({ length: MAX_CATCHES }, (_, i) => (
                <span key={i} className={i === shown - 1 && phase !== 'casting' ? 'pop' : undefined} style={{ width: 12, height: 12, border: '2px solid #3a2216', background: i < shown ? '#f2c14e' : '#f4dcb4' }} />
              ))}
            </span>
          </div>
          {(phase === 'caught' || phase === 'bucketFull') && <div key={shown} className="a" aria-hidden="true" style={{ left: 232, top: 22, fontSize: 30, fontWeight: 600, color: '#f2c14e', textShadow: '0 3px 0 #3a2216', animation: 'floatUp 1.2s ease-out both' }}>+1</div>}
          <div className={`a${left < 10000 && left > 0 && room?.endsAt ? ' pulse' : ''}`} style={{ left: 372, top: 10, width: 100, textAlign: 'center', background: '#3a2216', border: '3px solid #f3e6c8', padding: '2px 0' }}>
            <div className="tm" style={{ fontSize: 12 }}>Left</div>
            <div style={{ fontSize: 30, fontWeight: 600, lineHeight: 1, color: left < 15000 && room ? '#e0694f' : '#f2c14e' }}>{room?.endsAt ? fmtClock(left) : '-:--'}</div>
          </div>
          <div className="a c" style={{ right: 12, top: 12, width: 190 }}>
            {top3.length === 0 && <span className="t">Loading...</span>}
            {top3.map((p, i) => (
              <div key={p.address} className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
                <b>{i + 1}. {p.address === address ? 'YOU' : p.name.toUpperCase().slice(0, 8)}</b><b>{p.catches}</b>
              </div>
            ))}
          </div>
        </>
      )}

      {error && <div className="a chip" role="status" style={{ left: 240, top: 62, background: '#c8372d' }}>Reconnecting...</div>}

      {/* 05 cast */}
      {phase === 'casting' && <div className="a chip" style={{ left: 330, bottom: 14, minHeight: 44, cursor: 'default' }}>Casting...</div>}

      {/* 06 puzzle */}
      {inPuzzle && puzzle && (
        <>
          <div className="a chip" style={{ left: 16, top: 12, background: '#e0694f', color: '#3a2216', borderColor: '#3a2216', fontWeight: 600, fontSize: 16 }}>! A fish bit! Answer in time</div>
          <div className="a c col" style={{ left: 40, top: 66, width: 340, height: 262, gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>Puzzle</b><b style={{ fontSize: 28, color: pct < 0.35 ? '#e0694f' : '#2b1810' }}>{fmtClock(secs * 1000)}</b>
            </div>
            <div style={{ height: 18, border: '3px solid #3a2216', background: '#f4dcb4' }}>
              <div style={{ width: `${pct * 100}%`, height: '100%', background: pct < 0.35 ? '#e0694f' : '#8fcf6a' }} />
            </div>
            {memorizing ? (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <div style={{ fontSize: 40, letterSpacing: 6 }}>{puzzle.reveal!.items.join(' ')}</div>
                <b style={{ fontSize: 20, fontFamily: "'Noto Sans Thai',sans-serif" }}>Memorize the order!</b>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', whiteSpace: 'pre-line', fontSize: puzzle.question.length > 14 ? 26 : 48, fontWeight: 700, fontFamily: "'Noto Sans Thai',sans-serif" }}>{puzzle.question}</div>
            )}
            <div className="t">Answers are checked by the server.</div>
          </div>
          <div className="a" style={{ left: 410, top: 66, width: 394, display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 14 }}>
            {puzzle.options.map((o, i) => (
              <button key={i} className={`b ${picked === i ? '' : 'm'}`} disabled={phase !== 'puzzle' || memorizing} style={{ position: 'relative', minHeight: 76, fontSize: o.length > 6 ? 20 : 30, fontWeight: 700, fontFamily: "'Noto Sans Thai',sans-serif", filter: (phase !== 'puzzle' && picked !== i) || memorizing ? 'brightness(.8)' : undefined, visibility: memorizing ? 'hidden' : undefined }} onClick={() => loop.choose(i)}>
                {finePointer && <span className="tag" style={{ position: 'absolute', left: 6, top: 6, fontSize: 12 }}>{i + 1}</span>}{o}
              </button>
            ))}
          </div>
          <div className="a tm" style={{ left: 410, top: 262, width: 394 }}>
            {phase === 'resolving' ? 'Checking your answer...' : 'Desktop: press 1–4 to answer · Phone: tap'}
          </div>
        </>
      )}

      {/* 07 caught */}
      {(phase === 'caught' || phase === 'bucketFull') && cardReady && (
        <div className="a c col pop" style={{ left: 212, top: 74, width: 420, height: 252, alignItems: 'center', textAlign: 'center', gap: 6 }}>
          <h1 className="h" style={{ fontSize: 30, color: '#3a2216', textShadow: '0 2px 0 #f4dcb4' }}>{phase === 'bucketFull' ? 'Bucket full!' : 'Fish on!'}</h1>
          <div style={{ background: '#10262b', border: '3px solid #3a2216', padding: '6px 20px' }}><MysteryFish w={110} /></div>
          <b style={{ fontSize: 19 }}>Mystery fish +1 · Bucket {shown} / {MAX_CATCHES}</b>
          <div className="t">{phase === 'bucketFull' ? 'Bucket full. Claim after the round.' : 'Species and weight are revealed when you claim.'}</div>
          <div className="row" style={{ width: '100%' }}>
            {phase === 'caught' && <button className="b" style={{ flex: 1, minHeight: 52 }} onClick={() => loop.cast()}>Keep fishing</button>}
            {playing && !guest && catches > 0 && <button className="b g" style={{ flex: 1, minHeight: 52, fontSize: 16 }} onClick={() => { sfx.click(); onSaveNow(catches) }}>Save {catches} to collection</button>}
            {phase === 'bucketFull' && <div className="b m" style={{ flex: 1, minHeight: 48, cursor: 'default' }}>Round ends in {room?.endsAt ? fmtClock(left) : ''}</div>}
            {MOCK && <button className="b m" style={{ flex: 1, minHeight: 48, fontSize: 15 }} onClick={() => mockEndRoom(code)}>End game</button>}
          </div>
        </div>
      )}

      {/* 08 escaped (the server never reveals the right answer, so none is shown) */}
      {phase === 'escaped' && (
        <div className="a c col tense" style={{ animationIterationCount: 2, left: 212, top: 84, width: 420, height: 226, alignItems: 'center', textAlign: 'center', gap: 8, background: '#f4dcb4' }}>
          <h1 className="h" style={{ fontSize: 30, color: '#c8372d' }}>It got away</h1>
          <div style={{ fontSize: 19 }}><b>{REASON[reason ?? 'wrong'].head}</b></div>
          <div className="t">{REASON[reason ?? 'wrong'].sub}</div>
          <div style={{ flex: 1 }} />
          <button className="b" style={{ width: '100%', minHeight: 64 }} onClick={() => loop.cast()}>Cast again</button>
        </div>
      )}

      {/* bottom bar */}
      {!inPuzzle && (
        <>
          <button className="a chip" style={{ left: 12, bottom: 14, minHeight: 44 }} onClick={onLeave}>◀ Exit</button>
          <div className="a chip" style={{ left: 100, bottom: 14, minHeight: 44, cursor: 'default' }}>Room {code}</div>
          {playing && !guest && catches > 0 && <button className="a chip" style={{ right: 230, bottom: 14, minHeight: 44, background: '#8fcf6a', color: '#3a2216', borderColor: '#3a2216' }} onClick={() => { sfx.click(); onSaveNow(catches) }}>Save {catches} fish now</button>}
          {MOCK && <button className="a chip" style={{ right: 120, bottom: 14, minHeight: 44, background: '#e0694f', color: '#3a2216', borderColor: '#3a2216' }} onClick={() => mockEndRoom(code)}>End game</button>}
          <button className="a chip" aria-pressed={muted} style={{ right: 12, bottom: 14, minHeight: 44 }} onClick={() => { setMuted(!muted); setMutedState(!muted); sfx.click() }}>Sound {muted ? 'off ✕' : 'on ✓'}</button>
          {finePointer && canCast && <div className="a chip" style={{ left: 200, bottom: 14, minHeight: 44, cursor: 'default' }}>Space = cast · 1–4 = answer</div>}
        </>
      )}
      {banner && <Banner text={banner.text} color={banner.color} />}
      {phase === 'over' && <div className="a chip" style={{ left: 340, top: 180 }}>Round over...</div>}
    </>
  )
}
