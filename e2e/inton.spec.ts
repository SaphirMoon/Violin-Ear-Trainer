import { expect, test } from '@playwright/test'

test('tier 2 drone practice: flat/in tune/sharp with beat feedback (FR-IN-01..03)', async ({
  page,
}) => {
  await page.goto('/#/inton')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nghe phô')
  await page.getByRole('radio', { name: 'Quãng 5 đúng' }).click()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText('Quãng 5 đúng trên âm nền. Nốt đè non, đúng hay già?')).toBeVisible()

  let sawWrong = false
  for (let i = 0; i < 12 && !sawWrong; i++) {
    await page.keyboard.press('ArrowDown')
    await expect(page.getByText(/^Nốt đè (đúng|non|già)/)).toBeVisible()
    if (await page.getByText(/Chưa đúng, đáp án là/).isVisible()) {
      sawWrong = true
      await expect(
        page.getByText(/so với quãng 5 đúng thuần\. Nghe tiếng phách khoảng [\d,]+ lần\/giây\./),
      ).toBeVisible()
      await page.getByRole('button', { name: 'So sánh lệch và đúng' }).click()
      await page.keyboard.press('Enter')
    } else {
      await page.waitForTimeout(1000)
    }
  }
  expect(sawWrong).toBe(true)
  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
  await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible()
})
