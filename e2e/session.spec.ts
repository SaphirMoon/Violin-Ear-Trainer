import { expect, test } from '@playwright/test'

const h1 = (page: import('@playwright/test').Page) => page.getByRole('heading', { level: 1 })

test("today's session walks through the four tiers (FR-SE-01)", async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Bắt đầu buổi tập' }).click()

  const bar = page.getByRole('region', { name: 'Tiến trình buổi tập' })
  await expect(h1(page)).toHaveText('Phân biệt')
  await expect(bar).toContainText('Phần 1/4')
  await expect(bar).toContainText(/Còn [12]:\d{2}/)

  // Answer once so the session has a tagged trial.
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText(/Âm thứ hai (cao|thấp) hơn/)).toBeVisible()

  await bar.getByRole('button', { name: 'Sang Nghe phô' }).click()
  await expect(h1(page)).toHaveText('Nghe phô')
  await expect(bar).toContainText('Phần 2/4')
  await bar.getByRole('button', { name: 'Sang Nhận diện' }).click()
  await expect(h1(page)).toHaveText('Nhận diện')
  await bar.getByRole('button', { name: 'Sang Tự nghe' }).click()
  await expect(h1(page)).toHaveText('Tự nghe')
  await bar.getByRole('button', { name: 'Kết thúc buổi tập' }).click()

  await expect(h1(page)).toHaveText('Buổi tập hôm nay')
  await expect(page.getByText(/Xong buổi tập\. \d+ phút, [1-9]\d* lượt trả lời/)).toBeVisible()
  await expect(bar).toHaveCount(0)
})

test('progress dashboard shows goals, tiles and empty states (FR-PR-01)', async ({ page }) => {
  await page.goto('/#/progress')
  await expect(h1(page)).toHaveText('Tiến bộ')
  await expect(page.getByText('Chuỗi ngày tập')).toBeVisible()
  await expect(page.getByText('Chưa có bài đo nào ở vùng này.')).toBeVisible()
  await expect(
    page
      .getByRole('list', { name: 'Các ngày có tập trong 28 ngày gần nhất' })
      .getByRole('listitem'),
  ).toHaveCount(28)

  // One tier 2 answer fills the interval chart.
  await page.goto('/#/inton')
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Nốt đè/)).toBeVisible()
  await page.goto('/#/progress')
  await expect(page.getByRole('img', { name: 'Biểu đồ tỉ lệ đúng theo quãng' })).toBeVisible()
  await expect(page.getByText('1/7')).toBeVisible()
})
