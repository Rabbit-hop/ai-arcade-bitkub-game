// Screen 01b · How to play (design: L01b_HowTo.dc.html)
import { useState } from 'react'
import { startSolo, errText } from './actions'
import { Bg, Header } from './parts'
import { unlockAudio, sfx } from '../game/audio'
import HowToIcon1 from './scenes/HowToIcon1'
import HowToIcon2 from './scenes/HowToIcon2'
import HowToIcon3 from './scenes/HowToIcon3'

const STEPS = [
  { n: 1, title: 'Cast', text: 'Press Cast (or Space) and wait for a fish to bite.', icon: <HowToIcon1 /> },
  { n: 2, title: 'Solve', text: '4 answers, 10 seconds. Answer right to land the fish (keys 1–4).', icon: <HowToIcon2 /> },
  { n: 3, title: 'Claim', text: '3-minute round. Most fish wins. Claim your fish as NFTs (max 10).', icon: <HowToIcon3 /> },
]

export default function HowTo({ me, onBack, onSolo, onWallet }: { me: string | null; onBack: () => void; onSolo: (code: string) => void; onWallet: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function start() {
    unlockAudio()
    sfx.click()
    if (!me) return onWallet() // a wallet is needed to play; solo starts by itself after connecting
    setBusy(true)
    setErr(null)
    try {
      onSolo(await startSolo(me))
    } catch (e) {
      setErr(errText(e, 'Cannot reach the server'))
      setBusy(false)
    }
  }

  return (
    <>
      <Bg />
      <Header title="How to play" onBack={onBack} backLabel="◀ Back" />
      <div className="a row" style={{ left: 16, right: 16, top: 62, gap: 12, alignItems: 'stretch' }}>
        {STEPS.map((s) => (
          <div key={s.n} className="c col" style={{ flex: 1, gap: 6, alignItems: 'center', textAlign: 'center', padding: '10px 12px' }}>
            <div className="row" style={{ gap: 10 }}>
              <span style={{ width: 34, height: 34, background: '#f2c14e', border: '3px solid #3a2216', fontWeight: 600, fontSize: 22, lineHeight: '28px', textAlign: 'center' }}>{s.n}</span>
              <b style={{ fontSize: 22 }}>{s.title}</b>
            </div>
            <div style={{ height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.icon}</div>
            <div style={{ fontSize: 17, lineHeight: 1.4 }}>{s.text}</div>
          </div>
        ))}
      </div>
      <div className="a tm" style={{ left: 16, right: 16, top: 296, textAlign: 'center' }}>
        {err ? <span role="alert" style={{ color: '#ffb4a2' }}>{err} · Try again</span> : 'Play with 2–4 friends, or play solo.'}
      </div>
      <button className="a b" style={{ left: 16, right: 16, bottom: 14, minHeight: 52, fontSize: 21 }} disabled={busy} onClick={start}>
        {busy ? 'Preparing room...' : me ? 'Got it. Play solo' : 'Got it. Connect a wallet to play'}
      </button>
    </>
  )
}
