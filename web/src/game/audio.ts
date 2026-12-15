// B owns this file. Tiny Web Audio sound effects, no audio files needed.
let ctx: AudioContext | null = null
let muted = false

export const setMuted = (m: boolean) => {
  muted = m
}
export const isMuted = () => muted

/** Browsers need a user gesture first: call this from the first tap/click. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* audio unsupported: stay silent */
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, slideTo?: number) {
  if (!ctx || muted) return
  const t0 = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
  gain.gain.setValueAtTime(vol, t0)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

export const sfx = {
  cast: () => tone(500, 0, 0.35, 'triangle', 0.1, 140), // whoosh down
  splash: () => tone(180, 0, 0.2, 'sawtooth', 0.06, 60),
  tick: () => tone(900, 0, 0.05, 'square', 0.04),
  caught: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.2, 'triangle', 0.12)),
  escaped: () => tone(330, 0, 0.45, 'sawtooth', 0.09, 110),
  legendary: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.1, 0.35, 'sine', 0.13)),
  click: () => tone(660, 0, 0.06, 'square', 0.05),
}
