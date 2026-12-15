// B owns this file. Typed client for every endpoint in shared/api-types.ts.
// VITE_MOCK_API=1 -> fully local fake server (no API needed).
import type {
  AnswerReq, AnswerRes, CreateRoomReq, CreateRoomRes, JoinRoomReq, NewPuzzleReq,
  NewPuzzleRes, RoomPlayer, RoomState, StartRoomReq, TicketReq, TicketRes,
} from '../../../shared/api-types'
import { MAX_CATCHES, MAX_PLAYERS, PUZZLE_TIME_MS, ROUND_MS } from '../../../shared/api-types'

export const MOCK = import.meta.env.VITE_MOCK_API === '1'

// mock only: shorten the round for testing with ?round=20 (seconds) or VITE_MOCK_ROUND_MS
const MOCK_ROUND_MS =
  (Number(new URLSearchParams(location.search).get('round')) || 0) * 1000 || Number(import.meta.env.VITE_MOCK_ROUND_MS) || ROUND_MS

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

// ---------------------------------------------------------------- real client

async function request<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  try {
    const res = await fetch(path, init)
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new ApiError((body as { error?: string }).error ?? `HTTP ${res.status}`, res.status)
    return body as T
  } catch (e) {
    // network failure (not an API error): retry once, then give up
    if (retry && !(e instanceof ApiError)) return request<T>(path, init, false)
    throw e
  }
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

const lc = (a: string) => a.toLowerCase()

// ---------------------------------------------------------------- public API

export function createRoom(req: CreateRoomReq): Promise<CreateRoomRes> {
  const r = { ...req, player: lc(req.player) }
  return MOCK ? mock.createRoom(r) : post('/api/room/create', r)
}
export function joinRoom(req: JoinRoomReq): Promise<void> {
  const r = { ...req, code: req.code.toUpperCase(), player: lc(req.player) }
  return MOCK ? mock.joinRoom(r) : post('/api/room/join', r)
}
export function startRoom(req: StartRoomReq): Promise<void> {
  const r = { ...req, code: req.code.toUpperCase(), player: lc(req.player) }
  return MOCK ? mock.startRoom(r) : post('/api/room/start', r)
}
export function getRoomState(code: string): Promise<RoomState> {
  const c = code.toUpperCase()
  return MOCK ? mock.getRoomState(c) : request(`/api/room/state?code=${encodeURIComponent(c)}`)
}
export function newPuzzle(req: NewPuzzleReq): Promise<NewPuzzleRes> {
  const r = { ...req, roomCode: req.roomCode.toUpperCase(), player: lc(req.player) }
  return MOCK ? mock.newPuzzle(r) : post('/api/puzzle/new', r)
}
export function answerPuzzle(req: AnswerReq): Promise<AnswerRes> {
  const r = { ...req, roomCode: req.roomCode.toUpperCase(), player: lc(req.player) }
  return MOCK ? mock.answerPuzzle(r) : post('/api/puzzle/answer', r)
}
export function getTicket(req: TicketReq): Promise<TicketRes> {
  const r = { ...req, roomCode: req.roomCode.toUpperCase(), player: lc(req.player) }
  return MOCK ? mock.getTicket(r) : post('/api/ticket', r)
}

// ---------------------------------------------------------------- mock server

interface MockRoom {
  code: string
  status: RoomState['status']
  host: string
  players: RoomPlayer[]
  startsAt?: number
  endsAt?: number
}
interface MockPuzzle { answerIndex: number; issuedAt: number; roomCode: string; player: string }

const rooms = new Map<string, MockRoom>()
const puzzles = new Map<string, MockPuzzle>()
const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms))
const rand = (n: number) => Math.floor(Math.random() * n)
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const BOTS = [
  { address: '0x00000000000000000000000000000000000b0001', name: 'Goldfish (bot)', rate: 0.045 },
  { address: '0x00000000000000000000000000000000000b0002', name: 'Little Shark (bot)', rate: 0.03 },
]

function fail(msg: string, status = 400): never {
  throw new ApiError(msg, status)
}
function getRoom(code: string): MockRoom {
  const r = rooms.get(code)
  if (!r) fail('Room not found', 404)
  return r
}
function startNow(room: MockRoom) {
  room.status = 'playing'
  room.startsAt = Date.now()
  room.endsAt = room.startsAt + MOCK_ROUND_MS
}
/** Bots catch fish over time; status flips to finished when the clock runs out. */
function tick(room: MockRoom) {
  const now = Date.now()
  if (room.status === 'playing' && room.endsAt && now >= room.endsAt) room.status = 'finished'
  if (room.status === 'playing' && room.startsAt) {
    const elapsed = Math.min(now, room.endsAt ?? now) - room.startsAt
    for (const b of BOTS) {
      const p = room.players.find((x) => x.address === b.address)
      if (!p) continue
      const target = Math.min(MAX_CATCHES, Math.floor((elapsed / 1000) * b.rate))
      if (target > p.catches) {
        p.catches = target
        p.lastCatchAt = now
      }
    }
  }
  room.players.sort((a, b) => b.catches - a.catches || (a.lastCatchAt ?? Infinity) - (b.lastCatchAt ?? Infinity))
}

function makePuzzle(): { question: string; options: string[]; answerIndex: number } {
  const a = 2 + rand(12)
  const b = 2 + rand(12)
  const answer = a * b
  const set = new Set<number>([answer])
  while (set.size < 4) set.add(Math.max(1, answer + (rand(11) - 5) * 2 + (rand(2) ? 1 : -1)))
  const options = [...set].sort(() => Math.random() - 0.5)
  return { question: `${a} × ${b} = ?`, options: options.map(String), answerIndex: options.indexOf(answer) }
}

/** mock only: end the round now (used by the demo button) */
export function mockEndRoom(code: string) {
  const r = rooms.get(code.toUpperCase())
  if (r) {
    r.endsAt = Date.now() - 1
    r.status = 'finished'
  }
}

const mock = {
  async createRoom(req: CreateRoomReq): Promise<CreateRoomRes> {
    await delay()
    let code = ''
    do code = Array.from({ length: 4 }, () => CODE_CHARS[rand(CODE_CHARS.length)]).join('')
    while (rooms.has(code))
    const room: MockRoom = {
      code, status: 'lobby', host: req.player,
      players: [{ address: req.player, name: req.name || 'Me', catches: 0 }],
    }
    if (!req.solo) {
      // two fake friends so the lobby and ranking look alive
      for (const b of BOTS) room.players.push({ address: b.address, name: b.name, catches: 0 })
    } else startNow(room)
    rooms.set(code, room)
    return { code }
  },
  async joinRoom(req: JoinRoomReq): Promise<void> {
    await delay()
    const room = getRoom(req.code)
    if (room.status !== 'lobby') fail('The room has already started')
    if (room.players.some((p) => p.address === req.player)) return
    if (room.players.length >= MAX_PLAYERS) fail('The room is full')
    room.players.push({ address: req.player, name: req.name || 'Player', catches: 0 })
  },
  async startRoom(req: StartRoomReq): Promise<void> {
    await delay()
    const room = getRoom(req.code)
    if (room.host !== req.player) fail('Only the host can do that', 403)
    if (room.status === 'lobby') startNow(room)
  },
  async getRoomState(code: string): Promise<RoomState> {
    await delay(60)
    const room = getRoom(code)
    tick(room)
    return {
      code: room.code, status: room.status, host: room.host,
      players: room.players.map((p) => ({ ...p })),
      startsAt: room.startsAt, endsAt: room.endsAt, serverNow: Date.now(),
    }
  },
  async newPuzzle(req: NewPuzzleReq): Promise<NewPuzzleRes> {
    await delay()
    const room = getRoom(req.roomCode)
    tick(room)
    if (room.status !== 'playing') fail('This round is over')
    const p = makePuzzle()
    const token = crypto.randomUUID()
    puzzles.set(token, { answerIndex: p.answerIndex, issuedAt: Date.now(), roomCode: req.roomCode, player: req.player })
    return { token, kind: 'math', question: p.question, options: p.options, timeLimitMs: PUZZLE_TIME_MS }
  },
  async answerPuzzle(req: AnswerReq): Promise<AnswerRes> {
    await delay()
    const pz = puzzles.get(req.token)
    if (!pz) fail('This puzzle expired or was already used')
    puzzles.delete(req.token) // single use, like the real server
    const room = getRoom(req.roomCode)
    tick(room)
    const me = room.players.find((p) => p.address === req.player)
    if (!me) fail('You are not in this room', 403)
    const correct = req.choice === pz.answerIndex
    const inTime = Date.now() - pz.issuedAt <= PUZZLE_TIME_MS + 1500
    const caught = correct && inTime && room.status === 'playing' && me.catches < MAX_CATCHES
    if (caught) {
      me.catches += 1
      me.lastCatchAt = Date.now()
    }
    return { correct, inTime, caught, catches: me.catches }
  },
  async getTicket(req: TicketReq): Promise<TicketRes> {
    await delay()
    const room = getRoom(req.roomCode)
    tick(room)
    if (room.status !== 'finished') fail('The round is not over yet')
    const me = room.players.find((p) => p.address === req.player)
    if (!me || me.catches < 1) fail('No fish to claim')
    return {
      count: me.catches, nonce: String(Date.now()),
      expiry: Math.floor(Date.now() / 1000) + 600, sig: '0x' + '00'.repeat(65),
    }
  },
}
