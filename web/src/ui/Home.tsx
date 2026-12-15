// Screen 01 · Home (design: Main.dc.html)
import { useEffect, useRef, useState } from 'react'
import { createRoom } from '../lib/api'
import { playerName } from './session'
import { unlockAudio, sfx, isMuted, setMuted } from '../game/audio'
import { shortAddr } from '../game/fish'
import { TARGET_CHAIN_ID } from '../web3/chains'
import HomeScene from './scenes/HomeScene'
import { Ripples } from './Effects'

interface Props {
  onSolo: (code: string) => void
  onRoom: (mode: 'create' | 'join') => void
  onWallet: (thenSolo?: boolean) => void
  /** player already chose "solo" before being sent to connect a wallet: start it now */
  autoSolo?: boolean
  onCollection: () => void
  onShop: () => void
  onHowTo: () => void
  /** wallet address (lower-case) or null: required before any room action */
  address: string | null
  /** playing without a wallet: no collection / shop, fish are not saved */
  guest?: boolean
}

export default function Home({ onSolo, onRoom, onWallet, onCollection, onShop, onHowTo, autoSolo, address, guest }: Props) {
  const [muted, setMutedState] = useState(isMuted())
  const [picking, setPicking] = useState(!!autoSolo)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function solo() {
    unlockAudio()
    sfx.click()
    if (!address) return onWallet(true)
    setBusy(true)
    setErr(null)
    try {
      const { code } = await createRoom({ player: address!, name: playerName(), solo: true })
      onSolo(code)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not reach the server')
      setBusy(false)
    }
  }

  const auto = useRef(false)
  useEffect(() => {
    if (autoSolo && address && !auto.current) {
      auto.current = true
      void solo()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSolo, address])

  return (
    <>
      <HomeScene />
      <Ripples />
      <div className="a d" style={{ left: 24, top: 24, width: 360, height: 342, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 style={{ animation: 'bob 2.6s ease-in-out infinite', margin: 0, fontSize: 54, lineHeight: 1, color: '#f2c14e', textShadow: '0 4px 0 #3a2216', fontWeight: 600 }}>KUB CAST</h1>
        <div style={{ fontSize: 17 }}>Fish, solve puzzles, beat your friends</div>
        {!picking ? (
          <button className="b" style={{ minHeight: 56, fontSize: 22 }} onClick={() => { unlockAudio(); sfx.click(); setPicking(true) }}>Start game</button>
        ) : (
          <>
            {/* Back sits on the same row as the label so the panel fits in the 390 px tall stage */}
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <button className="chip" style={{ minHeight: 40 }} onClick={() => { sfx.click(); setPicking(false) }}>◀ Back</button>
              <span className="tm">Choose a mode</span>
            </div>
            <button className="b" style={{ minHeight: 50, fontSize: 20 }} disabled={busy} onClick={solo}>
              {busy ? 'Preparing room...' : 'Play solo'}
            </button>
            <button className="b g" style={{ minHeight: 50, fontSize: 20 }} disabled={busy} onClick={() => { sfx.click(); onRoom('create') }}>
              Multiplayer · create/join a room
            </button>
          </>
        )}
        {err ? <div style={{ fontSize: 14, color: '#ffb4a2' }} role="alert">{err} · Try again</div>
          : <div className="tm">{guest ? 'Playing as guest: fish are not saved. Connect a wallet to keep them' : address ? 'Wallet connected. Ready to play' : 'Connect a wallet, or play without one (no signing)'}</div>}
        <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          {['2–4 players', '3 min per round', TARGET_CHAIN_ID === 96 ? 'KUB Mainnet' : 'KUB Testnet'].map((t) => (
            <span key={t} className="chip" style={{ minHeight: 28, padding: '2px 8px', fontSize: 12, whiteSpace: 'nowrap' }}>{t}</span>
          ))}
        </div>
      </div>
      <button className="a chip" style={{ right: 16, top: 66, minHeight: 44, padding: '4px 14px' }} onClick={() => { sfx.click(); onHowTo() }}>How to play</button>
      {address && !guest && <button className="a chip" style={{ right: 16, top: 118, minHeight: 44, padding: '4px 14px' }} onClick={() => { sfx.click(); onCollection() }}>My fish</button>}
      {address && !guest && <button className="a chip" style={{ right: 16, top: 170, minHeight: 44, padding: '4px 14px' }} onClick={() => { sfx.click(); onShop() }}>Bait shop</button>}
      <button className="a chip" aria-pressed={muted} style={{ right: 16, top: address && !guest ? 222 : 118, minHeight: 44, padding: '4px 14px' }} onClick={() => { unlockAudio(); setMuted(!muted); setMutedState(!muted); sfx.click() }}>Sound {muted ? 'off ✕' : 'on ✓'}</button>
      <button className="a chip" style={{ right: 16, top: 14, minHeight: 44, padding: '4px 14px' }} onClick={() => onWallet()}>
        {guest ? 'Guest · Connect Wallet' : address ? shortAddr(address) : 'Connect Wallet'}
      </button>
    </>
  )
}
