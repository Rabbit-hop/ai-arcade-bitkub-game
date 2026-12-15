// B owns this file. Display data for the 5 fish tiers (must match shared TIER_NAMES / contract tiers).
// Colours come from the Claude Design mockup (tag chips in the reveal screen).
import { TIER_NAMES } from '../../../shared/web3-interface'

export type Tier = 0 | 1 | 2 | 3 | 4

export interface TierStyle {
  name: string
  color: string // fish body and tag colour
  chance: number // percent, display only (the chain decides)
}

export const TIERS: readonly TierStyle[] = [
  { name: TIER_NAMES[0], color: '#b7c9c9', chance: 55 },
  { name: TIER_NAMES[1], color: '#5fb4d9', chance: 25 },
  { name: TIER_NAMES[2], color: '#8fcf6a', chance: 13 },
  { name: TIER_NAMES[3], color: '#f2c14e', chance: 6 },
  { name: TIER_NAMES[4], color: '#e86fa0', chance: 1 },
]

export const tierStyle = (tier: number): TierStyle => TIERS[Math.min(4, Math.max(0, tier))]

/** 12500 -> "12.5 kg" is how the contract stores grams; the design shows grams with thousands separators. */
export function formatWeight(grams: number): string {
  return `${grams.toLocaleString('en-US')} g`
}

/** m:ss, rounded up so the clock never shows 0:00 before the round is really over */
export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`
