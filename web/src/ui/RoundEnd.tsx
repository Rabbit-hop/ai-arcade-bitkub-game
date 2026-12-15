// Screen 09 · Round end (design: L09_RoundEnd.dc.html)
import { useEffect, useState } from 'react'
import { useRoom } from '../game/useRoom'
import { sfx } from '../game/audio'
import { saveLastRoom } from './session'
import { useSolana, CLUSTER, type Proof } from '../solana'
import { shortAddr } from '../game/fish'
import Backdrop from './Backdrop'
import MysteryFish from './scenes/MysteryFish'

interface Props { code: string; address: string; guest?: boolean; onConnect: () => void; onClaim: (count: number) => void; onAgain: () => void }

export default function RoundEnd({ code, address, guest, onConnect, onClaim, onAgain }: Props) {
  const { room, error } = useRoom(code)
  const players = room?.players ?? []
  const me = players.find((p) => p.address === address)
  const mine = me?.catches ?? 0
  const winner = players[0]
  const iWon = !!winner && winner.catches > 0 && winner.address === address
  const solo = players.length <= 1
  const settled = room?.status === 'finished'
  const sol = useSolana()
  const [proof, setProof] = useState<Proof | null>(null)
  const rank = Math.max(1, players.findIndex((p) => p.address === address) + 1)
  async function writeProof() {
    sfx.click()
    try {
      setProof(await sol.writeProof({ room: code, fish: mine, rank, kubAddress: address }))
    } catch { /* the message is shown from sol.error */ }
  }

  useEffect(() => {
    if (room) saveLastRoom(code, room.players.map((p) => ({ address: p.address, name: p.name })))
  }, [room, code])

  const name = (a: string, n: string) => (a === address ? 'YOU' : n.toUpperCase())
  return (
    <>
      <Backdrop />
      <div className="a col" style={{ left: 16, top: 12, width: 440, gap: 8 }}>
        <div className="tm">{solo ? 'Round over' : 'Round over · Winner'}</div>
        <h1 style={{ margin: 0, fontSize: 46, lineHeight: 1, color: '#f2c14e', textShadow: '0 4px 0 #3a2216', fontWeight: 600 }}>
          {!room ? '...' : solo ? (mine > 0 ? 'Great job!' : 'Round over') : iWon ? 'YOU WIN!' : winner ? `${name(winner.address, winner.name)} wins` : 'Round over'}
        </h1>
        {players.slice(0, 4).map((p, i) => (
          <div key={p.address} className="c row" style={{ padding: '4px 12px', minHeight: i === 0 ? 52 : 44, background: i === 0 ? '#f2c14e' : '#f3e6c8' }}>
            <b style={{ fontSize: 22, width: 24 }}>{i + 1}</b>
            <b style={{ flex: 1, fontSize: 19 }}>{name(p.address, p.name)}</b>
            <b style={{ fontSize: 22 }}>{p.catches} fish</b>
          </div>
        ))}
        {!settled && <div role="status" style={{ color: '#f2c14e' }}>{error ? 'Cannot reach the server. Retrying...' : 'Waiting for the server to finalize...'}</div>}
        {!solo && <div className="tm">Tie-break: earliest last catch wins</div>}
      </div>

      {!guest && <div className="a col" style={{ left: 16, bottom: 12, width: 440, gap: 4 }}>
        {proof ? (
          <a className="chip" href={proof.url} target="_blank" rel="noreferrer" style={{ minHeight: 40, background: '#8fcf6a', color: '#2b1810', borderColor: '#3a2216' }}>
            ✓ Recorded on Solana {CLUSTER}{proof.mock ? ' (mock)' : ''} · {shortAddr(proof.signature)} ↗
          </a>
        ) : (
          <button className="chip" style={{ minHeight: 40, justifyContent: 'center' }} disabled={sol.busy || !room} onClick={writeProof}>
            {sol.busy ? 'Confirm in your Solana wallet...' : `Record round on Solana (${CLUSTER})`}
          </button>
        )}
        {sol.error && <div role="alert" style={{ color: '#ffb4a2', fontSize: 12 }}>{sol.error}</div>}
      </div>}
      <div className="a c col" style={{ left: 480, top: 12, width: 348, height: 360, gap: 8 }}>
        <b style={{ fontSize: 20 }}>Your fish</b>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6 }}>
          {Array.from({ length: Math.min(mine, 6) }, (_, i) => (
            <div key={i} style={{ background: '#10262b', border: '2px solid #3a2216', padding: '2px 0', display: 'flex', justifyContent: 'center' }}><MysteryFish w={80} /></div>
          ))}
        </div>
        {mine > 6 && <div className="t">+ {mine - 6} more</div>}
        <div className="t">{mine > 0 ? `${mine} still mystery fish. Claim them to roll species and weight on-chain.` : 'No fish this round.'}</div>
        <div style={{ flex: 1 }} />
        {guest ? (
          <>
            <div className="t" role="status">You played as a guest, so these fish cannot be saved. Connect a wallet and play again to keep your catch.</div>
            <button className="b g" style={{ minHeight: 56, fontSize: 20 }} onClick={() => { sfx.click(); onConnect() }}>Connect wallet</button>
          </>
        ) : (
          <button className="b g" disabled={mine < 1 || !settled} style={{ minHeight: 56, fontSize: 20 }} onClick={() => { sfx.click(); onClaim(mine) }}>
            {!settled ? 'Waiting for results...' : mine > 0 ? 'Claim fish · 1 transaction' : 'No fish to claim'}
          </button>
        )}
        <button className="b m" style={{ minHeight: 44, fontSize: 15 }} onClick={() => { sfx.click(); onAgain() }}>Play again</button>
      </div>
    </>
  )
}
