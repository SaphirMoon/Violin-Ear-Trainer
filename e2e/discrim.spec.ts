import { expect, test } from '@playwright/test'

test('tier 1 higher/lower practice gives feedback and keeps its level (FR-DI-01, 03, 04)', async ({
  page,
}) => {
  await page.goto('/#/discrim')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Phân biệt')
  await expect(page.getByText('Bắt đầu từ 50 cent')).toBeVisible()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText('Âm thứ hai cao hơn hay thấp hơn?')).toBeVisible()

  // Answer until a wrong answer leaves the feedback on screen.
  let sawWrong = false
  for (let i = 0; i < 12 && !sawWrong; i++) {
    await page.keyboard.press('ArrowUp')
    await expect(page.getByText(/Âm thứ hai (cao|thấp) hơn [\d,.]+ cent\./)).toBeVisible()
    if (await page.getByText('Chưa đúng').isVisible()) {
      sawWrong = true
      await expect(page.getByRole('button', { name: 'Nghe phóng đại' })).toBeVisible()
      await page.keyboard.press('e')
      await page.keyboard.press('Enter')
    } else {
      await page.waitForTimeout(800)
    }
  }
  expect(sawWrong).toBe(true)
  await expect(page.getByText('Lượt trong buổi')).toBeVisible()

  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
  await expect(page.getByRole('button', { name: 'Tập tiếp' })).toBeVisible()
  await expect(page.getByText(/Độ lệch hiện tại: [\d,]+ cent/)).toBeVisible()
})

test('same/different mode offers Giống and Khác (FR-DI-02)', async ({ page }) => {
  await page.goto('/#/discrim')
  await page.getByRole('radio', { name: 'Giống hay khác' }).click()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText('Hai âm giống hay khác nhau?')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Giống' })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText(/Đúng|Chưa đúng/).first()).toBeVisible()
})

test('glide mode asks for the slide direction (FR-DI-06)', async ({ page }) => {
  await page.goto('/#/discrim')
  await page.getByRole('radio', { name: 'Trượt lên hay xuống' }).click()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText('Âm trượt lên hay trượt xuống?')).toBeVisible()
  await expect(page.getByRole('button', { name: /Trượt lên/ })).toBeVisible()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText(/^Âm trượt (lên|xuống) [\d,]+ cent\.$/)).toBeVisible()
})
