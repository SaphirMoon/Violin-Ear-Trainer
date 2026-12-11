import { expect, test } from '@playwright/test'

test('Cài đặt picks the microphone and tests it (FR-ST-07)', async ({ page, browserName }) => {
  await page.goto('/#/settings')
  const picker = page.getByLabel('Micro thu âm')
  await expect(picker).toHaveValue('')
  await expect(picker.locator('option').first()).toHaveText('Mặc định của máy')

  await page.getByRole('button', { name: 'Thử micro' }).click()
  const testPanel = page.getByTestId('mic-test')
  await expect(testPanel).toContainText('Đang nghe qua:')
  await expect(page.getByRole('meter', { name: 'Mức âm vào micro' })).toBeVisible()
  if (browserName === 'chromium') {
    // The fake microphone holds A4 +12 cents.
    await expect(page.getByTestId('mic-test-note')).toHaveText('Nghe thấy A4')
  }

  // Names are known now that the microphone is open: pick another one and the test reopens on it.
  const options = picker.locator('option')
  await expect.poll(() => options.count()).toBeGreaterThan(1)
  const other = (await options.nth(1).textContent())!
  await picker.selectOption({ label: other })
  await expect(testPanel).toContainText(`Đang nghe qua: ${other}`)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('vet-mic') ?? 'null'))
  expect(saved).toMatchObject({ label: other })

  // The choice survives a reload; back to the default clears it.
  await page.reload()
  await expect(picker.locator('option:checked')).toHaveText(other)
  await picker.selectOption({ label: 'Mặc định của máy' })
  expect(await page.evaluate(() => localStorage.getItem('vet-mic'))).toBeNull()
})

test('a picked microphone that is gone falls back to the default with a notice (FR-ST-07)', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem('vet-mic', JSON.stringify({ id: 'unplugged', label: 'USB Mic' })),
  )
  await page.goto('/#/tuner')
  const checked = page.getByLabel('Micro', { exact: true }).locator('option:checked')
  // Firefox names no device before a mic opens, so it cannot tell yet that this one is gone.
  await expect(checked).toHaveText(/^USB Mic/)
  await page.getByRole('button', { name: 'Bật micro' }).click()
  await expect(page.getByRole('button', { name: 'Tắt micro' })).toBeVisible()
  await expect(
    page.getByText('Không mở được micro “USB Mic” nên đang dùng micro mặc định.', { exact: false }),
  ).toBeVisible()
  await expect(checked).toHaveText('USB Mic (không thấy)')
  // The choice is kept, so the mic is used again once it is plugged back in.
  expect(await page.evaluate(() => localStorage.getItem('vet-mic'))).toContain('unplugged')
})
