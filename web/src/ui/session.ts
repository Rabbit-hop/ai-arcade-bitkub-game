// B owns this file. Small bits of per-browser state.
const NAME = 'kubcast.name'
const LAST = 'kubcast.lastRoom'

export const playerName = () => localStorage.getItem(NAME) ?? 'ผู้เล่น'
export const setPlayerName = (n: string) => localStorage.setItem(NAME, n.slice(0, 12))

export interface Mate { address: string; name: string }
/** players of the last finished room, so the transfer screen can offer them as friends */
export function saveLastRoom(code: string, players: Mate[]) {
  try { sessionStorage.setItem(LAST, JSON.stringify({ code, players })) } catch { /* private mode */ }
}
export function loadLastRoom(): { code: string; players: Mate[] } | null {
  try { return JSON.parse(sessionStorage.getItem(LAST) ?? 'null') } catch { return null }
}
