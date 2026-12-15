// Screen 02 · Connect Wallet (design: L02_Wallet.dc.html), with a chain choice: KUB Chain (main) or Solana (bonus).
// KUB is needed to play and claim fish (rooms, tickets and the NFT contract are on KUB); Solana is an optional extra record.
// C's modal does the real KUB wallet picking / QR.
import { useEffect, useRef, useState } from 'react'
import { MOCK } from '../lib/api'
import { sfx } from '../game/audio'
import { shortAddr } from '../game/fish'
import { useSolana, CLUSTER } from '../solana'
import type { Game } from './useGame'
import Backdrop from './Backdrop'

// Only list what can really connect on this build (decided by A): the QR / app option needs a Reown project id
// (same check as C's modal: getReownProjectId in web3/chains.ts); browser extensions are detected by the modal itself.
const HAS_REOWN = (import.meta.env.VITE_REOWN_PROJECT_ID || '').trim() !== ''
// Solana is hidden unless the build sets VITE_SOLANA=1 (it was never tested; the game works fully on KUB only).
const SHOW_SOL = import.meta.env.VITE_SOLANA === '1'
const KUB_WALLETS = [
  ...(HAS_REOWN ? [{ name: 'KUB Wallet', note: 'Phone: open the app or scan the QR', color: '#8fcf6a', hot: true }] : []),
  { name: 'Browser wallet', note: 'MetaMask, OKX, Rabby... installed in this browser', color: '#f2c14e', hot: !HAS_REOWN },
]
const SOL_WALLETS = [
  { name: 'Phantom', note: 'Detected automatically if installed', color: '#c7a6e8' },
  { name: 'Solflare', note: 'Detected automatically if installed', color: '#f2c14e' },
]

type Chain = 'kub' | 'sol'

export default function Wallet({ game, onBack, onDone, onGuest }: { game: Game; onBack: () => void; onDone: () => void; onGuest: () => void }) {
  const { address, chainOk } = game
  const sol = useSolana()
  const [chain, setChain] = useState<Chain>('kub')

  // continue by itself when KUB has just been connected (the game needs it to play)
  const hadAddress = useRef(address !== null)
  useEffect(() => {
    if (address && !hadAddress.current) onDone()
    hadAddress.current = address !== null
  }, [address, onDone])

  const chip = (on: boolean, text: string) => <span className={`chip${on ? ' on' : ''}`} style={{ cursor: 'default' }}>{text}</span>
  const tab = (id: Chain, label: string, ok: boolean) => (
    <button className={`chip${chain === id ? ' on' : ''}`} aria-pressed={chain === id} style={{ minHeight: 38, flex: 1, justifyContent: 'center', fontSize: 15 }}
      onClick={() => { sfx.click(); setChain(id) }}>
      {label}{ok ? ' ✓' : ''}
    </button>
  )

  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onBack}>◀ Back</button>
        <h1 className="h">Connect Wallet</h1>
        <span className="chip" style={{ cursor: 'default' }}>No message signing</span>
      </div>

      <div className="a row" style={{ left: 16, right: 16, top: 58, gap: 8 }}>
        {tab('kub', 'KUB Chain · main (play and claim fish)', !!address)}
        {SHOW_SOL && tab('sol', `Solana · bonus (${CLUSTER})`, !!sol.address)}
      </div>

      {chain === 'kub' ? (
        <>
          <div className="a col" style={{ left: 16, top: 104, width: 410, gap: 6 }}>
            <div className="tm">{MOCK ? 'Demo mode · mock wallet' : 'Tap a wallet to connect'}</div>
            {KUB_WALLETS.map((w) => (
              <div key={w.name} className="c row" role="button" tabIndex={0} aria-label={`Connect with ${w.name}`}
                onClick={() => { if (!address) { sfx.click(); game.connect() } }}
                onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !address) { e.preventDefault(); sfx.click(); game.connect() } }}
                style={{ gap: 10, padding: '4px 10px', minHeight: 46, cursor: address ? 'default' : 'pointer', borderColor: w.hot ? '#e0694f' : undefined }}>
                <span className="ic" style={{ background: w.color, width: 28, height: 28 }} />
                <span style={{ flex: 1, lineHeight: 1.15 }}><b style={{ fontSize: 16 }}>{w.name}</b><br /><span className="t">{w.note}</span></span>
                {w.hot && <span className="tag">Top pick</span>}
              </div>
            ))}
          </div>

          <div className="a c col" style={{ left: 446, top: 104, width: 382, height: 158, gap: 6 }}>
            <b style={{ fontSize: 17 }}>{address ? 'Connected' : 'How to connect'}</b>
            {address ? (
              <>
                <div className="t" style={{ fontFamily: 'monospace', fontSize: 15 }}>{shortAddr(address)}</div>
                <div className="t">{chainOk ? 'On the correct KUB network' : 'Wallet is on a different network. Tap "Switch to KUB" below.'}</div>
                <div style={{ flex: 1 }} />
                <button className="b m" style={{ minHeight: 36, fontSize: 14 }} onClick={() => { sfx.click(); void game.disconnect() }}>Disconnect</button>
              </>
            ) : (
              <>
                <div className="t">Desktop: pick a wallet installed in your browser (detected automatically)</div>
                <div className="t">Phone: open the KUB Wallet app and scan the QR (WalletConnect v2), or open the app directly</div>
                {game.walletError && <div role="alert" style={{ color: '#a3261d', fontSize: 14 }}>{game.walletError}</div>}
              </>
            )}
          </div>

          <div className="a row" style={{ left: 446, top: 272, width: 382, gap: 6, flexWrap: 'wrap' }}>
            {chip(!!address, `1 Connect ${address ? '✓' : ''}`)}
            {chip(!!address && chainOk, `2 Switch to KUB ${address && chainOk ? '✓' : ''}`)}
            {chip(!!address && chainOk, '3 Ready')}
          </div>
          <div className="a" style={{ left: 446, right: 16, bottom: 14 }}>
            {!address ? <div className="col" style={{ gap: 6 }}><button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); game.connect() }}>Connect KUB</button><button className="b m" style={{ width: '100%', minHeight: 40, fontSize: 15 }} onClick={() => { sfx.click(); onGuest() }}>Play without wallet (fish won't be saved)</button></div>
              : !chainOk ? <button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); void game.switchChain() }}>Switch to KUB</button>
              : <button className="b g" style={{ width: '100%' }} onClick={() => { sfx.click(); onDone() }}>Continue</button>}
          </div>
        </>
      ) : (
        <>
          <div className="a col" style={{ left: 16, top: 104, width: 410, gap: 6 }}>
            <div className="tm">{sol.available ? 'Solana wallet detected in the browser' : 'No Solana wallet found in this browser'}</div>
            {SOL_WALLETS.map((w) => (
              <div key={w.name} className="c row" style={{ gap: 10, padding: '4px 10px', minHeight: 46 }}>
                <span className="ic" style={{ background: w.color, width: 28, height: 28 }} />
                <span style={{ flex: 1, lineHeight: 1.15 }}><b style={{ fontSize: 16 }}>{w.name}</b><br /><span className="t">{w.note}</span></span>
              </div>
            ))}
            <div className="c" style={{ background: '#f4dcb4', padding: '6px 10px' }}>
              <b style={{ fontSize: 14 }}>Solana is optional</b>
              <div className="t" style={{ fontSize: 12 }}>Rooms, fish NFTs and claiming live on KUB Chain. Connect KUB to play.</div>
            </div>
          </div>

          <div className="a c col" style={{ left: 446, top: 104, width: 382, height: 158, gap: 6 }}>
            <b style={{ fontSize: 17 }}>{sol.address ? 'Solana connected' : 'What you can do'}</b>
            {sol.address ? (
              <>
                <div className="t" style={{ fontFamily: 'monospace', fontSize: 15 }}>{shortAddr(sol.address)}</div>
                <div className="t">Network {CLUSTER} · after a round you can tap "Record round on Solana"</div>
                <div style={{ flex: 1 }} />
                <button className="b m" style={{ minHeight: 36, fontSize: 14 }} onClick={() => { sfx.click(); void sol.disconnect() }}>Disconnect</button>
              </>
            ) : (
              <>
                <div className="t">Record your round result on Solana as proof (a Memo transaction with a very low fee)</div>
                <div className="t">{CLUSTER === 'devnet' ? 'Using devnet now. Get free SOL at faucet.solana.com' : `Network ${CLUSTER}`}</div>
                {sol.error && <div role="alert" style={{ color: '#a3261d', fontSize: 14 }}>{sol.error}</div>}
              </>
            )}
          </div>

          <div className="a" style={{ left: 446, right: 16, bottom: 14 }}>
            {!sol.address
              ? <button className="b" style={{ width: '100%' }} disabled={sol.busy || !sol.available} onClick={() => { sfx.click(); sol.connect().catch(() => {}) }}>{sol.busy ? 'Connecting...' : sol.available ? 'Connect Solana' : 'Install Phantom or Solflare first'}</button>
              : address
                ? <button className="b g" style={{ width: '100%' }} onClick={() => { sfx.click(); onDone() }}>Continue</button>
                : <button className="b" style={{ width: '100%' }} onClick={() => { sfx.click(); setChain('kub') }}>Connect KUB to play</button>}
          </div>
          <div className="a tm" style={{ left: 16, bottom: 14, width: 410 }}>You can connect both networks at once</div>
        </>
      )}
    </>
  )
}
