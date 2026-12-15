// Screen 14 · Error states (design: L14_States.dc.html). Open with ?screen=states.
// The real flows (Claim, Transfer, Play, Home) show these same cases inline; this page lists them with working actions.
import { useState } from 'react'
import type { Game } from './useGame'
import Backdrop from './Backdrop'

interface Item { color: string; t: string; s: string; btn: string; act: () => void }

export default function States({ game, onBack, onWallet, onHome }: { game: Game; onBack: () => void; onWallet: () => void; onHome: () => void }) {
  const [note, setNote] = useState<string | null>(null)
  const items: Item[] = [
    { color: '#5fb4d9', t: 'Cancelled in wallet', s: 'No problem. Nothing was charged.', btn: 'Try again', act: () => setNote('Press the button again') },
    { color: '#f2c14e', t: 'Wrong chain', s: 'Wallet is on a different network', btn: 'Switch to KUB', act: () => (game.address ? void game.switchChain() : onWallet()) },
    { color: '#e0694f', t: 'Not enough KUB for gas', s: 'You need a little KUB when claiming', btn: 'How to get KUB', act: () => setNote('Add a little KUB, then claim again') },
    { color: '#f2c14e', t: 'Slow network 403/429', s: 'Wait and retry in 12 seconds', btn: 'Wait 12 s', act: () => setNote('The button counts down 12 s') },
    { color: '#c7a6e8', t: 'Ticket expired', s: 'Get a new ticket. Fish are safe.', btn: 'New ticket', act: () => setNote('The claim button becomes "New ticket"') },
    { color: '#5fb4d9', t: 'Room disconnected', s: 'Retrying every 1.5 seconds', btn: 'Rejoin room', act: onHome },
    { color: '#8fcf6a', t: 'Bucket full 10 / 10', s: 'Go claim yours.', btn: 'Go claim', act: () => setNote('"Claim fish" appears on the results screen') },
    { color: '#f3e6c8', t: 'Wallet not connected', s: 'Connect before playing and claiming', btn: 'Connect Wallet', act: onWallet },
  ]
  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onBack}>◀ Home</button>
        <h1 className="h">When something goes wrong</h1>
        <span className="chip" style={{ cursor: 'default' }}>Every case has a fix</span>
      </div>
      <div className="a" style={{ left: 16, right: 16, top: 62, display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
        {items.map((it) => (
          <div key={it.t} className="c row" style={{ gap: 8, padding: '5px 8px', minHeight: 68 }}>
            <span className="ic" style={{ width: 26, height: 26, background: it.color }} />
            <span style={{ flex: 1, lineHeight: 1.15 }}><b style={{ fontSize: 15 }}>{it.t}</b><div className="t" style={{ fontSize: 12, lineHeight: 1.2 }}>{it.s}</div></span>
            <button className="b" style={{ minHeight: 44, fontSize: 13, padding: '2px 6px', width: 96, flex: 'none', lineHeight: 1.1 }} onClick={it.act}>{it.btn}</button>
          </div>
        ))}
      </div>
      {note && <div className="a d" role="status" style={{ left: 16, right: 16, bottom: 12, fontSize: 14 }}>{note}</div>}
    </>
  )
}
