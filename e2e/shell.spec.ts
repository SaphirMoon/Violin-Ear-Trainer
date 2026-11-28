import { expect, test } from '@playwright/test'

test('home renders the app shell', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trang chủ')
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeVisible()
})

test('navigation links switch pages via the hash', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })

  await nav.getByRole('link', { name: 'Tuner' }).click()
  await expect(page).toHaveURL(/#\/tuner$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuner')
  await expect(nav.getByRole('link', { name: 'Tuner' })).toHaveAttribute('aria-current', 'page')

  await nav.getByRole('link', { name: 'Tầng 2 · Nghe phô' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tầng 2 · Nghe phô')

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuner')
})

test('deep link opens the right page', async ({ page }) => {
  await page.goto('/#/settings')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cài đặt')
})
