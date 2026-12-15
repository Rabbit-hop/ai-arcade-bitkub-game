// B owns this file. The fishing cycle: cast -> puzzle -> caught/escaped -> cast again.
// The server (`caught` in AnswerRes) is the only judge; this hook never decides by its own clock.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { NewPuzzleRes } from '../../../shared/api-types'
import { MAX_CATCHES } from '../../../shared/api-types'
import { answerPuzzle, newPuzzle } from '../lib/api'

export const CAST_MS = 1500
export const RESULT_MS = 1200

export type CastPhase =
  | 'casting' // rod swing animation
  | 'puzzle' // question on screen, timer running
  | 'resolving' // waiting for the server's verdict
  | 'caught' // fish pulled up
  | 'escaped' // "ปลาหลุด!"
  | 'bucketFull' // 10 caught, stop casting
  | 'over' // round finished

export interface CastLoop {
  phase: CastPhase
  puzzle: NewPuzzleRes | null
  /** performance.now() when the puzzle appeared, for the countdown bar */
  puzzleShownAt: number
  catches: number
  /** submit option 0..3 (ignored unless phase === 'puzzle') */
  choose: (choice: number) => void
}

interface Args {
  code: string
  player: string
  /** from useRoom: only fish while 'playing' */
  playing: boolean
  finished: boolean
  /** catches according to the room state, used to sync after reload */
  serverCatches: number
}

export function useCastLoop({ code, player, playing, finished, serverCatches }: Args): CastLoop {
  const [phase, setPhase] = useState<CastPhase>('casting')
  const [puzzle, setPuzzle] = useState<NewPuzzleRes | null>(null)
  const [shownAt, setShownAt] = useState(0)
  const [catches, setCatches] = useState(serverCatches)
  const busy = useRef(false)
  const alive = useRef(true)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(() => alive.current && fn(), ms))
  }

  useEffect(() => {
    alive.current = true
    const ts = timers.current
    return () => {
      alive.current = false
      ts.forEach(clearTimeout)
    }
  }, [])

  // keep our count in step with the room (e.g. after a refresh)
  useEffect(() => setCatches((c) => Math.max(c, serverCatches)), [serverCatches])

  const startCast = useCallback(() => {
    setPuzzle(null)
    setPhase('casting')
  }, [])

  // casting -> fetch puzzle in parallel with the swing animation
  useEffect(() => {
    if (finished) return setPhase('over')
    if (!playing || phase !== 'casting') return
    if (catches >= MAX_CATCHES) return setPhase('bucketFull')
    let cancelled = false
    const swing = new Promise<void>((r) => setTimeout(r, CAST_MS))
    const fetchPuzzle = (retry: boolean): Promise<NewPuzzleRes | null> =>
      newPuzzle({ roomCode: code, player }).catch(() => (retry ? fetchPuzzle(false) : null))
    Promise.all([swing, fetchPuzzle(true)]).then(([, p]) => {
      if (cancelled || !alive.current) return
      if (!p) {
        // network trouble twice: treat as a lost fish and recast
        setPhase('escaped')
        later(startCast, RESULT_MS)
        return
      }
      busy.current = false
      setPuzzle(p)
      setShownAt(performance.now())
      setPhase('puzzle')
    })
    return () => {
      cancelled = true
    }
  }, [phase, playing, finished, catches, code, player, startCast])

  // round ends: stop whatever is happening
  useEffect(() => {
    if (finished) setPhase('over')
  }, [finished])

  const resolve = useCallback(
    async (choice: number) => {
      if (!puzzle || busy.current) return
      busy.current = true
      setPhase('resolving')
      const send = () => answerPuzzle({ token: puzzle.token, choice, roomCode: code, player })
      let caught = false
      try {
        const res = await send().catch(() => send()) // one retry, then count as escaped
        caught = res.caught
        setCatches(res.catches)
      } catch {
        caught = false
      }
      if (!alive.current) return
      setPhase(caught ? 'caught' : 'escaped')
      later(startCast, RESULT_MS)
    },
    [puzzle, code, player, startCast],
  )

  const choose = useCallback(
    (choice: number) => {
      if (phase === 'puzzle') void resolve(choice)
    },
    [phase, resolve],
  )

  // time ran out locally -> send an invalid answer so the server closes the token (it will say not caught)
  useEffect(() => {
    if (phase !== 'puzzle' || !puzzle) return
    const t = setTimeout(() => void resolve(-1), puzzle.timeLimitMs)
    return () => clearTimeout(t)
  }, [phase, puzzle, resolve])

  return { phase, puzzle, puzzleShownAt: shownAt, catches, choose }
}
