// B owns this file. One fish picture per tier, drawn with the SVG from the Claude Design mockup.
// If web/public/assets/cozy-fishing/tier{0..4}.png exists (local only, gitignored: the pack licence forbids
// redistribution) it is used instead; otherwise the SVG is drawn, so the repo always runs without the pack.
import { useState } from 'react'
import { tierStyle } from '../game/fish'
import FishArt from './scenes/FishArt'

export default function FishSprite({ tier, w = 84 }: { tier: number; w?: number }) {
  const st = tierStyle(tier)
  const [png, setPng] = useState(true)
  if (png) {
    return (
      <img src={`/assets/cozy-fishing/tier${tier}.png`} width={w} height={w / 2} alt={st.name}
        style={{ imageRendering: 'pixelated', objectFit: 'contain', display: 'block' }} onError={() => setPng(false)} />
    )
  }
  return <FishArt color={st.color} w={w} />
}
