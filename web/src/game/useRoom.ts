// B owns this file. Polls /api/room/state (~1.5 s), keeps a server-corrected clock.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RoomState } from '../../../shared/api-types'
import { getRoomState } from '../lib/api'

export const ROOM_POLL_MS = 1500 // never faster (rate limit)
const MAX_BACKOFF_MS = 10_000

export interface UseRoom {
  room: RoomState | null
  error: string | null
  /** server-corrected "now" in ms; do not trust Date.now() directly */
  now: () => number
  /** ms until endsAt (0 when over / unknown) */
  msLeft: () => number
}

export function useRoom(code: string | null): UseRoom {
  const [room, setRoom] = useState<RoomState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const offset = useRef(0) // serverTime - clientTime

  useEffect(() => {
    if (!code) return
    let stop = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0

    const loop = async () => {
      if (stop) return
      // pause while the tab is hidden to spare the shared venue IP
      if (document.hidden) {
        timer = setTimeout(loop, ROOM_POLL_MS)
        return
      }
      const t0 = Date.now()
      try {
        const s = await getRoomState(code)
        if (stop) return
        const t1 = Date.now()
        offset.current = s.serverNow + (t1 - t0) / 2 - t1 // assume symmetric latency
        failures = 0
        setError(null)
        setRoom(s)
      } catch (e) {
        if (stop) return
        failures += 1
        setError(e instanceof Error ? e.message : 'Could not connect')
      }
      const wait = failures ? Math.min(MAX_BACKOFF_MS, ROOM_POLL_MS * 2 ** failures) : ROOM_POLL_MS
      timer = setTimeout(loop, wait)
    }
    loop()
    return () => {
      stop = true
      if (timer) clearTimeout(timer)
    }
  }, [code])

  const now = useCallback(() => Date.now() + offset.current, [])
  const msLeft = useCallback(() => (room?.endsAt ? Math.max(0, room.endsAt - (Date.now() + offset.current)) : 0), [room])
  return { room, error, now, msLeft }
}
