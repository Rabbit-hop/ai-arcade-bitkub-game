// Screen 12 · My fish (design: L12_Inventory.dc.html)
import { useCallback, useEffect, useState } from 'react'
import type { FishItem } from '../../../shared/web3-interface'
import { formatWeight, shortAddr, tierStyle } from '../game/fish'
import { sfx } from '../game/audio'
import { explorerAddressUrl } from '../web3'
import Backdrop from './Backdrop'
import FishSprite from './FishSprite'

const COOLDOWN_S = 12 // never poll the chain faster than this

interface Props {
  address: string
  load: (address: string) => Promise<FishItem[]>
  onHome: () => void
  onTransfer: (f: FishItem) => void
}

export default function Collection({ address, load, onHome, onTransfer }: Props) {
  const [fish, setFish] = useState<FishItem[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const [cool, setCool] = useState(0)

  const refresh = useCallback(async () => {
    setErr(null)
    setCool(COOLDOWN_S)
    try {
      // newest first (token ids grow with time)
      const list = (await load(address)).slice().sort((a, b) => (BigInt(b.tokenId) > BigInt(a.tokenId) ? 1 : -1))
      setFish(list)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not load your fish')
      setFish((f) => f ?? [])
    }
  }, [address, load])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (cool <= 0) return
    const t = setTimeout(() => setCool((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cool])

  const cur = fish?.find((f) => f.tokenId === sel) ?? fish?.[0]
  const st = cur ? tierStyle(cur.tier) : null

  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onHome}>◀ Home</button>
        <h1 className="h">My fish</h1>
        <span className="chip" style={{ cursor: 'default' }}>{shortAddr(address)} · Fish {fish?.length ?? '…'}</span>
      </div>

      <div className="a" style={{ left: 16, top: 62, width: 520, maxHeight: 270, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8, alignContent: 'start' }}>
        {fish === null && <div className="tm" style={{ gridColumn: '1/-1' }}>Loading your fish...</div>}
        {fish?.length === 0 && <div className="c" style={{ gridColumn: '1/-1' }}>No fish yet. Play a round, then come back to claim.</div>}
        {fish?.map((f) => (
          <button key={f.tokenId} className="c col" onClick={() => { sfx.click(); setSel(f.tokenId) }}
            style={{ padding: '4px 6px', gap: 2, alignItems: 'center', cursor: 'pointer', font: 'inherit', outline: f.tokenId === cur?.tokenId ? '4px solid #e0694f' : undefined }}>
            <div style={{ background: '#10262b', width: '100%', display: 'flex', justifyContent: 'center', border: '2px solid #3a2216' }}><FishSprite tier={f.tier} w={80} /></div>
            <b style={{ fontSize: 13, lineHeight: 1.1 }}>{tierStyle(f.tier).name}</b>
            <span className="t" style={{ fontSize: 12 }}>{formatWeight(f.weightGrams)}</span>
          </button>
        ))}
      </div>

      <div className="a row" style={{ left: 16, bottom: 14, gap: 8 }}>
        <button className="chip" style={{ minHeight: 44 }} disabled={cool > 0} onClick={() => { sfx.click(); void refresh() }}>{cool > 0 ? `Refresh (${cool})` : 'Refresh'}</button>
        {err && <span role="alert" style={{ color: '#ffb4a2', fontSize: 14 }}>{err}</span>}
      </div>

      <div className="a c col" style={{ left: 556, top: 62, width: 272, height: 318, gap: 6, alignItems: 'center', textAlign: 'center' }}>
        {cur && st ? (
          <>
            <span className="tag" style={{ background: st.color }}>{st.name}</span>
            <div style={{ background: '#10262b', border: '2px solid #3a2216', padding: '6px 14px' }}><FishSprite tier={cur.tier} w={130} /></div>
            <b style={{ fontSize: 20 }}>{formatWeight(cur.weightGrams)} · #{String(cur.tokenId).padStart(4, '0')}</b>
            <div className="t">Chance {st.chance}% per roll</div>
            <div style={{ flex: 1 }} />
            <button className="b" style={{ width: '100%', minHeight: 48 }} onClick={() => { sfx.click(); onTransfer(cur) }}>Send to a friend</button>
            <a className="b m" href={explorerAddressUrl(address)} target="_blank" rel="noreferrer" style={{ width: '100%', minHeight: 44, fontSize: 15 }}>View on KubScan ↗</a>
          </>
        ) : <div className="t" style={{ margin: 'auto' }}>{fish === null ? 'Loading...' : 'Select a fish to see details'}</div>}
      </div>
    </>
  )
}
