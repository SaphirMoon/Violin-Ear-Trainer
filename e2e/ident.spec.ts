import { expect, test } from '@playwright/test'

test('tier 3: identify scale degrees in G/D/A major (FR-ID-01, FR-ID-02)', async ({ page }) => {
  await page.goto('/#/ident')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nhận diện')
  await expect(page.getByRole('button', { name: /Fa trưởng/ })).toBeDisabled()
  await page.getByRole('button', { name: 'Rê trưởng (D)' }).click()
  await page.getByText('Bậc là gì, vì sao phải nghe giọng trước?').click()
  await expect(page.getByText('là bậc 1 (chủ âm)')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Rải hợp âm 1–3–5–8' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText('Nốt vừa phát là bậc mấy trong giọng?')).toBeVisible()
  // D major spelling on the buttons.
  await expect(page.getByRole('button', { name: 'Bậc 3, F♯' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bậc 7, C♯' })).toBeVisible()

  let sawWrong = false
  for (let i = 0; i < 10 && !sawWrong; i++) {
    await page.keyboard.press('1')
    await expect(page.getByText(/^(Bậc \d|Đó là bậc \d)/)).toBeVisible()
    if (await page.getByText('Chưa đúng').isVisible()) {
      sawWrong = true
      await page.getByRole('button', { name: 'So sánh hai bậc' }).click()
      await page.keyboard.press('Enter')
    } else {
      await page.waitForTimeout(1100)
    }
  }
  expect(sawWrong).toBe(true)

  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
  await page.getByRole('radio', { name: 'Âm nền chủ âm' }).click()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await page.keyboard.press('5')
  await expect(page.getByText(/Đúng|Chưa đúng/).first()).toBeVisible()
})

test('tier 3: degree plus tuning, answered in two parts (FR-ID-04)', async ({ page }) => {
  await page.goto('/#/ident')
  await page.getByRole('radio', { name: 'Bậc + có phô không' }).click()
  await expect(page.getByText(/Với âm nền chủ âm, "đúng" theo tỉ lệ thuần/)).toBeVisible()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText('Nốt vừa phát là bậc mấy, và có phô không?')).toBeVisible()
  await expect(page.getByText('Độ lệch phô (cent)')).toBeVisible()

  // Choosing only the degree does not score yet.
  await page.keyboard.press('3')
  await expect(page.getByRole('button', { name: /^Bậc 3,/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText(/^Bậc: (đúng|sai)/)).toHaveCount(0)
  // The tuning part completes the answer.
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText(/^Bậc: (đúng|sai), đó là bậc \d/)).toBeVisible()
  await expect(page.getByText(/Cao độ: (đúng|sai)/)).toBeVisible()
})

test('tier 3: interval identification (FR-ID-03)', async ({ page }) => {
  await page.goto('/#/ident')
  await page.getByRole('radio', { name: 'Quãng' }).click()
  await expect(page.getByText('Bậc là gì, vì sao phải nghe giọng trước?')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Vang cùng lúc' }).click()
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByText('Hai nốt vừa phát cách nhau quãng mấy?')).toBeVisible()
  for (const name of [
    'Quãng 2 trưởng',
    'Quãng 3 trưởng',
    'Quãng 4 đúng',
    'Quãng 5 đúng',
    'Quãng 8 đúng',
  ]) {
    await expect(page.getByRole('button', { name })).toBeVisible()
  }
  await expect(page.getByText('Vang cùng lúc')).toBeVisible()

  let sawWrong = false
  for (let i = 0; i < 10 && !sawWrong; i++) {
    await page.keyboard.press('1')
    await expect(page.getByText(/^(Quãng|Đó là quãng)/).first()).toBeVisible()
    if (await page.getByText('Chưa đúng').isVisible()) {
      sawWrong = true
      await page.getByRole('button', { name: 'So sánh hai quãng' }).click()
      await page.keyboard.press('Enter')
    } else {
      await page.waitForTimeout(1100)
    }
  }
  expect(sawWrong).toBe(true)
  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()
  await expect(page.getByRole('button', { name: 'Bắt đầu' })).toBeVisible()
})
