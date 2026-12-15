// B owns this file. Shared actions used by several screens.
import { createRoom } from '../lib/api'
import { playerName } from './session'

/** Creates a private room of one that starts immediately (solo = same code path as multiplayer). */
export async function startSolo(player: string): Promise<string> {
  const { code } = await createRoom({ player, name: playerName(), solo: true })
  return code
}

export const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)
