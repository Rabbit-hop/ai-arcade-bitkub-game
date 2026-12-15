// One pixel fish per tier, from the Claude Design mockup (Reveal / Inventory screens).
// The design has art for tiers 0-3 and the "?" mystery fish; tier 4 (Cyber Leviathan) has no art yet,
// so it re-uses the Swordfish drawing tinted pink with a glow until the design adds one.
import FishSardine from './fish/Sardine'
import FishMackerel from './fish/Mackerel'
import FishTuna from './fish/Tuna'
import FishSwordfish from './fish/Swordfish'

export default function FishArt({ tier, w = 84 }: { tier: number; w?: number }) {
  switch (Math.min(4, Math.max(0, tier))) {
    case 0: return <FishSardine w={w} />
    case 1: return <FishMackerel w={w} />
    case 2: return <FishTuna w={w} />
    case 3: return <FishSwordfish w={w} />
    default:
      return (
        <div style={{ filter: 'hue-rotate(305deg) saturate(1.6) drop-shadow(0 0 5px #e86fa0)', lineHeight: 0 }}>
          <FishSwordfish w={w} />
        </div>
      )
  }
}
