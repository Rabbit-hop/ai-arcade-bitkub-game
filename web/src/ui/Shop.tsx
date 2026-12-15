// USDT in-game utility · golden bait shop. Pay USDT -> bait is recorded on-chain (FishShop.sol).
import { useCallback, useEffect, useState } from 'react'
import { sfx } from '../game/audio'
import { isUserRejectedError, toFriendlyWeb3Error } from '../web3'
import type { Game } from './useGame'
import Backdrop from './Backdrop'

const usdt = (units: string) => (Number(units) / 1e6).toFixed(2)

export default function Shop({ game, onBack }: { game: Game; onBack: () => void }) {
  const [info, setInfo] = useState<{ priceUnits: string; usdtBalanceUnits: string; bait: number } | null>(null)
  const [qty, setQty] = useState(1)
  const [step, setStep] = useState<'approving' | 'buying' | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [tx, setTx] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!game.address || !game.shop.available) return
    try { setInfo(await game.shop.info(game.address)) } catch (e) { setMsg({ ok: false, text: toFriendlyWeb3Error(e).message }) }
  }, [game.address, game.shop])
  useEffect(() => { void load() }, [load])

  async function buy() {
    sfx.click()
    setMsg(null)
    setTx(null)
    try {
      if (!game.chainOk) await game.switchChain()
      const hash = await game.shop.buyBait(qty, setStep)
      setTx(hash)
      setMsg({ ok: true, text: `Bought ${qty} golden bait` })
      sfx.click()
      await load()
    } catch (e) {
      setMsg({ ok: false, text: isUserRejectedError(e) ? 'Cancelled. Nothing was charged.' : toFriendlyWeb3Error(e).message })
    } finally {
      setStep(null)
    }
  }

  const total = info ? (Number(info.priceUnits) * qty) / 1e6 : 0
  const poor = info ? Number(info.usdtBalanceUnits) < Number(info.priceUnits) * qty : false

  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={() => { sfx.click(); onBack() }}>◀ Back</button>
        <h1 className="h">Bait shop</h1>
        <span className="chip" style={{ cursor: 'default' }}>Pay with USDT</span>
      </div>
      <div className="a c col" style={{ left: 16, top: 70, width: 400, height: 250, gap: 8 }}>
        <b style={{ fontSize: 18 }}>Golden bait</b>
        <div className="t">Each bait costs {info ? usdt(info.priceUnits) : '…'} USDT. Your bait is stored on-chain next to your fish.</div>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <button className="chip" style={{ minHeight: 44, minWidth: 44 }} disabled={qty <= 1 || !!step} onClick={() => setQty(qty - 1)}>−</button>
          <b style={{ fontSize: 24, minWidth: 40, textAlign: 'center' }}>{qty}</b>
          <button className="chip" style={{ minHeight: 44, minWidth: 44 }} disabled={qty >= 20 || !!step} onClick={() => setQty(qty + 1)}>+</button>
          <span className="t">Total {total.toFixed(2)} USDT</span>
        </div>
        <div className="t">You have: {info ? info.bait : '…'} bait · {info ? usdt(info.usdtBalanceUnits) : '…'} USDT</div>
        {poor && <div role="alert" style={{ color: '#a3261d', fontSize: 14 }}>Not enough USDT for this amount.</div>}
        {msg && <div role="alert" style={{ color: msg.ok ? '#2d6a2d' : '#a3261d', fontSize: 14 }}>{msg.text}</div>}
        {tx && <a className="t" href={game.txUrl(tx)} target="_blank" rel="noreferrer">View transaction on KubScan</a>}
        <div style={{ flex: 1 }} />
        {!game.shop.available
          ? <div className="t">The shop is not live on this network yet.</div>
          : <button className="b" style={{ minHeight: 48 }} disabled={!!step || poor || !info} onClick={buy}>
              {step === 'approving' ? 'Approve USDT in your wallet…' : step === 'buying' ? 'Confirm purchase in your wallet…' : `Buy ${qty} bait`}
            </button>}
      </div>
      <div className="a c col" style={{ left: 432, top: 70, width: 396, height: 250, gap: 8 }}>
        <b style={{ fontSize: 17 }}>How it works</b>
        <div className="t">1. Approve USDT (a wallet pop-up, one time per amount)</div>
        <div className="t">2. Confirm the purchase (second pop-up)</div>
        <div className="t">3. Bait appears in your balance after the transaction confirms</div>
        <div className="tm">Only USDT is charged, plus a little KUB for gas. No message signing.</div>
      </div>
    </>
  )
}
