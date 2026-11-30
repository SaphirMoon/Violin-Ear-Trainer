import { expect, test } from '@playwright/test'

test('Play & Judge hides the measurement until the self-judgement (FR-PL-02, FR-PL-03)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Needs the A4 +12 cent fake microphone (Chromium only)')
  await page.goto('/#/play')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tự nghe')
  await expect(page.getByText('Chưa có lượt nào.')).toBeVisible()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()

  // The fake microphone plays A4: skip ahead until the target is A4.
  const target = page.getByTestId('play-target')
  await expect(target).toBeVisible()
  for (let i = 0; i < 40 && (await target.textContent()) !== 'A4'; i++) {
    await page.keyboard.press('ArrowDown')
    if (await page.getByRole('button', { name: 'Nốt tiếp' }).isVisible()) {
      await page.keyboard.press('Enter')
    } else {
      // A note outside the detection window is never heard: re-pick by finishing and restarting.
      await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
      await page.getByRole('button', { name: 'Bắt đầu' }).click()
    }
  }
  await expect(target).toHaveText('A4')
  await expect(page.getByTestId('play-cents')).toHaveCount(0) // hidden before judging

  await page.waitForTimeout(2200) // "play" the held note
  await expect(page.getByRole('button', { name: /Già/ })).toContainText('cao hơn ♯')
  await page.keyboard.press('ArrowRight') // A4 +12 cents is sharp at ±10
  await expect(page.getByText('Khớp với micro')).toBeVisible()
  const cents = Number(
    (await page.getByTestId('play-cents').textContent())!
      .replace(/[^\d+−-]/g, '')
      .replace('−', '-'),
  )
  expect(cents).toBeGreaterThanOrEqual(9)
  expect(cents).toBeLessThanOrEqual(15)
  await expect(page.getByRole('img', { name: /Cao độ theo thời gian/ })).toBeVisible()

  // FR-PL-06: replay the take next to the in-tune note.
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await expect(page.getByText('So sánh với nốt đúng')).toBeVisible()
  const seconds = Number(
    (await page.getByTestId('play-recording-seconds').textContent())!.replace(',', '.'),
  )
  expect(seconds).toBeGreaterThan(1)
  for (const name of ['Nghe lại bạn kéo', 'Nghe nốt đúng', 'Xen kẽ', 'Chồng hai âm']) {
    await page.getByRole('button', { name }).click()
    await page.waitForTimeout(200)
  }
  await page.keyboard.press('o')
  expect(errors).toEqual([])
  await expect(page.getByRole('button', { name: 'Nghe nốt mẫu' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
  await expect(page.getByText(/Độ khớp \d+ lượt gần nhất: \d+%/)).toBeVisible()
})

test('Play & Judge setup offers note sets and drone', async ({ page }) => {
  await page.goto('/#/play')
  for (const name of [
    'Dây buông',
    'Sol trưởng (G)',
    'Rê trưởng (D)',
    'La trưởng (A)',
    'Có (chủ âm)',
  ]) {
    await expect(page.getByRole('radio', { name })).toBeVisible()
  }
})
