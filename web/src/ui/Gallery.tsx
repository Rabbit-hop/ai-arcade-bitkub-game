// Preview of the 5 fish tiers. Open /?gallery
import { TIERS, formatWeight } from '../game/fish'
import FishSprite from './FishSprite'

const SAMPLE_G = [450, 1800, 7200, 25000, 90000]

export default function Gallery() {
  return (
    <>
      <h1 className="h a" style={{ left: 24, top: 14 }}>ปลา 5 ระดับ</h1>
      <div className="a row" style={{ left: 16, right: 16, top: 64, gap: 8, alignItems: 'stretch' }}>
        {TIERS.map((t, i) => (
          <div key={t.name} className="c col" style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between', height: 250, padding: 8 }}>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}><FishSprite tier={i} /></div>
            <b style={{ fontSize: 15, textAlign: 'center' }}>{t.name}</b>
            <span className="t">{formatWeight(SAMPLE_G[i])} · {t.chance}%</span>
          </div>
        ))}
      </div>
    </>
  )
}
