// B owns this file. Small bits of per-browser state.
const NAME = 'kubcast.name'
const LAST = 'kubcast.lastRoom'

export const playerName = () => localStorage.getItem(NAME) ?? 'Player'
export const setPlayerName = (n: string) => localStorage.setItem(NAME, n.slice(0, 12))

export interface Mate { address: string; name: string }
/** players of the last finished room, so the transfer screen can offer them as friends */
export function saveLastRoom(code: string, players: Mate[]) {
  try { sessionStorage.setItem(LAST, JSON.stringify({ code, players })) } catch { /* private mode */ }
}
export function loadLastRoom(): { code: string; players: Mate[] } | null {
  try { return JSON.parse(sessionStorage.getItem(LAST) ?? 'null') } catch { return null }
}

/** Address used when a player chooses to play WITHOUT a wallet. Random, per browser, never a real account:
 *  guests can play but their fish cannot be saved (a ticket is only valid for the wallet that caught them). */
export function guestAddress(): string {
  const K = 'kubcast.guest'
  try {
    const have = localStorage.getItem(K)
    if (have && /^0x[0-9a-f]{40}$/.test(have)) return have
  } catch { /* private mode: fall through to a new one */ }
  const b = crypto.getRandomValues(new Uint8Array(20))
  const a = '0x' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(K, a) } catch { /* private mode */ }
  return a
}
