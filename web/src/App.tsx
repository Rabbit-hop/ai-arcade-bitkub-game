// Screen router for KUB CAST. One screen at a time inside the scaled 844x390 Stage.
// Rule: a wallet must be connected before creating / joining / playing (the ticket is only issued to a player in the room).
import { useCallback, useState } from 'react'
import type { FishItem } from '../../shared/web3-interface'
import Stage from './ui/Stage'
import Home from './ui/Home'
import Room from './ui/Room'
import Waiting from './ui/Waiting'
import Wallet from './ui/Wallet'
import Play from './ui/Play'
import RoundEnd from './ui/RoundEnd'
import Claim from './ui/Claim'
import Reveal from './ui/Reveal'
import Collection from './ui/Collection'
import Shop from './ui/Shop'
import HowTo from './ui/HowTo'
import Transfer from './ui/Transfer'
import States from './ui/States'
import Gallery from './ui/Gallery'
import RotateGuard from './ui/RotateGuard'
import { useGame } from './ui/useGame'
import { guestAddress } from './ui/session'

type Screen =
  | { name: 'home'; autoSolo?: boolean }
  | { name: 'wallet'; back: Screen }
  | { name: 'room'; code?: string }
  | { name: 'waiting'; code: string; size: number }
  | { name: 'play'; code: string }
  | { name: 'end'; code: string }
  | { name: 'claim'; code: string; count: number; early?: boolean }
  | { name: 'reveal'; fish: FishItem[]; tx?: string }
  | { name: 'collection' }
  | { name: 'shop' }
  | { name: 'howto' }
  | { name: 'transfer'; fish: FishItem }
  | { name: 'states' }

// a shared link like /?room=K7Q2 opens the join form with the code filled in
const q = new URLSearchParams(location.search)
const linkCode = q.get('room') ?? undefined
const preview = q.get('screen') // dev only: ?screen=gallery | states | collection

export default function App() {
  const game = useGame()
  const [screen, setScreen] = useState<Screen>(
    linkCode ? { name: 'room', code: linkCode } : preview === 'states' ? { name: 'states' } : { name: 'home' },
  )
  // "Play without wallet": fish can be caught and scored, but not saved (claim / collection / shop need a wallet)
  const [guestChosen, setGuestChosen] = useState(false)
  const go = useCallback((s: Screen) => setScreen(s), [])
  const home = useCallback(() => setScreen({ name: 'home' }), [])
  const toWallet = (back: Screen) => () => setScreen({ name: 'wallet', back })

  if (preview === 'gallery') return <Stage><Gallery /></Stage>

  // every screen after Home needs a wallet; if it vanished (disconnect / reload) send the player to connect
  const guest = guestChosen && !game.address
  const playerAddr = game.address ?? (guestChosen ? guestAddress() : null)
  const walletOnly = ['claim', 'reveal', 'collection', 'transfer', 'shop'].includes(screen.name)
  const needsWallet = walletOnly ? !game.address : !['home', 'wallet', 'states', 'room', 'howto'].includes(screen.name) && !playerAddr
  const s: Screen = needsWallet ? { name: 'wallet', back: screen.name === 'play' || screen.name === 'end' ? { name: 'home' } : screen } : screen
  const addr = playerAddr ?? ''

  return (
    <>
      <Stage>
       <div key={s.name} className="a fade" style={{ left: 0, top: 0, width: 844, height: 390 }}>
        {s.name === 'home' && (
          <Home address={playerAddr} guest={guest} onSolo={(code) => go({ name: 'play', code })} onRoom={() => go({ name: 'room' })} onWallet={(thenSolo) => go({ name: 'wallet', back: { name: 'home', autoSolo: thenSolo } })} autoSolo={s.autoSolo} onCollection={() => go({ name: 'collection' })} onShop={() => go({ name: 'shop' })} onHowTo={() => go({ name: 'howto' })} />
        )}
        {s.name === 'wallet' && <Wallet game={game} onBack={home} onDone={() => go(s.back)} onGuest={() => { setGuestChosen(true); go(s.back) }} />}
        {s.name === 'room' && (
          <Room
            initialCode={s.code}
            address={playerAddr}
            onNeedWallet={toWallet(s)}
            onBack={home}
            onEnter={(code, solo, size) => go(solo ? { name: 'play', code } : { name: 'waiting', code, size })}
          />
        )}
        {s.name === 'waiting' && <Waiting code={s.code} address={addr} size={s.size} onLeave={home} onStarted={() => go({ name: 'play', code: s.code })} />}
        {s.name === 'play' && <Play code={s.code} address={addr} guest={guest} onLeave={home} onSaveNow={(count) => go({ name: 'claim', code: s.code, count, early: true })} onFinished={() => go({ name: 'end', code: s.code })} />}
        {s.name === 'end' && <RoundEnd code={s.code} address={addr} guest={guest} onConnect={toWallet({ name: 'home' })} onClaim={(count) => go({ name: 'claim', code: s.code, count })} onAgain={() => go({ name: 'room' })} />}
        {s.name === 'claim' && (
          <Claim code={s.code} count={s.count} early={s.early} game={game} onBack={() => go(s.early ? { name: 'play', code: s.code } : { name: 'end', code: s.code })} onNeedWallet={toWallet(s)}
            onRevealed={(fish, tx) => go({ name: 'reveal', fish, tx })} />
        )}
        {s.name === 'reveal' && <Reveal fish={s.fish} claimTx={s.tx} txUrl={game.txUrl} onInventory={() => go({ name: 'collection' })} />}
        {s.name === 'collection' && <Collection address={addr} load={game.fish.loadFish} onHome={home} onTransfer={(fish) => go({ name: 'transfer', fish })} />}
        {s.name === 'howto' && <HowTo me={game.address} onBack={home} onSolo={(code) => go({ name: 'play', code })} onWallet={() => go({ name: 'wallet', back: { name: 'home', autoSolo: true } })} />}
        {s.name === 'shop' && <Shop game={game} onBack={home} />}
        {s.name === 'transfer' && <Transfer fish={s.fish} game={game} onBack={() => go({ name: 'collection' })} onDone={() => go({ name: 'collection' })} />}
        {s.name === 'states' && <States game={game} onBack={home} onWallet={toWallet({ name: 'home' })} onHome={home} />}
       </div>
      </Stage>
      <RotateGuard />
    </>
  )
}
