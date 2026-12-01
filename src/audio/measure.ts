import { estimateFrequency, maxStepRatio, rms } from './analysis'
import { Drone } from './drone'
import { loadViolinSamples } from './samples'
import { glideTone, scheduleTones, type ToneSpec } from './synth'

export interface ToneMeasurement {
  estimatedHz: number
  /** Deviation of the rendered pitch from the request, in cents. */
  errorCents: number
  /** First sample at the scheduled onset (should be 0: envelope starts silent). */
  onsetSample: number
  /** Largest absolute sample after the tone has ended. */
  tailPeak: number
  /** Onset/offset jump relative to steady state; ≤ ~1 means no click. */
  onsetStepRatio: number
  offsetStepRatio: number
  steadyRms: number
}

const SR = 48000
const LEAD = 0.05

/** Renders one tone offline and measures pitch accuracy and click-freeness (FR-AU-01 acceptance). */
export async function measureTone(spec: Omit<ToneSpec, 'offset'>): Promise<ToneMeasurement> {
  await loadViolinSamples()
  const total = LEAD + spec.duration + 0.1
  const ctx = new OfflineAudioContext(1, Math.ceil(total * SR), SR)
  scheduleTones(ctx, ctx.destination, [{ ...spec, offset: 0 }], LEAD)
  const buffer = await ctx.startRendering()
  const x = buffer.getChannelData(0)

  const onset = Math.round(LEAD * SR)
  const end = Math.round((LEAD + spec.duration) * SR)
  const steady: [number, number] = [onset + Math.round(0.1 * SR), end - Math.round(0.1 * SR)]
  const from = steady[0]
  const span = Math.min(0.25, (steady[1] - steady[0]) / SR - 0.12)
  const estimatedHz = estimateFrequency(x, SR, spec.hz, {
    from,
    spanSeconds: span,
    frameSeconds: 0.1,
  })

  let tailPeak = 0
  for (let i = end + 48; i < x.length; i++) tailPeak = Math.max(tailPeak, Math.abs(x[i]!))

  return {
    estimatedHz,
    errorCents: 1200 * Math.log2(estimatedHz / spec.hz),
    onsetSample: x[onset]!,
    tailPeak,
    onsetStepRatio: maxStepRatio(x, [onset - 10, onset + Math.round(0.02 * SR)], steady),
    offsetStepRatio: maxStepRatio(x, [end - Math.round(0.05 * SR), end + 10], steady),
    steadyRms: rms(x, steady[0], steady[1]),
  }
}

export interface DroneMeasurement {
  errorsCents: number[]
  /** Largest sample after the drone has faded out. */
  tailPeak: number
  onsetStepRatio: number
}

/** Renders a (stacked) drone offline: each note's pitch, a clean fade-in and a full fade-out. */
export async function measureDrone(frequencies: number[], timbre: ToneSpec['timbre']) {
  await loadViolinSamples()
  const ctx = new OfflineAudioContext(1, Math.ceil(2.0 * SR), SR)
  const drone = new Drone(ctx, ctx.destination)
  drone.play(frequencies, timbre, LEAD)
  drone.stop(1.4)
  const x = (await ctx.startRendering()).getChannelData(0)
  const onset = Math.round(LEAD * SR)
  const steady: [number, number] = [Math.round(0.6 * SR), Math.round(1.3 * SR)]
  let tailPeak = 0
  for (let i = Math.round(1.8 * SR); i < x.length; i++)
    tailPeak = Math.max(tailPeak, Math.abs(x[i]!))
  return {
    errorsCents: frequencies.map(
      (hz) =>
        1200 *
        Math.log2(
          estimateFrequency(x, SR, hz, { from: steady[0], spanSeconds: 0.4, frameSeconds: 0.2 }) /
            hz,
        ),
    ),
    tailPeak,
    onsetStepRatio: maxStepRatio(x, [onset - 10, onset + Math.round(0.4 * SR)], steady),
  } satisfies DroneMeasurement
}

/** Renders a glide offline and measures the pitch before and after the slide (FR-DI-06). */
export async function measureGlide(hz: number, cents: number, timbre: ToneSpec['timbre']) {
  await loadViolinSamples()
  const tone = glideTone(hz, cents, timbre, { hold: 0.5, slide: 0.4 })
  const ctx = new OfflineAudioContext(1, Math.ceil((LEAD + tone.duration + 0.1) * SR), SR)
  scheduleTones(ctx, ctx.destination, [tone], LEAD)
  const x = (await ctx.startRendering()).getChannelData(0)
  const endHz = hz * 2 ** (cents / 1200)
  const startEst = estimateFrequency(x, SR, hz, {
    from: Math.round((LEAD + 0.08) * SR),
    spanSeconds: 0.2,
    frameSeconds: 0.1,
  })
  const endEst = estimateFrequency(x, SR, endHz, {
    from: Math.round((LEAD + 0.95) * SR),
    spanSeconds: 0.2,
    frameSeconds: 0.1,
  })
  return { startCents: 1200 * Math.log2(startEst / hz), endCents: 1200 * Math.log2(endEst / endHz) }
}
