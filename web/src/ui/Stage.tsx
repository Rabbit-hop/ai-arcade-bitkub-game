// B owns this file. Every screen is designed on an 844x390 landscape canvas; Stage scales it to fit any window.
import { useEffect, useState, type ReactNode } from 'react'
import './pixel.css'

export const W = 844
export const H = 390

function fitScale(): number {
  const vv = window.visualViewport
  const w = vv?.width ?? window.innerWidth
  const h = vv?.height ?? window.innerHeight
  return Math.min(w / W, h / H)
}

export default function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(fitScale)
  useEffect(() => {
    const on = () => setScale(fitScale())
    window.addEventListener('resize', on)
    window.visualViewport?.addEventListener('resize', on)
    return () => {
      window.removeEventListener('resize', on)
      window.visualViewport?.removeEventListener('resize', on)
    }
  }, [])
  return (
    <div className="stage">
      <div className="r" style={{ width: W, height: H, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  )
}
