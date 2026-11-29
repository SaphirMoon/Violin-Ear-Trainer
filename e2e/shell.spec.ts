import { expect, test } from '@playwright/test'

const h1 = (page: import('@playwright/test').Page) => page.getByRole('heading', { level: 1 })

test.describe('desktop rail', () => {
  test('home renders today’s session and the four tiers', async ({ page }) => {
    await page.goto('/')
    await expect(h1(page)).toHaveText('Buổi tập hôm nay')
    await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeVisible()
    await expect(page.getByRole('link', { name: /^Tầng \d:/ })).toHaveCount(8) // rail + home cards
  })

  test('navigation links switch pages via the hash', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' })

    await nav.getByRole('link', { name: 'Tuner' }).click()
    await expect(page).toHaveURL(/#\/tuner$/)
    await expect(h1(page)).toHaveText('Tuner')
    await expect(nav.getByRole('link', { name: 'Tuner' })).toHaveAttribute('aria-current', 'page')

    await nav.getByRole('link', { name: 'Tầng 2: Nghe phô' }).click()
    await expect(h1(page)).toHaveText('Nghe phô')

    await page.goBack()
    await expect(h1(page)).toHaveText('Tuner')
  })

  test('deep link opens the right page', async ({ page }) => {
    await page.goto('/#/settings')
    await expect(h1(page)).toHaveText('Cài đặt')
  })
})

test.describe('phone dock', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('dock replaces the rail and tiers open from home', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeHidden()
    const dock = page.getByRole('navigation', { name: 'Điều hướng nhanh' })
    await expect(dock).toBeVisible()

    await dock.getByRole('link', { name: 'Tiến bộ' }).click()
    await expect(h1(page)).toHaveText('Tiến bộ')

    await dock.getByRole('link', { name: 'Hôm nay' }).click()
    await page.getByRole('link', { name: 'Tầng 4: Tự nghe' }).click()
    await expect(h1(page)).toHaveText('Tự nghe')
  })

  test('page never scrolls sideways', async ({ page }) => {
    await page.goto('/')
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
