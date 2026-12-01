import { expect, test } from '@playwright/test'

test('a full threshold assessment runs, saves and shows on home (FR-AS-01..03)', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await page.goto('/#/assess')
  await expect(page.getByText('Đeo tai nghe có dây.')).toBeVisible()
  await page.getByRole('radio', { name: 'Violin' }).click()
  await page.getByRole('radio', { name: /D4–A4/ }).click()
  await page.getByRole('button', { name: 'Bắt đầu đo' }).click()

  const progress = page.getByRole('progressbar', { name: 'Tiến độ bài đo' })
  await expect(progress).toBeVisible()

  // Answer with the keyboard until the result appears (≤ 80 trials).
  for (let i = 0; i < 90; i++) {
    if (await page.getByRole('heading', { name: 'Kết quả đo' }).isVisible()) break
    await page.keyboard.press(i % 3 === 0 ? 'ArrowDown' : 'ArrowUp')
    await page.waitForTimeout(520)
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kết quả đo')
  await expect(page.getByText(/Violin, vùng D4–A4/)).toBeVisible()
  await expect(page.getByRole('img', { name: /Độ lệch qua \d+ lượt/ })).toBeVisible()

  await page.getByRole('link', { name: 'Về trang chủ' }).click()
  await expect(page.getByText('Ngưỡng gần nhất')).toBeVisible()
  await expect(page.getByText(/^[\d,]+ cent$/)).toBeVisible()
})
