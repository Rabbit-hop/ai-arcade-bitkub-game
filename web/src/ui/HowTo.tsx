// Screen 01b · วิธีเล่น (design: L01b_HowTo.dc.html)
import { useState } from 'react'
import { startSolo, errText } from './actions'
import { Bg, Header } from './parts'
import { unlockAudio, sfx } from '../game/audio'
import HowToIcon1 from './scenes/HowToIcon1'
import HowToIcon2 from './scenes/HowToIcon2'
import HowToIcon3 from './scenes/HowToIcon3'

const STEPS = [
  { n: 1, title: 'เหวี่ยงเบ็ด', text: 'กดปุ่มเหวี่ยงเบ็ด แล้วรอปลากินเบ็ด', icon: <HowToIcon1 /> },
  { n: 2, title: 'ตอบปริศนา', text: 'โจทย์เลขสั้น ๆ 4 ตัวเลือก ตอบถูกภายใน 10 วินาทีถึงจะได้ปลา', icon: <HowToIcon2 /> },
  { n: 3, title: 'รับปลาเป็น NFT', text: 'จบรอบ 3 นาที ใครได้ปลามากสุดชนะ แล้วกดรับปลาเข้าคลัง', icon: <HowToIcon3 /> },
]

export default function HowTo({ me, onBack, onSolo }: { me: string; onBack: () => void; onSolo: (code: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function start() {
    unlockAudio()
    sfx.click()
    setBusy(true)
    setErr(null)
    try {
      onSolo(await startSolo(me))
    } catch (e) {
      setErr(errText(e, 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'))
      setBusy(false)
    }
  }

  return (
    <>
      <Bg />
      <Header title="วิธีเล่น" onBack={onBack} />
      <div className="a row" style={{ left: 16, right: 16, top: 62, gap: 12, alignItems: 'stretch' }}>
        {STEPS.map((s) => (
          <div key={s.n} className="c col" style={{ flex: 1, gap: 6, alignItems: 'center', textAlign: 'center', padding: '10px 12px' }}>
            <div className="row" style={{ gap: 10 }}>
              <span style={{ width: 34, height: 34, background: '#f2c14e', border: '3px solid #3a2216', fontWeight: 600, fontSize: 22, lineHeight: '28px', textAlign: 'center' }}>{s.n}</span>
              <b style={{ fontSize: 22 }}>{s.title}</b>
            </div>
            <div style={{ height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.icon}</div>
            <div style={{ fontSize: 17, lineHeight: 1.4 }}>{s.text}</div>
          </div>
        ))}
      </div>
      <div className="a tm" style={{ left: 16, right: 16, top: 296, textAlign: 'center' }}>
        {err ? <span role="alert" style={{ color: '#ffb4a2' }}>{err} · ลองอีกครั้ง</span> : 'เล่นกับเพื่อน 2–4 คนได้ หรือเล่นคนเดียวก็ได้'}
      </div>
      <button className="a b" style={{ left: 16, right: 16, bottom: 14, minHeight: 52, fontSize: 21 }} disabled={busy} onClick={start}>
        {busy ? 'กำลังเตรียมห้อง...' : 'เข้าใจแล้ว เริ่มเล่น'}
      </button>
    </>
  )
}
