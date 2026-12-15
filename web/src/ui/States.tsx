// Screen 14 · เมื่อมีอะไรผิดพลาด (design: L14_States.dc.html). Open with ?screen=states.
// The real flows (Claim, Transfer, Play, Home) show these same cases inline; this page lists them with working actions.
import { useState } from 'react'
import type { Game } from './useGame'
import Backdrop from './Backdrop'

interface Item { color: string; t: string; s: string; btn: string; act: () => void }

export default function States({ game, onBack, onWallet, onHome }: { game: Game; onBack: () => void; onWallet: () => void; onHome: () => void }) {
  const [note, setNote] = useState<string | null>(null)
  const items: Item[] = [
    { color: '#5fb4d9', t: 'กดยกเลิกใน Wallet', s: 'ไม่เป็นไร ยังไม่ถูกตัดเงิน', btn: 'ลองอีกครั้ง', act: () => setNote('กดปุ่มรับปลา/โอนอีกครั้งในหน้านั้นได้เลย') },
    { color: '#f2c14e', t: 'ผิด Chain', s: 'Wallet อยู่คนละเครือข่าย', btn: 'สลับเป็น KUB', act: () => (game.address ? void game.switchChain() : onWallet()) },
    { color: '#e0694f', t: 'KUB ไม่พอจ่าย gas', s: 'ต้องมี KUB เล็กน้อยตอนรับปลา', btn: 'วิธีรับ KUB', act: () => setNote('โอน KUB เข้ากระเป๋านี้เล็กน้อย (จากเพื่อนหรือกระดานเทรด) แล้วลองรับปลาอีกครั้ง') },
    { color: '#f2c14e', t: 'เครือข่ายช้า 403/429', s: 'พักแล้วลองใหม่ใน 12 วินาที', btn: 'รอ 12 วิ', act: () => setNote('ปุ่มรับปลาจะนับถอยหลัง 12 วินาทีให้เองเมื่อเจอกรณีนี้') },
    { color: '#c7a6e8', t: 'ตั๋วหมดอายุ', s: 'ขอตั๋วใหม่ได้ ปลายังอยู่ครบ', btn: 'ขอตั๋วใหม่', act: () => setNote('ในหน้ารับปลา ปุ่มจะกลายเป็น "ขอตั๋วใหม่" เมื่อตั๋วหมดอายุ') },
    { color: '#5fb4d9', t: 'ห้องหลุดการเชื่อมต่อ', s: 'ลองต่อใหม่ทุก 1.5 วินาที', btn: 'เข้าห้องใหม่', act: onHome },
    { color: '#8fcf6a', t: 'ถังเต็ม 10 / 10', s: 'ตกเพิ่มไม่ได้แล้ว ไปรับปลาได้', btn: 'ไปรับปลา', act: () => setNote('เมื่อรอบจบ ปุ่ม "รับปลา" จะขึ้นในหน้าผลลัพธ์') },
    { color: '#f3e6c8', t: 'ยังไม่เชื่อม Wallet', s: 'ต้องเชื่อมก่อนเล่นและรับปลา', btn: 'เชื่อม Wallet', act: onWallet },
  ]
  return (
    <>
      <Backdrop />
      <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
        <button className="chip" style={{ minHeight: 44 }} onClick={onBack}>◀ หน้าแรก</button>
        <h1 className="h">เมื่อมีอะไรผิดพลาด</h1>
        <span className="chip" style={{ cursor: 'default' }}>ทุกกรณีมีทางไปต่อ</span>
      </div>
      <div className="a" style={{ left: 16, right: 16, top: 62, display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
        {items.map((it) => (
          <div key={it.t} className="c row" style={{ gap: 8, padding: '5px 8px', minHeight: 68 }}>
            <span className="ic" style={{ width: 26, height: 26, background: it.color }} />
            <span style={{ flex: 1, lineHeight: 1.15 }}><b style={{ fontSize: 15 }}>{it.t}</b><div className="t" style={{ fontSize: 12, lineHeight: 1.2 }}>{it.s}</div></span>
            <button className="b" style={{ minHeight: 44, fontSize: 13, padding: '2px 6px', width: 96, flex: 'none', lineHeight: 1.1 }} onClick={it.act}>{it.btn}</button>
          </div>
        ))}
      </div>
      {note && <div className="a d" role="status" style={{ left: 16, right: 16, bottom: 12, fontSize: 14 }}>{note}</div>}
    </>
  )
}
