import { expect, test } from '@playwright/test'

test('works offline after the first load (NFR-02)', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Service worker offline emulation is checked in Chromium')
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Buổi tập hôm nay')
  // Wait until the service worker controls the page and has precached the app.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r))
    }
  })

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Buổi tập hôm nay')
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Tuner' })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuner')
  // Bundled fonts are served from the cache too.
  const fontsOk = await page.evaluate(async () => {
    await document.fonts.ready
    return document.fonts.check('600 32px "Fraunces Variable"', 'Tuner')
  })
  expect(fontsOk).toBe(true)
  await context.setOffline(false)
})

test('serves an installable manifest', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest')
  expect(res.ok()).toBe(true)
  const manifest = await res.json()
  expect(manifest).toMatchObject({ name: 'Violin Ear Trainer', display: 'standalone', lang: 'vi' })
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual([
    '192x192',
    '512x512',
    '512x512',
  ])
})
