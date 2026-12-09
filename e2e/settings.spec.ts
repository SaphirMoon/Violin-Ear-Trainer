import { expect, test, type Page } from '@playwright/test'

/** Reads the stored settings record straight from IndexedDB. */
function storedSettings(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown> | undefined>((resolve, reject) => {
        const open = indexedDB.open('violin-ear-trainer')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readonly')
          const get = tx.objectStore('settings').get('settings')
          get.onsuccess = () => resolve(get.result as Record<string, unknown> | undefined)
          get.onerror = () => reject(get.error)
        }
      }),
  )
}

test('settings persist across reloads (FR-ST-01, FR-PR-02)', async ({ page }) => {
  await page.goto('/#/settings')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cài đặt')

  await page.getByRole('button', { name: '442 Hz' }).click()
  await page.getByRole('radio', { name: 'Đô Rê Mi' }).click()
  await expect(page.getByText('Ví dụ: Fa♯4')).toBeVisible()

  await expect
    .poll(async () => {
      const st = await storedSettings(page)
      return st && [st.a4Hz, st.noteNaming]
    })
    .toEqual([442, 'solfege'])

  await page.reload()
  await expect(page.getByRole('button', { name: '442 Hz' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('radio', { name: 'Đô Rê Mi' })).toHaveAttribute(
    'aria-checked',
    'true',
  )

  // The audio lab follows the saved naming.
  await page.goto('/#/dev')
  await expect(page.getByRole('combobox', { name: 'Nốt' })).toContainText('La4')
})

test('theme setting switches and survives a reload', async ({ page }) => {
  await page.goto('/#/settings')
  await page.getByRole('radio', { name: 'Sáng' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('radio', { name: 'Sáng' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('radio', { name: 'Tối' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('the theme picked last on this device wins over an unfinished database write', async ({
  page,
}) => {
  await page.goto('/#/settings')
  await page.getByRole('radio', { name: 'Tối' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  // As if "Sáng" was picked and the page reloaded before IndexedDB saved it.
  await page.evaluate(() => localStorage.setItem('vet-theme', 'light'))
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('radio', { name: 'Sáng' })).toHaveAttribute('aria-checked', 'true')
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Sáng' })).toHaveAttribute('aria-checked', 'true')
})
