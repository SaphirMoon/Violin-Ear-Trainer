import { expect, test } from '@playwright/test'

test('tier 2 drone practice: flat/in tune/sharp with beat feedback (FR-IN-01..03)', async ({
  page,
}) => {
  await page.goto('/#/inton')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nghe phô')
  await page.getByRole('combobox', { name: 'Quãng' }).selectOption({ label: 'Quãng 5 đúng' })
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

test('tier 2 extended set: fourths, thirds and sixths (FR-IN-04)', async ({ page }) => {
  await page.goto('/#/inton')
  await page
    .getByRole('combobox', { name: 'Quãng' })
    .selectOption({ label: 'Quãng 4, 3 trưởng, 3 thứ, 6 trưởng' })
  await expect(page.getByText(/Quãng 4 đúng: 30 cent/)).toBeVisible()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(
    page.getByText(/^(Quãng 4 đúng|Quãng 3 trưởng|Quãng 3 thứ|Quãng 6 trưởng) trên âm nền\./),
  ).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Nốt đè/)).toBeVisible()
})

test('tier 2 slider mode: tune the note against the drone (FR-IN-05)', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/inton')
  await page.getByRole('radio', { name: 'Tự chỉnh nốt' }).click()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText(/trên âm nền\. Kéo thanh trượt/)).toBeVisible()
  const slider = page.getByRole('slider', { name: 'Chỉnh cao độ nốt đè' })
  await expect(slider).toHaveValue('0')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  await expect(slider).toHaveValue('6')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('slider-result')).toContainText(
    /Bạn dừng ở [+−]?[\d,]+ cent so với/,
  )
  await expect(page.getByText(/Rất sát|Gần đúng|Còn lệch/)).toBeVisible()
  await page.getByRole('button', { name: 'Nghe bản đúng' }).click()
  await page.keyboard.press('Enter')
  await expect(slider).toHaveValue('0')
  await expect(page.getByText('Lượt trong buổi')).toBeVisible()
  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
  await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible()
  expect(errors).toEqual([])
})
