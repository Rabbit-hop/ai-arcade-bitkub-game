// The "?" fish shown for an unrevealed catch (design: Caught / Round end screens).
import FishMystery from './fish/Mystery'

export default function MysteryFish({ w = 84 }: { w?: number }) {
  return <FishMystery w={w} />
}
