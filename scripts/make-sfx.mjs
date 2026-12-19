// Original sound effects, synthesised here instead of recorded, so they share
// one soft, watery character and carry no third-party licence.
//
//   node scripts/make-sfx.mjs              writes public/audio/<name>.mp3 (needs ffmpeg)
//   node scripts/make-sfx.mjs card-place   only the named effects
//
// Every effect starts with a short fade-in (no clicks) and is scaled to its own
// peak level, so quiet cues such as a wrong answer stay gentle.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RATE = 44100
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Fixed-seed noise, so every run writes the same files.
let seed = 7
const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 31 - 1 }
const note = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.51, G6: 1567.98, A4: 440, 'F#4': 369.99 }

// A sine whose pitch follows pitch(t), with a few harmonics, a soft attack and
// an exponential fade (decay is the time constant in seconds).
const voice = (out, at, length, pitch, { gain = 1, attack = .004, decay = .05, harmonics = [[2, .12]] } = {}) => {
  const start = Math.round(at * RATE)
  let phase = 0
  for (let i = 0; i < length * RATE && start + i < out.length; i++) {
    const t = i / RATE
    phase += 2 * Math.PI * pitch(t) / RATE
    let value = Math.sin(phase)
    for (const [ratio, amp] of harmonics) value += amp * Math.sin(ratio * phase)
    out[start + i] += gain * Math.min(1, t / attack) * Math.exp(-t / decay) * value
  }
}
// Pitch that slides from one frequency towards another, like a bubble.
const towards = (from, to, tau) => t => to + (from - to) * Math.exp(-t / tau)

// A struck bar: partials that die away at their own rates (marimba-like).
const strike = (out, at, freq, { gain = 1, decay = 6, partials = [[1, 1, 1], [4, .22, 3.2], [9.8, .04, 7]] } = {}) => {
  const start = Math.round(at * RATE)
  for (let i = 0; start + i < out.length; i++) {
    const t = i / RATE
    let value = 0
    for (const [ratio, amp, rate] of partials) value += amp * Math.exp(-decay * rate * t) * Math.sin(2 * Math.PI * freq * ratio * t)
    out[start + i] += gain * Math.min(1, t / .003) * value
  }
}

// Noise through a band-pass whose centre glides from one frequency to another.
// Two filter stages in a row, so little hiss leaks above the band.
const breath = (out, at, length, { from, to, q = 1.2, gain = 1, shape }) => {
  const start = Math.round(at * RATE), count = Math.round(length * RATE)
  const stages = [[0, 0, 0, 0], [0, 0, 0, 0]]
  for (let i = 0; i < count && start + i < out.length; i++) {
    const progress = i / count
    const w = 2 * Math.PI * from * (to / from) ** progress / RATE, alpha = Math.sin(w) / (2 * q)
    let x = noise()
    for (const stage of stages) {
      const [x1, x2, y1, y2] = stage
      const y = (alpha * x - alpha * x2 + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / (1 + alpha)
      stage[0] = x; stage[1] = x1; stage[2] = y; stage[3] = y1
      x = y
    }
    out[start + i] += gain * shape(progress) * x
  }
}
const swell = power => progress => Math.sin(Math.PI * progress) ** power

// name: [length in seconds, peak level in dBFS, draw(samples)]
export const effects = {
  // A rising bubble: a word joins the message.
  'card-place': [.17, -6, out => {
    voice(out, 0, .17, towards(380, 820, .03), { decay: .05 })
    voice(out, .012, .08, towards(760, 1600, .02), { gain: .15, decay: .02 })
  }],
  // The same bubble falling back: a word leaves.
  'card-remove': [.17, -9, out => voice(out, 0, .17, towards(820, 360, .035), { decay: .05 })],
  // Four rising notes (C E G C).
  success: [.9, -4, out => {
    ;['C5', 'E5', 'G5'].forEach((name, i) => strike(out, i * .075, note[name], { gain: .9 }))
    strike(out, .225, note.C6, { gain: .8 })
  }],
  // A soft "hmm-mm", falling: try again, never a buzzer.
  retry: [.55, -11, out => {
    const soft = { attack: .02, decay: .14, harmonics: [[2, .12], [3, .04]] }
    voice(out, 0, .3, () => note.A4, soft)
    voice(out, .16, .39, () => note['F#4'], soft)
  }],
  // A swish of water with a small bubble at the end.
  swim: [.48, -8, out => {
    breath(out, 0, .42, { from: 450, to: 1300, q: 1.4, shape: swell(1.5) })
    voice(out, .3, .16, towards(500, 900, .025), { gain: .25, decay: .04 })
  }],
  // A squishy boing when Squidly is poked.
  poke: [.34, -6, out => voice(out, 0, .34,
    t => 330 * (1 - .25 * (1 - Math.exp(-t / .08))) * (1 + .12 * Math.exp(-t / .12) * Math.sin(2 * Math.PI * 16 * t)),
    { attack: .003, decay: .1, harmonics: [[2, .25]] })],
  // Mini-games. A card or a pipe turning.
  flip: [.09, -10, out => {
    breath(out, 0, .07, { from: 2600, to: 1800, q: 2, shape: p => p < .15 ? p / .15 : (1 - p) ** 2 })
    voice(out, .005, .04, () => 1400, { gain: .2, decay: .01 })
  }],
  // One bright note for a pearl, a right answer or a clean turn. The game
  // plays it faster for each one in a row, so a streak climbs a scale.
  ding: [.4, -7, out => strike(out, 0, note.G5, { decay: 7 })],
  // One small bubble when Squidly changes lane.
  step: [.09, -13, out => voice(out, 0, .09, towards(520, 900, .02), { decay: .03, harmonics: [[2, .1]] })],
  // A soft thud: a rock, a wrong answer or a missed turn.
  bump: [.17, -9, out => {
    voice(out, 0, .17, towards(200, 120, .04), { decay: .05, harmonics: [[2, .35], [3, .1]] })
    breath(out, 0, .05, { from: 400, to: 300, q: .8, gain: .3, shape: p => (1 - p) ** 2 })
  }],
  // Three, two, one: a short wooden tick, also used when time is nearly up.
  tick: [.09, -11, out => voice(out, 0, .09, () => note.A5, { attack: .002, decay: .022, harmonics: [[2, .3], [3, .12]] })],
  // Go!
  go: [.5, -6, out => { strike(out, 0, note.G5); strike(out, .07, note.C6) }],
  // A quick climbing sparkle: a stage is cleared.
  found: [1.1, -5, out => ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'].forEach((name, i) => strike(out, i * .05, note[name], { gain: .6 + i * .08, decay: 5 }))],
  // The last stage is cleared: a run up the chord, then the chord itself.
  fanfare: [1.7, -4, out => {
    ;['C5', 'E5', 'G5', 'C6', 'E6'].forEach((name, i) => strike(out, i * .08, note[name], { gain: .7, decay: 5 }))
    ;['C6', 'E6', 'G6'].forEach(name => strike(out, .5, note[name], { gain: .6, decay: 2.2 }))
  }],
  // Out of time or out of hearts: three soft notes falling. Never a buzzer.
  lose: [.75, -10, out => {
    const soft = { attack: .015, decay: .12, harmonics: [[2, .15], [3, .05]] }
    ;['E5', 'C5', 'A4'].forEach((name, i) => voice(out, i * .17, .4, () => note[name], soft))
  }],
}

const wav = samples => {
  const data = Buffer.alloc(44 + samples.length * 2)
  data.write('RIFF', 0); data.writeUInt32LE(36 + samples.length * 2, 4); data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22)
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34)
  data.write('data', 36); data.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((value, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), 44 + i * 2))
  return data
}

export const render = name => {
  const [length, peakDb, draw] = effects[name]
  const samples = new Float32Array(Math.ceil(length * RATE))
  draw(samples)
  // A 6 ms fade-out, then scale to the effect's own peak.
  const fade = Math.round(.006 * RATE)
  for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade
  const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0) || 1
  const scale = 10 ** (peakDb / 20) / peak
  return samples.map(value => value * scale)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(effects)
  const work = mkdtempSync(join(tmpdir(), 'squidly-sfx-'))
  try {
    for (const name of names) {
      if (!effects[name]) throw new Error(`Unknown effect: ${name}`)
      const source = join(work, `${name}.wav`)
      writeFileSync(source, wav(render(name)))
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', source, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', join(root, 'public/audio', `${name}.mp3`)])
      console.log(`✓ ${name}.mp3`)
    }
  } finally { rmSync(work, { recursive: true, force: true }) }
}
