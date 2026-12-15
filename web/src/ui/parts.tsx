// B owns this file. Small pieces shared by screens (from the design kit).
import type { ReactNode } from 'react'

/** Full-screen scene image, optionally dimmed like the design (opacity .86 for menu screens). */
export function Bg({ src = '/scene.png', dim = 0.86 }: { src?: string; dim?: number }) {
  return (
    <>
      <img className="a" alt="" src={src} style={{ left: 0, top: 0, width: 844, height: 390, imageRendering: 'pixelated' }} />
      {dim > 0 && <div className="a" style={{ left: 0, top: 0, width: 844, height: 390, background: '#10262b', opacity: dim }} />}
    </>
  )
}

/** Pixel-corner button (.pp outer, .pi inner) used on the home screen. */
export function PixelBtn({ children, bg = '#f3e6c8', onClick, disabled }: { children: ReactNode; bg?: string; onClick?: () => void; disabled?: boolean }) {
  return (
    <button className="pp" onClick={onClick} disabled={disabled}>
      <span className="pi" style={{ background: bg }}>{children}</span>
    </button>
  )
}

/** Header row: back chip, centred title, optional right element (keeps the title centred). */
export function Header({ title, onBack, backLabel = '◀ กลับ', right }: { title: string; onBack: () => void; backLabel?: string; right?: ReactNode }) {
  return (
    <div className="a row" style={{ left: 16, top: 10, right: 16, justifyContent: 'space-between' }}>
      <button className="chip" style={{ minHeight: 44, fontSize: 17 }} onClick={onBack}>{backLabel}</button>
      <h1 className="h" style={{ fontSize: 28 }}>{title}</h1>
      {right ?? <span style={{ width: 84 }} />}
    </div>
  )
}
