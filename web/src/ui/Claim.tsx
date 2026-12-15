// Screen 10 · รับปลา (design: L10_Claim.dc.html). ticket -> claim in wallet -> wait 2 blocks -> reveal.
import { useEffect, useRef, useState } from 'react'
import type { FishItem } from '../../../shared/web3-interface'
import { getTicket } from '../lib/api'
import { fmtClock } from '../game/fish'
import { sfx } from '../game/audio'
import { isRateLimitError, isUserRejectedError, toFriendlyWeb3Error } from '../web3'
import type { Game } from './useGame'
import Backdrop from './Backdrop'

const STEPS = [
  ['ขอตั๋วจาก server', 'อัตโนมัติ ไม่ต้องเซ็นข้อความ'],
  ['ยืนยัน claim ใน Wallet', 'ธุรกรรมแบบ legacy · gas อ่านจากเชน'],
  ['รอผ่าน 2 บล็อก', 'ประมาณไม่กี่วินาที'],
  ['reveal เปิดชนิดและน้ำหนัก', 'ใครเรียกก็ได้ เกมเรียกให้'],
]
const RATE_WAIT_S = 12

interface Props {
  code: string
  count: number
  game: Game
  onBack: () => void
  onNeedWallet: () => void
  onRevealed: (fish: FishItem[], claimTx?: string, revealTx?: string) => void
}

export default function Claim({ code, count, game, onBack, onNeedWallet, onRevealed }: Props) {
  const [p, setP] = useState(0) // 0 idle, 1..4 = step in progress
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'cancel' | 'error' | 'expired' | 'rate'; text: string } | null>(null)
  const [expiry, setExpiry] = useState<number | null>(null) // unix seconds
  const [wait, setWait] = useState(0)
  const [, tick] = useState(0)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    const t = setInterval(() => { tick((n) => n + 1); setWait((w) => Math.max(0, w - 1)) }, 1000)
    return () => clearInterval(t)
  }, [])

  const secLeft = expiry ? Math.max(0, expiry - Math.floor(Date.now() / 1000)) : null
  const txs = game.claimTxs()

  async function go() {
    if (busy || wait > 0) return
    sfx.click()
    if (!game.address) return onNeedWallet()
    setMsg(null)
    setBusy(true)
    setP(1)
    try {
      if (!game.chainOk) await game.switchChain()
      const ticket = await getTicket({ roomCode: code, player: game.address })
      setExpiry(ticket.expiry)
      if (ticket.expiry <= Math.floor(Date.now() / 1000)) throw new Error('ticketexpired')
      setP(2)
      const fish = await game.fish.claimFish(
        { count: ticket.count, nonce: ticket.nonce, expiry: ticket.expiry, sig: ticket.sig },
        (s) => alive.current && setP(s === 'claiming' ? 2 : s === 'waiting' ? 3 : 4),
      )
      if (!alive.current) return
      const t = game.claimTxs()
      onRevealed(fish, t.claim, t.reveal)
    } catch (e) {
      if (!alive.current) return
      const f = toFriendlyWeb3Error(e)
      if (isUserRejectedError(e)) setMsg({ kind: 'cancel', text: 'กดยกเลิกก็ไม่เป็นไร ยังไม่ถูกตัดเงิน ลองใหม่ได้' })
      else if (isRateLimitError(e)) { setMsg({ kind: 'rate', text: `เครือข่ายช้า พักแล้วลองใหม่ใน ${RATE_WAIT_S} วินาที` }); setWait(RATE_WAIT_S) }
      else if (/expired|หมดอายุ/i.test(f.message + String(e))) setMsg({ kind: 'expired', text: 'ตั๋วหมดอายุ ขอตั๋วใหม่ได้ ปลายังอยู่ครบ' })
      else setMsg({ kind: 'error', text: f.message })
      setP(0)
      setBusy(false)
    }
  }

  const label = busy ? 'กำลังดำเนินการ...' : wait > 0 ? `รอ ${wait} วิ` : msg?.kind === 'expired' ? 'ขอตั๋วใหม่' : msg ? 'ลองอีกครั้ง' : `รับปลา ${count} ตัว`
  const status = busy ? `ขั้น ${p}/4` : msg ? 'ยังไม่สำเร็จ' : 'พร้อม'

  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} disabled={busy} onClick={onBack}>◀ กลับ</button>
        <h1 className="h">รับปลา {count} ตัว</h1>
        <span className="chip" style={{ cursor: 'default' }}>{status}</span>
      </div>
      <div className="a col" style={{ left: 16, top: 62, width: 440, gap: 8 }}>
        {STEPS.map(([t, s], i) => {
          const done = p - 1 > i, now = p - 1 === i
          return (
            <div key={t} className="c row" style={{ padding: '4px 12px', minHeight: 54, gap: 12 }}>
              <span className="ic" style={{ width: 30, height: 30, textAlign: 'center', fontWeight: 600, lineHeight: '24px', background: done ? '#8fcf6a' : now ? '#f2c14e' : '#f3e6c8' }}>{done ? '✓' : now ? '…' : '○'}</span>
              <span style={{ flex: 1, lineHeight: 1.2 }}><b>{t}</b><br /><span className="t">{s}</span></span>
            </div>
          )
        })}
      </div>
      <div className="a c col" style={{ left: 476, top: 62, width: 352, height: 254, gap: 8 }}>
        <b style={{ fontSize: 18 }}>รายละเอียด</b>
        <div className="t">ตั๋วจาก server: {count} ตัว{secLeft !== null && ` · หมดอายุใน ${fmtClock(secLeft * 1000)}`}</div>
        <div className="t">ผู้เล่นไม่ต้องเซ็นข้อความ มีแค่ 1 ธุรกรรม claim</div>
        {!game.chainOk && game.address && <div className="t" style={{ color: '#a3261d' }}>Wallet อยู่คนละเครือข่าย จะสลับเป็น KUB ให้ก่อนรับปลา</div>}
        {txs.claim && <a className="t" style={{ fontFamily: 'monospace' }} href={game.txUrl(txs.claim)} target="_blank" rel="noreferrer">tx {txs.claim.slice(0, 6)}…{txs.claim.slice(-4)} ↗ KubScan</a>}
        {msg && <div role="alert" className="t" style={{ color: msg.kind === 'cancel' ? '#1c5e8a' : '#a3261d' }}>{msg.text}</div>}
      </div>
      <button className="a b g" disabled={busy || wait > 0} onClick={go} style={{ left: 16, right: 16, bottom: 14, minHeight: 52, fontSize: 19 }}>{label}</button>
    </>
  )
}
