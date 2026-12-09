// Builds the real violin timbre (FR-AU-02, P1) from the University of Iowa Musical Instrument
// Samples (Violin 2012, arco ff; https://theremin.music.uiowa.edu/MIS.html, free for any use).
//
// Usage: node scripts/build-violin-samples.mjs <dir with Violin.arco.ff.*.stereo.aif>
//
// For each chosen note the script:
// 1. decodes to mono (ffmpeg must be on PATH),
// 2. tracks pitch every 5 ms and resamples with a time-varying rate so the note sits exactly on
//    its equal-tempered pitch (A4 = 440 Hz) with no drift or vibrato: the app's answers are
//    judged in cents, so the reference must be exact,
// 3. keeps the bow attack plus up to ~1.9 s, normalises the sustain RMS, and bakes a crossfaded
//    loop (a whole number of periods) so drones can hold the note indefinitely,
// 4. writes public/samples/violin/<note>.wav (16-bit mono 44.1 kHz) and src/audio/violinSamples.ts.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PitchDetector } from 'pitchy'

const rawDir = process.argv[2]
if (!rawDir) {
  console.error('Usage: node scripts/build-violin-samples.mjs <raw sample dir>')
  process.exit(1)
}

const SR = 44100
const OUT_DIR = 'public/samples/violin'
const MANIFEST = 'src/audio/violinSamples.ts'
/** One note every 3 semitones from G3, so no note is shifted by more than 150 cents. */
const CHOSEN = [
  ['G3', 'sulG'],
  ['Bb3', 'sulG'],
  ['Db4', 'sulG'],
  ['E4', 'sulD'],
  ['G4', 'sulD'],
  ['Bb4', 'sulA'],
  ['Db5', 'sulA'],
  // Open E: the A-string E5 recording has a 2nd harmonic 10 dB above the fundamental and sounds
  // cracked. The open-string take swells and is released early, so it starts earlier, is cut
  // before the release and has its swell flattened.
  ['E5', 'sulE', { onset: 0.3, endLevel: 0.4, flatten: true }],
  ['G5', 'sulE'],
  ['Bb5', 'sulE'],
  ['Db6', 'sulE'],
  ['E6', 'sulE'],
  ['G6', 'sulE'],
  ['Bb6', 'sulE'],
  ['Db7', 'sulE'],
]
const TARGET_RMS = 0.1 // −20 dBFS over the sustain
/** Crest factor ≤ 3 so the app can match other timbres' loudness without clipping. */
const PEAK_LIMIT = 0.3
const MAX_CLIP_S = 1.9

const PC = { C: 0, Db: 1, D: 2, Eb: 3, E: 4, F: 5, Gb: 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }
const midiOf = (note) => {
  const m = /^([A-G]b?)(\d)$/.exec(note)
  return 12 * (Number(m[2]) + 1) + PC[m[1]]
}
const etHz = (midi) => 440 * 2 ** ((midi - 69) / 12)

function decode(file) {
  const buf = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'],
    {
      maxBuffer: 1 << 28,
    },
  )
  return Float32Array.from(new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4))
}

const median = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s[Math.floor(s.length / 2)]
}

/** Pitch every `hop` samples; frames without a confident pitch near `nominal` are null. */
function trackPitch(x, nominal, { n = 2048, hop = 220 } = {}) {
  const det = PitchDetector.forFloat32Array(n)
  let peak = 0
  for (const v of x) peak = Math.max(peak, Math.abs(v))
  const frames = []
  for (let i = 0; i + n <= x.length; i += hop) {
    const fr = x.subarray(i, i + n)
    let e = 0
    for (const v of fr) e += v * v
    const level = Math.sqrt(e / n)
    const [hz, clarity] = det.findPitch(fr, SR)
    const cents = 1200 * Math.log2(hz / nominal)
    const ok = clarity > 0.93 && level > peak * 0.08 && Math.abs(cents) < 100
    frames.push({ center: i + n / 2, hz: ok ? hz : null, level })
  }
  return frames
}

/** Longest run of confident frames: the steady bowed part of the note. */
function steadyRun(frames) {
  let best = [0, -1]
  let start = -1
  frames.forEach((f, i) => {
    if (f.hz) {
      if (start < 0) start = i
      if (i - start > best[1] - best[0]) best = [start, i]
    } else start = -1
  })
  return best
}

/** Smooth pitch curve over the run, held flat outside it. Returns hz(samplePos). */
function pitchCurve(frames, [a, b]) {
  const raw = frames.slice(a, b + 1).map((f) => f.hz)
  const med = raw.map((_, i) => median(raw.slice(Math.max(0, i - 2), i + 3)))
  const smooth = med.map((_, i) => {
    const w = med.slice(Math.max(0, i - 2), i + 3)
    return w.reduce((s, v) => s + v, 0) / w.length
  })
  const centers = frames.slice(a, b + 1).map((f) => f.center)
  return (pos) => {
    if (pos <= centers[0]) return smooth[0]
    if (pos >= centers.at(-1)) return smooth.at(-1)
    const hop = centers[1] - centers[0]
    const k = Math.floor((pos - centers[0]) / hop)
    const t = (pos - centers[k]) / hop
    return smooth[k] * (1 - t) + smooth[k + 1] * t
  }
}

/** Catmull-Rom interpolation of x at fractional index p. */
function cubicAt(x, p) {
  const i = Math.floor(p)
  const t = p - i
  const xm = x[Math.max(0, i - 1)] ?? 0
  const x0 = x[i] ?? 0
  const x1 = x[i + 1] ?? 0
  const x2 = x[i + 2] ?? 0
  return (
    x0 + 0.5 * t * (x1 - xm + t * (2 * xm - 5 * x0 + 4 * x1 - x2 + t * (3 * (x0 - x1) + x2 - xm)))
  )
}

/**
 * Fine pitch curve from the phase of the fundamental (complex demodulation at f0): far more
 * precise than autocorrelation once the note is within a few cents. Returns hz(samplePos).
 */
function phaseCurve(y, f0, { w = 2048, hop = 110 } = {}) {
  const win = Float32Array.from(
    { length: w },
    (_, k) => 0.5 - 0.5 * Math.cos((2 * Math.PI * k) / (w - 1)),
  )
  const pts = []
  for (let s = 0; s + w <= y.length; s += hop) {
    let re = 0
    let im = 0
    let e = 0
    for (let k = 0; k < w; k++) {
      const ph = (2 * Math.PI * f0 * (s + k)) / SR
      const v = y[s + k] * win[k]
      re += v * Math.cos(ph)
      im -= v * Math.sin(ph)
      e += y[s + k] * y[s + k]
    }
    pts.push({ center: s + w / 2, phase: Math.atan2(im, re), level: Math.sqrt(e / w) })
  }
  const levelRef = median(pts.map((p) => p.level))
  const hz = []
  for (let i = 1; i < pts.length; i++) {
    let d = pts[i].phase - pts[i - 1].phase
    d = Math.atan2(Math.sin(d), Math.cos(d))
    const ok = pts[i].level > levelRef * 0.25 && pts[i - 1].level > levelRef * 0.25
    hz.push({
      center: (pts[i].center + pts[i - 1].center) / 2,
      hz: ok ? f0 + d / ((2 * Math.PI * hop) / SR) : null,
    })
  }
  // Fill gaps with the nearest valid value, then smooth over ~15 ms.
  const firstOk = hz.find((h) => h.hz)?.hz ?? f0
  let last = firstOk
  const filled = hz.map((h) => (last = h.hz ?? last))
  const smooth = filled.map((_, i) => {
    const win = filled.slice(Math.max(0, i - 3), i + 4)
    return win.reduce((s, v) => s + v, 0) / win.length
  })
  const c0 = hz[0].center
  return (pos) => {
    const k = Math.min(smooth.length - 2, Math.max(0, Math.floor((pos - c0) / hop)))
    const t = Math.min(1, Math.max(0, (pos - (c0 + k * hop)) / hop))
    return smooth[k] * (1 - t) + smooth[k + 1] * t
  }
}

/**
 * Smooth look-ahead peak limiter: required gain, min-filtered over 2w then averaged over w, so
 * the applied gain never exceeds what each sample needs and never changes abruptly.
 */
function limitPeaks(y, limit, w = 441) {
  const need = Float32Array.from(y, (v) => Math.min(1, limit / Math.max(1e-9, Math.abs(v))))
  const minF = need.map((_, i) => {
    let m = 1
    for (let k = Math.max(0, i - w); k <= Math.min(need.length - 1, i + w); k++)
      m = Math.min(m, need[k])
    return m
  })
  for (let i = 0; i < y.length; i++) {
    let s = 0
    let c = 0
    for (let k = Math.max(0, i - (w >> 1)); k <= Math.min(y.length - 1, i + (w >> 1)); k++) {
      s += minF[k]
      c++
    }
    y[i] *= s / c
  }
}

function resample(x, from, to, f0, hzAt, maxLen = Infinity) {
  const out = []
  for (let p = from; p < to && out.length < maxLen; p += f0 / hzAt(p)) out.push(cubicAt(x, p))
  return Float32Array.from(out)
}

function wav16(samples) {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((v, i) =>
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2),
  )
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + data.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(SR, 24)
  h.writeUInt32LE(SR * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

mkdirSync(OUT_DIR, { recursive: true })
const manifest = []
/**
 * Evens out a slow swell: divides by a smoothed RMS envelope (50 ms windows) relative to its
 * median over [from, end), with the gain limited to ×0.5–×4 and eased in over the first 50 ms.
 */
function flattenLevel(y, from) {
  const w = Math.round(0.05 * SR)
  const hop = Math.round(0.01 * SR)
  const env = []
  for (let c = 0; c < y.length; c += hop) {
    let e = 0
    let n = 0
    for (let k = Math.max(0, c - (w >> 1)); k < Math.min(y.length, c + (w >> 1)); k++) {
      e += y[k] * y[k]
      n++
    }
    env.push(Math.sqrt(e / n))
  }
  const ref = median(env.slice(Math.floor(from / hop)))
  const gainAt = (i) => {
    const k = Math.min(env.length - 2, Math.floor(i / hop))
    const t = (i - k * hop) / hop
    const level = env[k] * (1 - t) + env[k + 1] * t
    return Math.min(4, Math.max(0.5, ref / Math.max(1e-9, level)))
  }
  const ease = w
  for (let i = 0; i < y.length; i++) {
    const g = gainAt(i)
    y[i] *= i < ease ? 1 + (g - 1) * (i / ease) : g
  }
}

for (const [note, str, opts = {}] of CHOSEN) {
  const file = join(rawDir, `Violin.arco.ff.${str}.${note}.stereo.aif`)
  const midi = midiOf(note)
  const f0 = etHz(midi)
  const x = decode(file)
  const frames = trackPitch(x, f0)
  const run = steadyRun(frames)
  const hzAt = pitchCurve(frames, run)
  const hop = frames[1].center - frames[0].center
  const runStart = frames[run[0]].center - 1024
  const runEnd = frames[run[1]].center

  // Start where the bow stroke has reached half of its steady level: training tones are only
  // 0.6 s long, so a slow swell would make them quieter and their pitch harder to hear. The
  // app's own 15 ms envelope keeps the start click-free.
  const runLevel = median(frames.slice(run[0], run[1] + 1).map((f) => f.level))
  const peakLevel = Math.max(...frames.map((f) => f.level))
  const onsetFrame = opts.onset
    ? frames.findIndex((f) => f.level >= peakLevel * opts.onset)
    : frames.findIndex((f) => f.level >= runLevel * 0.5)
  const startIn = Math.max(0, frames[onsetFrame].center - Math.round(0.01 * SR))
  // Optionally stop before the bow is released: last frame still at `endLevel` of the peak.
  let lastLoud = frames.length - 1
  if (opts.endLevel)
    while (lastLoud > 0 && frames[lastLoud].level < peakLevel * opts.endLevel) lastLoud--
  const endIn = Math.min(
    runEnd,
    opts.endLevel ? frames[lastLoud].center : Infinity,
    startIn + Math.round(MAX_CLIP_S * SR * 1.05),
  )

  // Time-varying resampling onto the exact pitch: a coarse pass from autocorrelation pitch,
  // then two fine passes from the fundamental's phase.
  let y = resample(x, startIn, endIn, f0, hzAt, MAX_CLIP_S * SR)
  for (let pass = 0; pass < 2; pass++) y = resample(y, 0, y.length, f0, phaseCurve(y, f0))

  // Positions in the output that belong to the steady run.
  const steadyFrom = Math.min(
    Math.max(0, Math.round(runStart - startIn + 0.1 * SR)),
    Math.floor(y.length * 0.3),
  )
  if (opts.flatten) flattenLevel(y, steadyFrom)
  // Normalise on the steady part.
  let e = 0
  for (let i = steadyFrom; i < y.length; i++) e += y[i] * y[i]
  const gain = TARGET_RMS / Math.sqrt(e / (y.length - steadyFrom))
  for (let i = 0; i < y.length; i++) y[i] *= gain
  limitPeaks(y, PEAK_LIMIT)
  // 5 ms fade-in at the very start.
  for (let i = 0; i < 0.005 * SR; i++) y[i] *= i / (0.005 * SR)

  // Loop: whole number of periods inside the steady part, end crossfaded into the loop start.
  const period = SR / f0
  const avail = y.length - steadyFrom
  const periods = Math.max(4, Math.floor(Math.min(0.6 * SR, avail * 0.7) / period))
  const loopLen = Math.round(periods * period)
  const loopEnd = y.length
  const loopStart = loopEnd - loopLen
  const fade = Math.min(Math.round(0.12 * SR), Math.floor(loopLen / 3), loopStart)
  const src = Float32Array.from(y)
  for (let k = 0; k < fade; k++) {
    const t = k / fade
    const i = loopEnd - fade + k
    y[i] = src[i] * (1 - t) + src[loopStart - fade + k] * t
  }

  // Check: re-track the output, report residual pitch error and spread over the steady part.
  const check = trackPitch(y, f0).filter((f) => f.hz && f.center > steadyFrom)
  const cents = check.map((f) => 1200 * Math.log2(f.hz / f0))
  const med = median(cents)
  const sd = Math.sqrt(cents.reduce((s, c) => s + (c - med) ** 2, 0) / cents.length)
  let peak = 0
  for (const v of y) peak = Math.max(peak, Math.abs(v))
  console.log(
    `${note.padEnd(4)} ${str} len ${(y.length / SR).toFixed(2)} s, loop ${(loopLen / SR).toFixed(2)} s, ` +
      `residual ${med.toFixed(2)} ± ${sd.toFixed(2)} cent, peak ${peak.toFixed(2)}, hop ${hop}`,
  )
  writeFileSync(join(OUT_DIR, `${note}.wav`), wav16(y))
  manifest.push({
    note,
    midi,
    file: `${note}.wav`,
    loopStart: +(loopStart / SR).toFixed(6),
    loopEnd: +(loopEnd / SR).toFixed(6),
  })
}
writeFileSync(
  MANIFEST,
  '// Generated by scripts/build-violin-samples.mjs. Do not edit by hand.\n' +
    '/** Recorded violin notes (University of Iowa MIS), flattened to equal temperament, A4 = 440 Hz. */\n' +
    `export const VIOLIN_SAMPLE_FILES = ${JSON.stringify(manifest, null, 2)} as const\n`,
)
console.log(`Wrote ${manifest.length} samples to ${OUT_DIR} and ${MANIFEST}`)
