// B owns this file. Display data for the 5 fish tiers (must match shared TIER_NAMES / contract tiers).
import { TIER_NAMES } from '../../../shared/web3-interface'

export type Tier = 0 | 1 | 2 | 3 | 4

export interface TierStyle {
  name: string
  color: string // main body colour
  accent: string // fin / glow colour
  size: number // relative drawing size (1 = common)
  chance: number // percent, for display only (the chain decides)
}

export const TIERS: readonly TierStyle[] = [
  { name: TIER_NAMES[0], color: '#9fb4c7', accent: '#d9e6f2', size: 0.8, chance: 55 },
  { name: TIER_NAMES[1], color: '#3fa7a0', accent: '#a7ece6', size: 1.0, chance: 25 },
  { name: TIER_NAMES[2], color: '#3f6fd1', accent: '#b4caff', size: 1.3, chance: 13 },
  { name: TIER_NAMES[3], color: '#8a4fd6', accent: '#e0c4ff', size: 1.6, chance: 6 },
  { name: TIER_NAMES[4], color: '#ff4fa3', accent: '#00f0ff', size: 2.1, chance: 1 },
]

export const tierStyle = (tier: number): TierStyle => TIERS[Math.min(4, Math.max(0, tier))]

/** 12500 -> "12.5 kg", 640 -> "640 g" */
export function formatWeight(grams: number): string {
  if (grams >= 1000) return `${(grams / 1000).toFixed(grams >= 10000 ? 0 : 1)} kg`
  return `${grams} g`
}
