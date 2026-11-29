import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('export, wipe, import and import again (FR-ST-04)', async ({ page }) => {
  // Create some data: a settings change and one tier 1 answer.
  await page.goto('/#/settings')
  await page.getByRole('button', { name: '442 Hz' }).click()
  await page.goto('/#/discrim')
  await page.getByRole('button', { name: 'Bắt đầu' }).click()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText(/Âm thứ hai (cao|thấp) hơn/)).toBeVisible()
  await page.getByRole('button', { name: 'Kết thúc buổi' }).click()

  await page.goto('/#/settings')
  await expect(page.getByText('Chưa sao lưu lần nào.')).toBeVisible()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất dữ liệu' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^violin-ear-trainer-\d{4}-\d{2}-\d{2}\.json$/)
  const path = await download.path()
  const backup = JSON.parse(readFileSync(path, 'utf8'))
  expect(backup.app).toBe('violin-ear-trainer')
  expect(backup.tables.trials.length).toBeGreaterThan(0)
  await expect(page.getByText(/Lần sao lưu gần nhất/)).toBeVisible()

  // Wipe the local database.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase('violin-ear-trainer')
        req.onsuccess = req.onerror = req.onblocked = () => resolve()
      }),
  )
  await page.reload()
  await expect(page.getByRole('button', { name: '440 Hz' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByLabel('Chọn file sao lưu').setInputFiles(path)
  await expect(page.getByRole('status')).toContainText(
    /Đã thêm \d+ bản ghi, bỏ qua 0 bản ghi đã có/,
  )
  await expect(page.getByRole('button', { name: '442 Hz' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByLabel('Chọn file sao lưu').setInputFiles(path)
  await expect(page.getByRole('status')).toContainText(/Đã thêm 0 bản ghi/)
})

test('rejects a file that is not a backup', async ({ page }) => {
  await page.goto('/#/settings')
  await page.getByLabel('Chọn file sao lưu').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": 1}'),
  })
  await expect(page.getByRole('status')).toHaveText(
    'File này không phải bản sao lưu của Violin Ear Trainer.',
  )
  await expect(page.getByText('Cài lên màn hình chính')).toBeVisible()
})
