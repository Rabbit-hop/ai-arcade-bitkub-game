// B owns this file. One fish picture per tier.
// If web/public/assets/cozy-fishing/tier{0..4}.png exists (local only, gitignored: the pack licence forbids
// redistribution) it is used; otherwise a pixel-art SVG fish is drawn, so the repo always runs without the pack.
import { useState } from 'react'
import { tierStyle } from '../game/fish'

// 12 x 7 pixel fish, 1 = body, 2 = fin/accent, 3 = eye
const GRID = [
  '000000220000',
  '000011112000',
  '021111111100',
  '221111111310',
  '021111111100',
  '000011112000',
  '000000220000',
]

export default function FishSprite({ tier, px = 6, flip = false }: { tier: number; px?: number; flip?: boolean }) {
  const st = tierStyle(tier)
  const [png, setPng] = useState(true)
  const size = Math.round(12 * px * st.size)
  const style = flip ? { transform: 'scaleX(-1)' } : undefined
  if (png) {
    return (
      <img src={`/assets/cozy-fishing/tier${tier}.png`} width={size} height={size} alt={st.name}
        style={{ imageRendering: 'pixelated', objectFit: 'contain', ...style }} onError={() => setPng(false)} />
    )
  }
  return (
    <svg width={size} height={Math.round(7 * px * st.size)} viewBox="0 0 12 7" shapeRendering="crispEdges" role="img" aria-label={st.name} style={style}>
      {GRID.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === '0' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={c === '1' ? st.color : c === '2' ? st.accent : '#2a1f3d'} />,
        ),
      )}
    </svg>
  )
}
