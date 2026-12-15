// B owns this file. The fishing cycle: cast -> puzzle -> caught/escaped -> (player presses cast) -> ...
// The server (`caught` in AnswerRes) is the only judge; this hook never decides by its own clock.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { NewPuzzleRes } from '../../../shared/api-types'
import { MAX_CATCHES } from '../../../shared/api-types'
import { answerPuzzle, newPuzzle } from '../lib/api'

export const CAST_MS = 1500

export type CastPhase =
  | 'casting' // rod swing animation (puzzle is fetched in parallel)
  | 'puzzle' // question on screen, timer running
  | 'resolving' // waiting for the server's verdict
  | 'caught' // fish on the hook, waiting for "cast again"
  | 'escaped' // fish got away, waiting for "cast again"
  | 'bucketFull' // 10 caught, stop casting
  | 'over' // round finished

export type EscapeReason = 'wrong' | 'timeout' | 'late' | 'closed' | 'network'

export interface CastLoop {
  phase: CastPhase
  puzzle: NewPuzzleRes | null
  /** performance.now() when the puzzle appeared, for the countdown bar */
  puzzleShownAt: number
  /** option the player tapped (for highlighting while resolving) */
  picked: number | null
  catches: number
  reason: EscapeReason | null
  /** start a new cast (only from caught / escaped) */
  cast: () => void
  /** answer with option 0..3 (ignored unless phase === 'puzzle') */
  choose: (choice: number) => void
}

interface Args {
  code: string
  player: string
  playing: boolean
  finished: boolean
  /** catches according to the room state, used to sync after a reload */
  serverCatches: number
}

export function useCastLoop({ code, player, playing, finished, serverCatches }: Args): CastLoop {
  const [phase, setPhase] = useState<CastPhase>('casting')
  const [puzzle, setPuzzle] = useState<NewPuzzleRes | null>(null)
  const [shownAt, setShownAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [catches, setCatches] = useState(serverCatches)
  const [reason, setReason] = useState<EscapeReason | null>(null)
  const busy = useRef(false)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // keep our count in step with the room (e.g. after a refresh)
  useEffect(() => setCatches((c) => Math.max(c, serverCatches)), [serverCatches])

  // round ended: stop whatever is happening
  useEffect(() => {
    if (finished) setPhase('over')
  }, [finished])

  // casting -> fetch the puzzle in parallel with the swing animation
  useEffect(() => {
    if (phase !== 'casting' || !playing || finished) return
    let cancelled = false
    const swing = new Promise<void>((r) => setTimeout(r, CAST_MS))
    const fetchPuzzle = (retry: boolean): Promise<NewPuzzleRes | null> =>
      newPuzzle({ roomCode: code, player }).catch(() => (retry ? fetchPuzzle(false) : null))
    Promise.all([swing, fetchPuzzle(true)]).then(([, p]) => {
      if (cancelled || !alive.current) return
      if (!p) {
        // network trouble twice: the fish got away
        setReason('network')
        setPhase('escaped')
        return
      }
      busy.current = false
      setPicked(null)
      setPuzzle(p)
      setShownAt(performance.now())
      setPhase('puzzle')
    })
    return () => {
      cancelled = true
    }
  }, [phase, playing, finished, code, player])

  const resolve = useCallback(
    async (choice: number) => {
      if (!puzzle || busy.current) return
      busy.current = true
      setPicked(choice >= 0 ? choice : null)
      setPhase('resolving')
      const send = () => answerPuzzle({ token: puzzle.token, choice, roomCode: code, player })
      try {
        const res = await send().catch(() => send()) // one retry, then count as escaped
        if (!alive.current) return
        setCatches(res.catches)
        if (res.caught) {
          setReason(null)
          setPhase(res.catches >= MAX_CATCHES ? 'bucketFull' : 'caught')
        } else {
          setReason(choice < 0 ? 'timeout' : !res.correct ? 'wrong' : !res.inTime ? 'late' : 'closed')
          setPhase('escaped')
        }
      } catch {
        if (!alive.current) return
        setReason('network')
        setPhase('escaped')
      }
    },
    [puzzle, code, player],
  )

  const choose = useCallback(
    (choice: number) => {
      if (phase !== 'puzzle') return
      // memory puzzles: answers are locked while the items are still on screen
      if (puzzle?.reveal && performance.now() - shownAt < puzzle.reveal.showMs) return
      void resolve(choice)
    },
    [phase, resolve, puzzle, shownAt],
  )

  // time ran out locally -> send an invalid answer so the server closes the token (it answers "not caught")
  useEffect(() => {
    if (phase !== 'puzzle' || !puzzle) return
    const t = setTimeout(() => void resolve(-1), puzzle.timeLimitMs)
    return () => clearTimeout(t)
  }, [phase, puzzle, resolve])

  const cast = useCallback(() => {
    if (phase !== 'caught' && phase !== 'escaped') return
    if (catches >= MAX_CATCHES) return setPhase('bucketFull')
    setPuzzle(null)
    setReason(null)
    setPhase('casting')
  }, [phase, catches])

  return { phase, puzzle, puzzleShownAt: shownAt, picked, catches, reason, cast, choose }
}
