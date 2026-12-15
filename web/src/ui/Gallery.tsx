// Preview of the 5 fish tiers. Open /?screen=gallery
import { TIERS, formatWeight } from '../game/fish'
import FishSprite from './FishSprite'

const SAMPLE_G = [120, 410, 1820, 5240, 90000]

export default function Gallery() {
  return (
    <>
      <h1 className="h a" style={{ left: 24, top: 14 }}>5 fish tiers</h1>
      <div className="a row" style={{ left: 16, right: 16, top: 64, gap: 8, alignItems: 'stretch' }}>
        {TIERS.map((t, i) => (
          <div key={t.name} className="c col" style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between', height: 250, padding: 8 }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}><FishSprite tier={i} w={110} /></div>
            <span className="tag" style={{ background: t.color }}>{t.name}</span>
            <span className="t">{formatWeight(SAMPLE_G[i])} · {t.chance}%</span>
          </div>
        ))}
      </div>
    </>
  )
}
