// Throwaway demo to exercise api.ts (mock) + useRoom + useCastLoop. Replace with the real UI (B3-B8).
import { useEffect, useState } from 'react'
import { createRoom } from '../lib/api'
import { useRoom } from '../game/useRoom'
import { useCastLoop } from '../game/useCastLoop'
import { sfx, unlockAudio } from '../game/audio'

export function Game({ code, player: ME }: { code: string; player: string }) {
  const { room, error, msLeft } = useRoom(code)
  const mine = room?.players.find((p) => p.address === ME)
  const loop = useCastLoop({
    code, player: ME,
    playing: room?.status === 'playing',
    finished: room?.status === 'finished',
    serverCatches: mine?.catches ?? 0,
  })
  const [, force] = useState(0)
  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 200)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (loop.phase === 'casting') sfx.cast()
    if (loop.phase === 'caught') sfx.caught()
    if (loop.phase === 'escaped') sfx.escaped()
  }, [loop.phase])

  const puzzleLeft = loop.puzzle ? Math.max(0, loop.puzzle.timeLimitMs - (performance.now() - loop.puzzleShownAt)) : 0
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 16, maxWidth: 520 }}>
      <h2>KUB Cast demo (mock) — room {code}</h2>
      {error && <p style={{ color: 'crimson' }}>error: {error}</p>}
      <p>status: <b>{room?.status}</b> · round left: <b>{Math.ceil(msLeft() / 1000)}s</b> · phase: <b>{loop.phase}</b> · my catches: <b>{loop.catches}</b></p>
      {loop.phase === 'puzzle' && loop.puzzle && (
        <div>
          <h1>{loop.puzzle.question}</h1>
          <progress max={loop.puzzle.timeLimitMs} value={puzzleLeft} style={{ width: '100%' }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {loop.puzzle.options.map((o, i) => (
              <button key={i} style={{ minHeight: 64, fontSize: 24 }} onClick={() => { sfx.click(); loop.choose(i) }}>{o}</button>
            ))}
          </div>
        </div>
      )}
      {loop.phase === 'casting' && <h1>🎣 กำลังเหวี่ยงเบ็ด...</h1>}
      {loop.phase === 'resolving' && <h1>...</h1>}
      {loop.phase === 'caught' && <h1>🐟 ได้ปลา!</h1>}
      {loop.phase === 'escaped' && <h1>ปลาหลุด!</h1>}
      {loop.phase === 'bucketFull' && <h1>ถังเต็ม</h1>}
      {loop.phase === 'over' && <h1>จบรอบ</h1>}
      <h3>อันดับ</h3>
      <ol>{room?.players.map((p) => <li key={p.address}>{p.name}: {p.catches}</li>)}</ol>
    </div>
  )
}

const DEMO = '0x000000000000000000000000000000000000dead'
export default function Demo() {
  const [code, setCode] = useState<string | null>(null)
  return code ? <Game code={code} player={DEMO} /> : (
    <div style={{ padding: 16 }}>
      <button style={{ fontSize: 24, padding: 16 }} onClick={async () => {
        unlockAudio()
        setCode((await createRoom({ player: DEMO, name: 'ฉัน', solo: true })).code)
      }}>เล่นคนเดียว (mock)</button>
    </div>
  )
}
