import { expect, test } from '@playwright/test'

test('Nghe bản nhạc: open a piano score, play it, pick hands, tempo and bar (FR-LS-01…04)', async ({
  page,
}) => {
  // Count the piano's oscillators as they start.
  await page.addInitScript(() => {
    const w = window as unknown as { oscStarts: number }
    w.oscStarts = 0
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      w.oscStarts++
      return start.apply(this, args)
    }
  })
  await page.goto('/#/listen')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nghe bản nhạc')
  const file = page.getByLabel('Chọn file MusicXML để nghe')

  await file.setInputFiles({
    name: 'x.musicxml',
    mimeType: 'application/xml',
    buffer: Buffer.from('<html/>'),
  })
  await expect(page.getByTestId('listen-error')).toHaveText(
    'File này không phải bản nhạc MusicXML.',
  )

  await file.setInputFiles('e2e/fixtures/piano.musicxml')
  const player = page.getByTestId('score-player')
  await expect(player.getByRole('heading', { name: 'Valse nhỏ cho piano' })).toBeVisible()
  // Seven written bars, nine played: bars 3–4 repeat before the second ending.
  await expect(player.getByText('2 khuông · 9 ô nhịp · 0:17')).toBeVisible()
  await expect(player.getByRole('checkbox', { name: 'Piano – tay phải' })).toBeChecked()
  await expect(player.getByRole('checkbox', { name: 'Piano – tay trái' })).toBeChecked()
  await expect(page.getByTestId('listen-bpm')).toHaveText('96')
  await expect(page.getByTestId('piano-roll')).toBeVisible()

  const position = page.getByTestId('listen-position')
  await expect(position).toHaveText('Ô nhịp 1 (1/9) · 0:00 / 0:17')
  await player.getByRole('button', { name: 'Phát' }).click()
  await expect(position).toContainText('Ô nhịp 2 (2/9)', { timeout: 5_000 })
  expect(
    await page.evaluate(() => (window as unknown as { oscStarts: number }).oscStarts),
  ).toBeGreaterThan(4)
  await player.getByRole('button', { name: 'Tạm dừng' }).click()
  await expect(player.getByRole('button', { name: 'Phát' })).toBeVisible()

  // Jump to the sixth bar played: bar 3 again, on the repeat.
  await player.getByRole('slider', { name: 'Đến ô nhịp' }).fill('5')
  await expect(position).toContainText('Ô nhịp 3 (6/9)')
  await player.getByRole('button', { name: 'Về đầu' }).click()
  await expect(position).toContainText('Ô nhịp 1 (1/9)')

  // Hands and tempo are kept with the score.
  await player.getByRole('checkbox', { name: 'Piano – tay trái' }).uncheck()
  await player.getByRole('button', { name: 'Nhanh hơn' }).click()
  await expect(page.getByTestId('listen-bpm')).toHaveText('98')
  await expect(player.getByText('BPM · 102% tempo gốc 96')).toBeVisible()
  // The choice is saved in the background: wait for it to reach IndexedDB before reloading.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<string>((resolve) => {
            const open = indexedDB.open('violin-ear-trainer')
            open.onsuccess = () => {
              const get = open.result.transaction('scores').objectStore('scores').getAll()
              get.onsuccess = () => {
                const [s] = get.result as { bpm?: number; muted?: number[] }[]
                resolve(`${s?.bpm}:${s?.muted?.join(',')}`)
                open.result.close()
              }
            }
          }),
      ),
    )
    .toBe('98:1')
  await page.reload()
  await expect(page.getByTestId('listen-bpm')).toHaveText('98')
  await expect(player.getByRole('checkbox', { name: 'Piano – tay trái' })).not.toBeChecked()
  await player.getByRole('button', { name: 'Về tempo gốc' }).click()
  await expect(page.getByTestId('listen-bpm')).toHaveText('96')

  // Deleting asks first.
  await page.getByRole('button', { name: 'Xoá bản nhạc' }).click()
  await page.getByRole('button', { name: 'Xoá hẳn' }).click()
  await expect(player).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mở file MusicXML' })).toBeVisible()
})
