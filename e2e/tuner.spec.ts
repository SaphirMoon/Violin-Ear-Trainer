import { expect, test } from '@playwright/test'

test('tuner reads the microphone (FR-PL-01, FR-PL-04)', async ({ page, browserName }) => {
  await page.goto('/#/tuner')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuner')
  await page.getByRole('button', { name: 'Bật micro' }).click()
  await expect(page.getByRole('button', { name: 'Tắt micro' })).toBeVisible()

  const note = page.getByTestId('tuner-note')
  const cents = page.getByTestId('tuner-cents')
  if (browserName === 'chromium') {
    // The fake microphone plays A4 + 12 cents.
    await expect(note).toHaveText('A4', { timeout: 15_000 })
    await expect
      .poll(async () =>
        Number((await cents.textContent())?.replace(/[^\d+−-]/g, '').replace('−', '-')),
      )
      .toBeGreaterThanOrEqual(9)
    const value = Number((await cents.textContent())!.replace(/[^\d+−-]/g, '').replace('−', '-'))
    expect(value).toBeLessThanOrEqual(15)
  } else {
    // Firefox's fake stream is a synthetic tone; it only has to be detected.
    await expect(note).not.toHaveText('–', { timeout: 15_000 })
  }
  await expect(page.getByRole('img', { name: 'Độ lệch cent trong 10 giây gần nhất' })).toBeVisible()

  if (browserName === 'chromium') {
    // FR-AU-04: over a D4 drone, A4 +12 cents (equal) is about +10 cents from a pure fifth.
    await page.getByRole('combobox', { name: 'Âm nền' }).selectOption({ label: 'D4' })
    await page.getByRole('radio', { name: 'Âm nền (thuần)' }).click()
    await expect(page.getByText(/so với quãng 5 đúng thuần trên âm nền/)).toBeVisible()
    await expect
      .poll(async () =>
        Number((await cents.textContent())?.replace(/[^\d+−-]/g, '').replace('−', '-')),
      )
      .toBeLessThanOrEqual(12)
    const pure = Number((await cents.textContent())!.replace(/[^\d+−-]/g, '').replace('−', '-'))
    expect(pure).toBeGreaterThanOrEqual(7)
  }
  await page.getByRole('combobox', { name: 'Âm nền' }).selectOption({ label: 'A4' })
  await expect(page.getByText('Nghe âm nền qua tai nghe một bên')).toBeVisible()
  await page.getByRole('button', { name: 'Tắt micro' }).click()
  await expect(cents).toHaveText('Micro đang tắt')
})
