// Screen 11 · เปิดปลา (design: L11_Reveal.dc.html). Staggered reveal; legendary gets its own sound.
import { useEffect, useState } from 'react'
import type { FishItem } from '../../../shared/web3-interface'
import { TIERS, formatWeight, tierStyle } from '../game/fish'
import { sfx } from '../game/audio'
import Backdrop from './Backdrop'
import FishSprite from './FishSprite'
import MysteryFish from './scenes/MysteryFish'

interface Props { fish: FishItem[]; claimTx?: string; txUrl: (h: string) => string; onInventory: () => void }

export default function Reveal({ fish, claimTx, txUrl, onInventory }: Props) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (n >= fish.length) return
    const t = setTimeout(() => {
      const f = fish[n]
      if (f.tier === 4) sfx.legendary(); else sfx.caught()
      setN(n + 1)
    }, n === 0 ? 400 : 350)
    return () => clearTimeout(t)
  }, [n, fish])

  const best = fish.reduce((b, f, i) => (f.tier > fish[b].tier || (f.tier === fish[b].tier && f.weightGrams > fish[b].weightGrams) ? i : b), 0)
  const cols = fish.length <= 6 ? 6 : 5
  const done = n >= fish.length
  const hex = (f: FishItem) => `#${String(f.tokenId).padStart(4, '0')}`

  return (
    <>
      <Backdrop />
      <div className="a col" style={{ left: 20, right: 20, top: 12, gap: 10 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1 className="h" style={{ fontSize: 30, color: '#f2c14e' }}>{done ? 'เปิดปลาแล้ว!' : 'กำลังเปิดปลา...'}</h1>
          {claimTx ? <a className="chip" href={txUrl(claimTx)} target="_blank" rel="noreferrer">สุ่มบนเชน · tx {claimTx.slice(0, 6)}…{claimTx.slice(-4)} ↗</a> : <span className="chip" style={{ cursor: 'default' }}>สุ่มบนเชน</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gap: 8 }}>
          {fish.map((f, i) => {
            const shown = i < n
            const st = tierStyle(f.tier)
            return (
              <div key={f.tokenId} className="c col" style={{ padding: 6, gap: 4, alignItems: 'center', textAlign: 'center', outline: shown && done && i === best ? '3px solid #f3e6c8' : undefined }}>
                <span className="tag" style={{ background: shown ? st.color : '#f3e6c8', fontSize: 12 }}>{shown ? st.name : '???'}</span>
                <div style={{ background: '#10262b', width: '100%', display: 'flex', justifyContent: 'center', padding: '4px 0', border: '2px solid #3a2216' }}>
                  {shown ? <FishSprite tier={f.tier} w={cols === 6 ? 80 : 90} /> : <MysteryFish w={cols === 6 ? 80 : 90} />}
                </div>
                <b style={{ fontSize: 15 }}>{shown ? formatWeight(f.weightGrams) : '—'}</b>
                <span className="t" style={{ fontSize: 12 }}>{shown ? hex(f) : ''}</span>
              </div>
            )
          })}
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {TIERS.map((t) => <span key={t.name} className="chip" style={{ color: t.color, cursor: 'default' }}>{t.name} {t.chance}%</span>)}
        </div>
      </div>
      <button className="a b" disabled={!done} style={{ left: 20, right: 20, bottom: 14, minHeight: 52, fontSize: 20 }} onClick={() => { sfx.click(); onInventory() }}>ไปคลังปลา</button>
    </>
  )
}
