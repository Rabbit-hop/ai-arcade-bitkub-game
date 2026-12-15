// B owns this file. Tiny Web Audio sound effects, no audio files needed.
let ctx: AudioContext | null = null
let muted = localStorage.getItem('kubcast.muted') === '1'
let ambient: GainNode | null = null

export const setMuted = (m: boolean) => {
  muted = m
  try { localStorage.setItem('kubcast.muted', m ? '1' : '0') } catch { /* private mode */ }
  if (ambient && ctx) ambient.gain.setTargetAtTime(m ? 0 : 0.05, ctx.currentTime, 0.1)
}
export const isMuted = () => muted

/** soft looping water noise, started on the first user gesture */
function startAmbient() {
  if (!ctx || ambient) return
  const len = ctx.sampleRate * 2
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5 } // brown-ish noise
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 650
  ambient = ctx.createGain()
  ambient.gain.value = muted ? 0 : 0.05
  src.connect(lp).connect(ambient).connect(ctx.destination)
  src.start()
}

/** Browsers need a user gesture first: call this from the first tap/click. */
export function unlockAudio() {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    startAmbient()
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
  go: () => [392, 523, 784].forEach((f, i) => tone(f, i * 0.12, 0.18, 'square', 0.07)),
  bite: () => [880, 1175].forEach((f, i) => tone(f, i * 0.09, 0.1, 'square', 0.08)),
  plus: () => tone(784, 0, 0.12, 'triangle', 0.1, 1175),
  timeup: () => [523, 392, 262].forEach((f, i) => tone(f, i * 0.16, 0.3, 'triangle', 0.12)),
}
