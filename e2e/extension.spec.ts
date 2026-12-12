import { expect, test, type Page } from '@playwright/test'

/** What a hover-translate extension (e.g. TransOver) does: swap the page's text nodes for copies. */
const swapTextNodes = (page: Page) =>
  page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const nodes: Text[] = []
    while (walker.nextNode()) nodes.push(walker.currentNode as Text)
    for (const t of nodes) t.replaceWith(document.createTextNode(t.data))
  })

test('the tuner survives an extension that swaps text nodes', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/tuner')
  for (let i = 0; i < 3; i++) {
    await swapTextNodes(page)
    await page.getByRole('button', { name: 'Bật micro' }).click()
    await expect(page.getByRole('button', { name: 'Tắt micro' })).toBeVisible()
    await swapTextNodes(page)
    await page.getByRole('button', { name: 'Tắt micro' }).click()
    await expect(page.getByRole('button', { name: 'Bật micro' })).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('a removed or reordered text node does not blank the page', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/#/settings')
  // Swap every text node, then render a lot: the settings page re-renders the mic test panel.
  await swapTextNodes(page)
  await page.getByRole('button', { name: 'Thử micro' }).click()
  await swapTextNodes(page)
  await page.getByRole('button', { name: 'Dừng thử' }).click()
  await expect(page.getByRole('button', { name: 'Thử micro' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cài đặt', level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})

test('DOM calls on a node an extension swapped out degrade instead of throwing', async ({
  page,
}) => {
  await page.goto('/')
  const result = await page.evaluate(() => {
    const box = document.createElement('div')
    const stale = document.createTextNode('Bật micro')
    box.append(stale)
    stale.replaceWith(document.createTextNode('Bật micro')) // what the extension does
    const icon = document.createElement('svg')
    box.insertBefore(icon, stale) // React still points at the old text node
    box.removeChild(stale)
    return { last: box.lastChild === icon, size: box.childNodes.length }
  })
  expect(result).toEqual({ last: true, size: 2 })
})
