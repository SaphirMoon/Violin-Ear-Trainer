import { expect, test } from '@playwright/test'

test('scale exercise flow (FR-PL-05)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Needs the fake microphone (Chromium)')
  await page.goto('/#/play')
  await page.getByRole('radio', { name: 'Gam, chấm từng nốt' }).click()
  await page.getByRole('radio', { name: 'Rê trưởng (D)' }).click()
  await page.getByRole('button', { name: 'Bắt đầu gam' }).click()

  const notes = page.getByRole('list', { name: 'Các nốt của gam' }).getByRole('listitem')
  await expect(notes).toHaveCount(15)
  await expect(notes.first()).toContainText('D')
  await expect(page.getByText(/Đã nhận ra \d+\/15 nốt/)).toBeVisible()

  // The fake microphone holds one A4, which does not match the start of the scale.
  await page.waitForTimeout(1500)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/Chưa nhận ra nốt nào|Nhận ra \d+\/15 nốt/)).toBeVisible()
  await page.getByRole('button', { name: 'Kéo lại' }).click()
  await expect(page.getByRole('button', { name: 'Xong' })).toBeVisible()
  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
  await expect(page.getByRole('radio', { name: 'Gam, chấm từng nốt' })).toBeVisible()
})

test('progress page offers the scale heatmap section', async ({ page }) => {
  await page.goto('/#/progress')
  await expect(page.getByText('Bài gam: nốt hay phô theo dây và ngón')).toBeVisible()
  await expect(page.getByText('Chưa có lượt gam nào.')).toBeVisible()
})
