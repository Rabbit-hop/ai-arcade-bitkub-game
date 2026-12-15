// Screen 13 · Transfer fish (design: L13_Transfer.dc.html)
import { useState } from 'react'
import type { FishItem } from '../../../shared/web3-interface'
import { formatWeight, shortAddr, tierStyle } from '../game/fish'
import { sfx } from '../game/audio'
import { isUserRejectedError, toFriendlyWeb3Error } from '../web3'
import type { Game } from './useGame'
import { loadLastRoom } from './session'
import Backdrop from './Backdrop'
import FishSprite from './FishSprite'

const ADDR_RE = /^0x[0-9a-fA-F]{40}$/

export default function Transfer({ fish, game, onBack, onDone }: { fish: FishItem; game: Game; onBack: () => void; onDone: () => void }) {
  const mates = (loadLastRoom()?.players ?? []).filter((p) => p.address !== game.address)
  const [to, setTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ cancel: boolean; text: string } | null>(null)
  const [sent, setSent] = useState(false)
  const st = tierStyle(fish.tier)
  const valid = ADDR_RE.test(to.trim()) && to.trim().toLowerCase() !== game.address

  async function go() {
    sfx.click()
    setMsg(null)
    setBusy(true)
    try {
      if (!game.chainOk) await game.switchChain()
      await game.fish.transferFish(to.trim().toLowerCase(), fish.tokenId)
      setSent(true)
    } catch (e) {
      setMsg(isUserRejectedError(e) ? { cancel: true, text: 'Cancelled, no problem. The fish is still yours.' } : { cancel: false, text: toFriendlyWeb3Error(e).message })
    }
    setBusy(false)
  }

  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} disabled={busy} onClick={onBack}>◀ Cancel</button>
        <h1 className="h">Send a fish to a friend</h1>
        <span className="chip" style={{ cursor: 'default' }}>1 transaction</span>
      </div>
      <div className="a c col" style={{ left: 16, top: 62, width: 270, height: 300, gap: 6, alignItems: 'center', textAlign: 'center' }}>
        <span className="tag" style={{ background: st.color }}>{st.name}</span>
        <div style={{ background: '#10262b', border: '2px solid #3a2216', padding: '6px 14px' }}><FishSprite tier={fish.tier} w={130} /></div>
        <b style={{ fontSize: 20 }}>{formatWeight(fish.weightGrams)} · #{String(fish.tokenId).padStart(4, '0')}</b>
        <div className="t">You → {valid ? shortAddr(to.trim()) : 'friend'}</div>
      </div>
      <div className="a col" style={{ left: 306, top: 62, width: 522, gap: 10 }}>
        {sent ? (
          <div className="c col" style={{ background: '#d9efc4' }}>
            <b style={{ fontSize: 20 }}>Sent ✓</b>
            <div className="t">The fish was sent to {shortAddr(to.trim())}</div>
            <button className="b g" style={{ minHeight: 52 }} onClick={onDone}>Back to my fish</button>
          </div>
        ) : (
          <>
            <div className="tm">Pick a friend from the room, or paste an address</div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {mates.length === 0 && <span className="tm">No friends from the last room. Paste an address below.</span>}
              {mates.map((m) => (
                <button key={m.address} className={`chip${to.toLowerCase() === m.address ? ' on' : ''}`} style={{ minHeight: 44 }} onClick={() => { sfx.click(); setTo(m.address) }}>
                  {m.name.toUpperCase()} · {shortAddr(m.address)}
                </button>
              ))}
            </div>
            <input className="c" aria-label="Recipient address" placeholder="0x…" spellCheck={false} autoComplete="off" value={to} onChange={(e) => setTo(e.target.value)}
              style={{ fontFamily: 'monospace', fontSize: 15, padding: 12, width: '100%', boxSizing: 'border-box' }} />
            <div className="c" style={{ background: '#f4dcb4' }}><b>Transfers cannot be undone</b><div className="t">Double-check the address before you confirm</div></div>
            {msg && <div role="alert" style={{ color: msg.cancel ? '#9fc9c4' : '#ffb4a2', fontSize: 14 }}>{msg.text}</div>}
            {to && !valid && <div style={{ color: '#ffb4a2', fontSize: 14 }}>The address must start with 0x followed by 40 characters, and cannot be your own</div>}
            <button className="b g" disabled={!valid || busy} style={{ minHeight: 56, fontSize: 20 }} onClick={go}>{busy ? 'Confirm in your wallet...' : 'Confirm transfer in wallet'}</button>
            <div className="tm">If you cancel in your wallet, the fish stays with you</div>
          </>
        )}
      </div>
    </>
  )
}
