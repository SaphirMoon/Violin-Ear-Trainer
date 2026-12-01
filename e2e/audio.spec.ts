import { expect, test } from '@playwright/test'

/** FR-AU-01 acceptance: rendered pitch within 0.5 cent of the request, no clicks. */
type Measurement = {
  errorCents: number
  onsetSample: number
  tailPeak: number
  onsetStepRatio: number
  offsetStepRatio: number
  steadyRms: number
}

declare global {
  interface Window {
    __audioLab?: {
      measureTone: (spec: object) => Promise<Measurement>
      measureDrone: (
        hz: number[],
        timbre: string,
      ) => Promise<{ errorsCents: number[]; tailPeak: number; onsetStepRatio: number }>
      measureGlide: (
        hz: number,
        cents: number,
        timbre: string,
      ) => Promise<{ startCents: number; endCents: number }>
      loadViolinSamples: () => Promise<boolean>
    }
  }
}

const CASES = [
  { hz: 196.0, timbre: 'sine' },
  { hz: 440.0, timbre: 'sine' },
  { hz: 659.255, timbre: 'sine' },
  { hz: 441.27, timbre: 'complex' },
  { hz: 293.66, timbre: 'complex' },
  { hz: 439.12, timbre: 'violin' },
  { hz: 987.77, timbre: 'violin' },
  { hz: 196.0, timbre: 'violin' },
] as const

test('synth pitch accuracy and clean envelopes', async ({ page }) => {
  await page.goto('/#/dev')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Phòng thử âm')
  await page.waitForFunction(() => !!window.__audioLab)
  // FR-AU-02 (P1): the violin timbre plays the recorded samples.
  expect(await page.evaluate(() => window.__audioLab!.loadViolinSamples())).toBe(true)

  const results = await page.evaluate(async (cases) => {
    const out: Record<string, Measurement> = {}
    for (const c of cases) {
      out[`${c.timbre}@${c.hz}`] = await window.__audioLab!.measureTone({
        hz: c.hz,
        duration: 0.8,
        timbre: c.timbre,
      })
    }
    return out
  }, CASES)

  for (const [name, m] of Object.entries(results)) {
    expect(Math.abs(m.errorCents), `${name} pitch error`).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m.onsetSample), `${name} onset`).toBeLessThan(1e-3)
    expect(m.tailPeak, `${name} tail`).toBeLessThan(1e-3)
    expect(m.onsetStepRatio, `${name} onset click`).toBeLessThanOrEqual(1.1)
    expect(m.offsetStepRatio, `${name} offset click`).toBeLessThanOrEqual(1.1)
  }

  // Timbres should be about equally loud so loudness never hints at the answer.
  const level = (t: string) =>
    Object.entries(results)
      .filter(([k]) => k.startsWith(t + '@'))
      .map(([, m]) => 20 * Math.log10(m.steadyRms))
  const db = ['sine', 'complex', 'violin'].map((t) => {
    const xs = level(t)
    return xs.reduce((a, b) => a + b, 0) / xs.length
  })
  console.log('timbre RMS dB (sine, complex, violin):', db.map((d) => d.toFixed(1)).join(', '))
  expect(Math.max(...db) - Math.min(...db)).toBeLessThanOrEqual(3)
})

test('stacked drone holds both pitches and fades cleanly (FR-AU-03)', async ({ page }) => {
  await page.goto('/#/dev')
  await page.waitForFunction(() => !!window.__audioLab)
  for (const timbre of ['complex', 'violin']) {
    const m = await page.evaluate((t) => window.__audioLab!.measureDrone([196, 293.665], t), timbre)
    for (const e of m.errorsCents) expect(Math.abs(e)).toBeLessThanOrEqual(0.5)
    expect(m.tailPeak).toBeLessThan(1e-3)
    expect(m.onsetStepRatio).toBeLessThanOrEqual(1.1)
  }
})

test('glides start and land on the right pitch (FR-DI-06)', async ({ page }) => {
  await page.goto('/#/dev')
  await page.waitForFunction(() => !!window.__audioLab)
  for (const [hz, cents] of [
    [440, 20],
    [293.66, -35],
  ] as const) {
    const m = await page.evaluate(([h, c]) => window.__audioLab!.measureGlide(h, c, 'violin'), [
      hz,
      cents,
    ] as const)
    expect(Math.abs(m.startCents)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(m.endCents)).toBeLessThanOrEqual(0.5)
  }
})

test('lab page plays without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/dev')
  await page.getByRole('button', { name: 'Phát nốt' }).click()
  await page.getByRole('button', { name: 'Cặp âm, âm sau cao hơn' }).click()
  await page.getByRole('button', { name: 'Bật âm nền' }).click()
  await expect(page.getByRole('button', { name: 'Tắt âm nền' })).toBeVisible()
  await page.getByRole('button', { name: 'Tắt âm nền' }).click()
  expect(errors).toEqual([])
})
