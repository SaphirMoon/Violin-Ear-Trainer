import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { encodeWav16 } from '../src/audio/wav.ts'
import { FAKE_MIC_WAV } from '../playwright.config.ts'

/** Writes the fake-microphone recording: A4 + 12 cents (≈ 443.06 Hz), harmonic-rich, 4 s. */
export default function globalSetup() {
  const sampleRate = 48000
  const hz = 440 * 2 ** (12 / 1200)
  const samples = new Float32Array(sampleRate * 4)
  for (let n = 0; n < samples.length; n++) {
    let x = 0
    for (let k = 1; k <= 10; k++) x += Math.sin((2 * Math.PI * hz * k * n) / sampleRate) / k
    samples[n] = 0.25 * x
  }
  mkdirSync(dirname(FAKE_MIC_WAV), { recursive: true })
  writeFileSync(FAKE_MIC_WAV, new Uint8Array(encodeWav16(samples, sampleRate)))
}
