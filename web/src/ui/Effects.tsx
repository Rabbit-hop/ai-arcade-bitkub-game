// Small visual effects used across screens: water ripples, confetti, banners. Pure CSS animations (see pixel.css).
import { useMemo, type CSSProperties } from 'react'

/** the two bobbers in the scene art sit here (844x390 canvas) */
export const BOBBERS = [{ x: 490, y: 339 }, { x: 740, y: 339 }]

export function Ripples({ points = BOBBERS, tense = false }: { points?: { x: number; y: number }[]; tense?: boolean }) {
  return (
    <>
      {points.map((p, pi) =>
        [0, 1, 2].map((i) => (
          <div key={`${pi}-${i}`} className="a" aria-hidden="true" style={{
            left: p.x, top: p.y + 4, width: tense ? 120 : 84, height: tense ? 30 : 20, borderRadius: '50%',
            border: '2px solid #cdeff2', pointerEvents: 'none',
            animation: `ripple ${tense ? 0.9 : 2.4}s ease-out ${i * (tense ? 0.3 : 0.8)}s infinite`,
          }} />
        ))
      )}
    </>
  )
}

const COLORS = ['#f2c14e', '#e0694f', '#8fcf6a', '#5fb4d9', '#e86fa0', '#f3e6c8']

export function Confetti({ x, y, count = 28, spread = 150, colors = COLORS }: { x: number; y: number; count?: number; spread?: number; colors?: string[] }) {
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5
    const r = spread * (0.5 + Math.random() * 0.7)
    return { dx: Math.cos(a) * r, dy: Math.sin(a) * r - 40, c: colors[i % colors.length], d: Math.random() * 0.15, s: 5 + Math.round(Math.random() * 4) }
  }), [count, spread, colors])
  return (
    <>
      {bits.map((b, i) => (
        <span key={i} className="a" aria-hidden="true" style={{
          left: x, top: y, width: b.s, height: b.s, background: b.c, border: '1px solid #3a2216', pointerEvents: 'none',
          ['--dx' as string]: `${b.dx}px`, ['--dy' as string]: `${b.dy}px`,
          animation: `confetti 1.1s ease-out ${b.d}s both`,
        } as CSSProperties} />
      ))}
    </>
  )
}

export function Banner({ text, color = '#f2c14e', size = 72 }: { text: string; color?: string; size?: number }) {
  return <div className="banner" style={{ color, fontSize: size }}>{text}</div>
}
