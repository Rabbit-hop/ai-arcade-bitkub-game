// Screen 16 · Rotate. Covers the game on a portrait phone; the game underneath keeps its state.
import { useEffect, useState } from 'react'

function portraitPhone() {
  const vv = window.visualViewport
  const w = vv?.width ?? window.innerWidth
  const h = vv?.height ?? window.innerHeight
  return h > w && w < 700
}

export default function RotateGuard() {
  const [on, setOn] = useState(portraitPhone)
  useEffect(() => {
    const f = () => setOn(portraitPhone())
    window.addEventListener('resize', f)
    window.visualViewport?.addEventListener('resize', f)
    return () => {
      window.removeEventListener('resize', f)
      window.visualViewport?.removeEventListener('resize', f)
    }
  }, [])
  if (!on) return null
  return (
    <div className="r" style={{ position: 'fixed', inset: 0, zIndex: 50, width: '100%', height: '100%', background: '#10262b', transform: 'none' }}>
      <div className="col" style={{ height: '100%', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 32px', gap: 20 }}>
        <div style={{ position: 'relative', width: 120, height: 120 }}>
          <div style={{ position: 'absolute', left: 36, top: 8, width: 48, height: 84, border: '5px solid #f3e6c8', background: '#3a2216' }} />
          <div style={{ position: 'absolute', left: 8, top: 36, width: 104, height: 48, border: '5px solid #f2c14e', transform: 'translateY(40px)' }} />
        </div>
        <h1 className="h" style={{ fontSize: 30, color: '#f2c14e' }}>Rotate your phone to landscape</h1>
        <div style={{ fontSize: 18 }}>KUB Cast is designed for landscape so you can see the fish and the puzzle.</div>
        <div className="tm">Rotate back and the game picks up where you left off</div>
      </div>
    </div>
  )
}
