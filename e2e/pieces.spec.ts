import { expect, test } from '@playwright/test'

test('Bài riêng: type a piece, see its score, edit and delete it (FR-SC-12)', async ({ page }) => {
  await page.goto('/#/scales')
  await page.getByRole('link', { name: 'Nhập bài ở Bài riêng' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bài riêng')

  // No piece yet: the editor opens straight away.
  const editor = page.getByTestId('piece-editor')
  await expect(editor.getByRole('heading', { name: 'Thêm bài' })).toBeVisible()
  await editor.getByLabel('Tên bài').fill('Hohmann 31')
  const notes = editor.getByLabel('Nốt', { exact: true })
  await notes.fill('C4 E4 G4 | H4')
  const errors = page.getByTestId('piece-errors')
  await expect(errors).toContainText('Ô nhịp 1 mới có 3/4 phách.')
  await expect(errors).toContainText('Không hiểu “H4”')
  await expect(editor.getByRole('button', { name: 'Lưu bài' })).toBeDisabled()

  await notes.fill('Đô4 E4 G4:2 | G4:8 C5:8 E5 G5 E5 | F#5:2 -:2')
  await expect(errors).toHaveCount(0)
  await editor.getByRole('radio', { name: '3/4' }).click()
  await expect(errors).toContainText('vượt qua vạch nhịp')
  await editor.getByRole('radio', { name: '4/4' }).click()
  await expect(editor.getByText('Xem trước: 9 nốt')).toBeVisible()
  await editor.getByRole('button', { name: 'Lưu bài' }).click()

  // The practice view: the piece's score with its rests and lengths.
  await expect(editor).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Bài' })).toHaveValue(/.+/)
  const score = page.getByTestId('score')
  await expect(score).toHaveAttribute('aria-label', /Bản nhạc Hohmann 31\. .*Nhịp 4\/4/)
  await expect(score.locator('[data-index]')).toHaveCount(9)
  await expect(score.locator('[data-rest="half"]')).toHaveCount(1)
  await expect(score.locator('[data-index="5"] [stroke]')).not.toHaveCount(0)
  await expect(page.getByTestId('tempo-value')).toHaveText('60')
  await expect(page.getByText('Mỗi phách 1 giây')).toBeVisible()
  await expect(page.getByRole('radio', { name: '2 nốt' })).toHaveCount(0)

  // The tempo is kept per piece, across a reload.
  await page.getByRole('button', { name: 'Nhanh hơn' }).click()
  await expect(page.getByTestId('tempo-value')).toHaveText('62')
  await page.reload()
  await expect(page.getByTestId('tempo-value')).toHaveText('62')

  // Edit: the saved text comes back; delete asks first.
  await page.getByRole('button', { name: 'Sửa bài' }).click()
  await expect(editor.getByLabel('Nốt', { exact: true })).toHaveValue(/^Đô4 E4 G4:2/)
  await editor.getByRole('button', { name: 'Huỷ' }).click()
  await page.getByRole('button', { name: 'Sửa bài' }).click()
  await editor.getByRole('button', { name: 'Xoá bài' }).click()
  await expect(editor.getByText('Xoá bài này và các lượt đã kéo?')).toBeVisible()
  await editor.getByRole('button', { name: 'Xoá hẳn' }).click()
  await expect(editor.getByRole('heading', { name: 'Thêm bài' })).toBeVisible()
  await expect(editor.getByLabel('Tên bài')).toHaveValue('')
})

test('Bài riêng: Tự kéo scores the typed notes and plays them back (FR-SC-12)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Needs the A4 +12 cent fake microphone (Chromium only)')
  await page.goto('/#/pieces')
  const editor = page.getByTestId('piece-editor')
  await editor.getByLabel('Tên bài').fill('Thế 3')
  await editor.getByLabel('Nốt', { exact: true }).fill('C5 A4:2 -:4 | E5:2 A4:2')
  await editor.getByRole('button', { name: 'Lưu bài' }).click()
  await page.getByRole('radio', { name: 'Tắt' }).click() // no metronome

  await page.getByRole('button', { name: 'Tự kéo' }).click()
  await expect(page.getByText(/Đang nghe, đã nhận ra \d+\/4 nốt/)).toBeVisible()
  await page.waitForTimeout(1500) // the fake microphone holds A4 +12 cents
  await page.getByRole('button', { name: 'Xong' }).click()
  await expect(page.getByTestId('run-worst')).toContainText(/A4 \+1[0-4]/)
  const sharp = page.locator('[data-testid="score"] [data-state="sharp"]')
  await expect(sharp).toHaveCount(1)
  expect(['1', '3']).toContain(await sharp.getAttribute('data-index'))
  await expect(page.getByTestId('take-playback')).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Các lượt gần nhất' }).getByRole('listitem'),
  ).toHaveCount(1)
})

test('Bài riêng: import a MusicXML file, check it and save it (FR-SC-13)', async ({ page }) => {
  await page.goto('/#/pieces')
  const editor = page.getByTestId('piece-editor')
  const file = page.getByLabel('Chọn file MusicXML')

  // Something that is not a score is refused with a reason.
  await file.setInputFiles({
    name: 'notes.musicxml',
    mimeType: 'application/xml',
    buffer: Buffer.from('<html><body>hi</body></html>'),
  })
  await expect(page.getByTestId('import-error')).toHaveText(
    'File này không phải bản nhạc MusicXML.',
  )

  await file.setInputFiles('e2e/fixtures/study.musicxml')
  await expect(page.getByTestId('import-error')).toHaveCount(0)
  const report = page.getByTestId('import-report')
  await expect(report).toContainText('Đã đọc “study.musicxml”')
  await expect(report).toContainText('File có 2 bè; app lấy bè “Violin”.')
  await expect(editor.getByLabel('Tên bài')).toHaveValue('Bài tập thế 3')
  await expect(editor.getByLabel('Nốt', { exact: true })).toHaveValue(
    '-:2 D5 | G5 F#5:8 E5:8 D5 | C5:2. | B4 A4 -:4 |\nG4:2',
  )
  await expect(editor.getByRole('radio', { name: '3/4' })).toHaveAttribute('aria-checked', 'true')
  await expect(editor.getByText('Xem trước: 9 nốt')).toBeVisible()

  // Nghe thử before saving, at the file's tempo or another one.
  const listen = page.getByTestId('piece-listen')
  await expect(page.getByTestId('tempo-value')).toHaveText('80')
  await listen.getByRole('button', { name: 'Chậm hơn' }).click()
  await expect(page.getByTestId('tempo-value')).toHaveText('78')
  await listen.getByRole('button', { name: 'Nghe thử' }).click()
  await expect(listen.getByRole('button', { name: 'Dừng' })).toBeVisible()
  await expect(listen.getByRole('button', { name: 'Chậm hơn' })).toBeDisabled()
  await expect(editor.locator('[data-testid="score"] [data-current="true"]')).toHaveCount(1, {
    timeout: 10_000,
  })
  await listen.getByRole('button', { name: 'Dừng' }).click()
  await expect(listen.getByRole('button', { name: 'Nghe thử' })).toBeVisible()
  await editor.getByRole('button', { name: 'Lưu bài' }).click()
  await expect(page.getByTestId('tempo-value')).toHaveText('78')

  const score = page.getByTestId('score')
  await expect(score).toHaveAttribute('aria-label', /Bài tập thế 3\. Hoá biểu: 1 dấu thăng/)
  await expect(score.locator('[data-index]')).toHaveCount(9)
  await expect(page.getByRole('button', { name: 'Nhập MusicXML' })).toBeVisible()
})

test('Bài riêng: tied notes are drawn with a tie and count once (FR-SC-12)', async ({ page }) => {
  await page.goto('/#/pieces')
  const editor = page.getByTestId('piece-editor')
  await editor
    .getByLabel('Nốt', { exact: true })
    .fill('C5 E5 G5:2~ | G5:8 A5:8 B5:2. | C6:2.~ C6:8 -:8')
  await expect(page.getByTestId('piece-errors')).toHaveCount(0)
  await expect(editor.getByText('Xem trước: 6 nốt')).toBeVisible()
  const score = editor.getByTestId('score')
  await expect(score.locator('[data-tie]')).toHaveCount(2)
  await expect(score.locator('[data-index="2"]')).toHaveCount(2)
})
