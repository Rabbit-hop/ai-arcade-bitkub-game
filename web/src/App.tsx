// Screen router for KUB CAST. One screen at a time inside the scaled 844x390 Stage.
import { useCallback, useState } from 'react'
import Stage from './ui/Stage'
import Home from './ui/Home'
import Room from './ui/Room'
import Waiting from './ui/Waiting'
import { Game } from './ui/Demo'
import { guestAddress } from './ui/session'
import Gallery from './ui/Gallery'

type Screen =
  | { name: 'home' }
  | { name: 'wallet' }
  | { name: 'room'; code?: string }
  | { name: 'waiting'; code: string }
  | { name: 'cast'; code: string }

function Placeholder({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="a d" style={{ left: 24, top: 24, width: 360 }}>
      <h2 className="h">{title}</h2>
      <p className="tm">หน้านี้ยังไม่ได้ทำ (อยู่ในแผน ทำทีละหน้า)</p>
      <button className="b m" onClick={onBack}>← กลับ</button>
    </div>
  )
}

// a shared link like /?room=K7Q2 opens the join form with the code filled in
const linkCode = new URLSearchParams(location.search).get('room') ?? undefined

const gallery = new URLSearchParams(location.search).has('gallery')

export default function App() {
  const [screen, setScreen] = useState<Screen>(linkCode ? { name: 'room', code: linkCode } : { name: 'home' })
  const home = () => setScreen({ name: 'home' })
  const toCast = useCallback((code: string) => setScreen({ name: 'cast', code }), [])
  if (gallery) return <Stage><Gallery /></Stage>
  return (
    <Stage>
      {screen.name === 'home' && (
        <Home
          onSolo={toCast}
          onRoom={() => setScreen({ name: 'room' })}
          onWallet={() => setScreen({ name: 'wallet' })}
        />
      )}
      {screen.name === 'wallet' && <Placeholder title="02 · ต่อ Wallet" onBack={home} />}
      {screen.name === 'room' && (
        <Room
          initialCode={screen.code}
          onBack={home}
          onEnter={(code, solo) => (solo ? toCast(code) : setScreen({ name: 'waiting', code }))}
        />
      )}
      {screen.name === 'waiting' && <Waiting code={screen.code} onLeave={home} onStarted={() => toCast(screen.code)} />}
      {screen.name === 'cast' && (
        <div className="a" style={{ inset: 0, overflow: 'auto', background: '#fff', color: '#000' }}>
          <Game code={screen.code} player={guestAddress()} />
        </div>
      )}
    </Stage>
  )
}
