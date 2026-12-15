// B owns this file. Who is "player" before a wallet is connected.
// Design rule: no wallet needed to play; connect only when claiming fish.
// A guest id is a random lower-case 0x address kept in localStorage.
const KEY = 'kubcast.guest'
const NAME = 'kubcast.name'

export function guestAddress(): string {
  let v = localStorage.getItem(KEY)
  if (!v) {
    const b = crypto.getRandomValues(new Uint8Array(20))
    v = '0x' + [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
    localStorage.setItem(KEY, v)
  }
  return v
}
export const playerName = () => localStorage.getItem(NAME) ?? 'ผู้เล่น'
export const setPlayerName = (n: string) => localStorage.setItem(NAME, n.slice(0, 12))
