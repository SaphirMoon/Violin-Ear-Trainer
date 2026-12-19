import { expect, test } from '@playwright/test'

test('Chạy gam writes key signatures (FR-SC-02, FR-SC-03, FR-SC-10)', async ({ page }) => {
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Điều hướng chính' })
    .getByRole('link', { name: 'Chạy gam' })
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chạy gam')

  const score = page.getByTestId('score')
  await page.getByRole('radio', { name: 'G', exact: true }).click()
  await page.getByRole('radio', { name: 'Thứ hoà âm' }).click()
  await expect(score).toHaveAttribute('aria-label', /Hoá biểu: 2 dấu giáng, B♭ E♭/)
  await expect(score.locator('[data-line="0"] [data-keysig="flat"]')).toHaveCount(2)
  await expect(score.locator('[data-index]')).toHaveCount(29)

  await page.getByRole('radio', { name: 'A', exact: true }).click()
  await page.getByRole('radio', { name: 'Gam trưởng' }).click()
  await expect(score).toHaveAttribute('aria-label', /Hoá biểu: 3 dấu thăng, F♯ C♯ G♯/)
  await expect(score.locator('[data-line="0"] [data-keysig="sharp"]')).toHaveCount(3)

  await page.getByRole('radio', { name: 'Hợp âm chủ trưởng' }).click()
  await expect(score).toHaveAttribute('aria-label', /Nhịp 3\/4/)
  await expect(score.locator('[data-index]')).toHaveCount(13)
  await expect(page.getByTestId('shift-note')).toHaveCount(0)

  // B, C and D: their own signatures; C and D go up to 3rd position.
  await page.getByRole('radio', { name: 'B', exact: true }).click()
  await page.getByRole('radio', { name: 'Gam trưởng' }).click()
  await expect(score).toHaveAttribute('aria-label', /Hoá biểu: 5 dấu thăng/)
  await page.getByRole('radio', { name: 'C', exact: true }).click()
  await page.getByRole('radio', { name: 'Thứ giai điệu' }).click()
  await expect(score).toHaveAttribute('aria-label', /Hoá biểu: 3 dấu giáng, B♭ E♭ A♭/)
  await expect(page.getByTestId('shift-note')).toContainText('C6')
  await page.getByRole('radio', { name: 'D', exact: true }).click()
  await page.getByRole('radio', { name: 'Gam trưởng' }).click()
  await expect(score).toHaveAttribute('aria-label', /Hoá biểu: 2 dấu thăng, F♯ C♯/)
  await expect(score.locator('[data-index]')).toHaveCount(29)
  await expect(page.getByTestId('shift-note')).toContainText('D6')
})

test('Nghe mẫu highlights the notes in turn and remembers the tempo (FR-SC-04, FR-SC-07)', async ({
  page,
}) => {
  await page.goto('/#/scales')
  await page.getByRole('radio', { name: 'A', exact: true }).click()
  await page.getByRole('radio', { name: 'Hợp âm chủ thứ' }).click()
  await page.getByRole('radio', { name: '2 nốt' }).click()
  // Fastest tempo for two notes per beat: 120 BPM (0.25 s per note).
  await page.getByRole('slider', { name: 'Tempo' }).fill('160')
  await expect(page.getByTestId('tempo-value')).toHaveText('120')
  await expect(page.getByRole('button', { name: 'Nhanh hơn' })).toBeDisabled()

  await page.getByRole('button', { name: 'Nghe mẫu' }).click()
  const current = page.locator('[data-testid="score"] [data-current="true"]')
  await expect(current).toHaveCount(1, { timeout: 15_000 })
  const first = Number(await current.getAttribute('data-index'))
  await expect
    .poll(
      async () =>
        Number(
          (await current.getAttribute('data-index', { timeout: 500 }).catch(() => null)) ?? -1,
        ),
      {
        timeout: 10_000,
      },
    )
    .toBeGreaterThan(first)
  await page.getByRole('button', { name: 'Dừng' }).click()
  await expect(page.getByRole('button', { name: 'Nghe mẫu' })).toBeVisible()
  await expect(current).toHaveCount(0)

  // The tempo choice survives a reload.
  await page.reload()
  await expect(page.getByTestId('tempo-value')).toHaveText('120')
  await expect(page.getByRole('radio', { name: '2 nốt' })).toHaveAttribute('aria-checked', 'true')
})

test('Tự kéo splits the take into notes, scores, saves it and plays it back (FR-SC-06, FR-SC-08, FR-SC-09, FR-SC-11)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Needs the A4 +12 cent fake microphone (Chromium only)')
  // Count played buffers: the recording, and the recorded violin of the in-tune notes.
  await page.addInitScript(() => {
    const w = window as unknown as { bufferStarts: number }
    w.bufferStarts = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      w.bufferStarts++
      return start.apply(this, args)
    }
  })
  await page.goto('/#/scales')
  await page.getByRole('radio', { name: 'A', exact: true }).click()
  await page.getByRole('radio', { name: 'Hợp âm chủ trưởng' }).click()
  await page.getByRole('radio', { name: 'Tắt' }).click() // no metronome
  await expect(page.getByText('Chưa có lượt nào cho bài này.')).toBeVisible()

  for (const round of [1, 2]) {
    await page.getByRole('button', { name: 'Tự kéo' }).click()
    await expect(page.getByText(/Đang nghe, đã nhận ra \d+\/13 nốt/)).toBeVisible()
    await page.waitForTimeout(1500) // the fake microphone holds A4 +12 cents
    await page.getByRole('button', { name: 'Xong' }).click()
    // A4 is found (sharp at ±10), the other notes are missed.
    await expect(page.getByTestId('run-off')).toHaveText('0 / 1')
    await expect(page.getByTestId('run-worst')).toContainText(/A4 \+1[0-4]/)
    const sharp = page.locator('[data-testid="score"] [data-state="sharp"]')
    await expect(sharp).toHaveCount(1)
    expect(['3', '9']).toContain(await sharp.getAttribute('data-index'))
    await expect(
      page.getByRole('list', { name: 'Các lượt gần nhất' }).getByRole('listitem'),
    ).toHaveCount(round)
  }
  await expect(page.getByTestId('run-compare')).toContainText('So với lượt trước')

  // FR-SC-11: listen back to the take, whole and one note at a time.
  const listenBack = page.getByTestId('take-playback')
  await expect(listenBack).toBeVisible()
  const sharpIndex = await page
    .locator('[data-testid="score"] [data-state="sharp"]')
    .getAttribute('data-index')
  // The take opens on its worst note: the sharp A4.
  await expect(page.getByTestId('take-note')).toContainText(
    `Nốt ${Number(sharpIndex) + 1}: A4: già`,
  )
  const starts = () =>
    page.evaluate(() => (window as unknown as { bufferStarts: number }).bufferStarts)
  const before = await starts()
  await listenBack.getByRole('button', { name: 'Nghe lại cả lượt' }).click()
  await expect(listenBack.getByRole('button', { name: 'Dừng' })).toBeVisible()
  // The A4 the microphone heard is highlighted while its audio plays.
  await expect(
    page.locator(`[data-testid="score"] [data-index="${sharpIndex}"][data-current="true"]`),
  ).toHaveCount(1)
  await expect(listenBack.getByRole('button', { name: 'Nghe lại cả lượt' })).toBeVisible({
    timeout: 10_000,
  })
  expect(await starts()).toBeGreaterThan(before)

  // A missed note has no audio: only the in-tune note can be heard.
  await page.locator('[data-testid="score"] [data-index="0"]').click()
  await expect(page.getByTestId('take-note')).toContainText('Nốt 1: A3: bỏ sót')
  await expect(listenBack.getByRole('button', { name: 'Bạn kéo' })).toBeDisabled()
  await expect(listenBack.getByRole('button', { name: 'Nốt đúng' })).toBeEnabled()
  await listenBack.getByRole('button', { name: 'Nốt sau' }).click()
  await expect(page.getByTestId('take-note')).toContainText('Nốt 2:')

  // Clicking the sharp note plays your A4 and then the in-tune one.
  const beforeNote = await starts()
  await page.locator(`[data-testid="score"] [data-index="${sharpIndex}"]`).click()
  await expect(listenBack.getByRole('button', { name: 'Bạn kéo' })).toBeEnabled()
  await expect.poll(starts).toBeGreaterThan(beforeNote)

  // A new take drops the recording.
  await page.getByRole('button', { name: 'Tự kéo' }).click()
  await expect(listenBack).toHaveCount(0)
  await page.getByRole('button', { name: 'Huỷ' }).click()
})

test('Kéo cùng scores each note on the beat grid (FR-SC-05, FR-SC-08)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Needs the A4 +12 cent fake microphone (Chromium only)')
  // Count violin voices (recorded samples, or the sawtooth synth fallback); clicks are triangles.
  await page.addInitScript(() => {
    const w = window as unknown as { voiceStarts: number }
    w.voiceStarts = 0
    const bufferStart = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      w.voiceStarts++
      return bufferStart.apply(this, args)
    }
    const oscStart = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      if (this.type === 'sawtooth') w.voiceStarts++
      return oscStart.apply(this, args)
    }
  })
  await page.goto('/#/scales')
  await page.getByRole('radio', { name: 'A', exact: true }).click()
  await page.getByRole('radio', { name: 'Hợp âm chủ trưởng' }).click()
  await page.getByRole('radio', { name: '2 nốt' }).click()
  await page.getByRole('slider', { name: 'Tempo' }).fill('160')
  await expect(page.getByRole('radio', { name: 'Cả bài mẫu' })).toHaveAttribute(
    'aria-checked',
    'true',
  )

  await page.getByRole('button', { name: 'Kéo cùng' }).click()
  await expect(page.getByText(/kiểm tra micro/)).toBeVisible()
  await expect(page.locator('[data-testid="score"] [data-current="true"]')).toHaveCount(1, {
    timeout: 15_000,
  })
  // The fake microphone holds A4 +12 cents: the two A4s are sharp, the rest are wrong notes.
  await expect(page.getByTestId('run-worst')).toContainText(/A4 \+1[0-4]/, { timeout: 20_000 })
  await expect(page.getByTestId('leak-warning')).toHaveCount(0)
  // The model was played: the test tone plus all 13 notes of the arpeggio.
  expect(
    await page.evaluate(() => (window as unknown as { voiceStarts: number }).voiceStarts),
  ).toBeGreaterThanOrEqual(14)
  const score = page.getByTestId('score')
  await expect(score.locator('[data-state="sharp"]')).toHaveCount(2)
  expect(await score.locator('[data-state="wrong"]').count()).toBeGreaterThan(5)
  await expect(page.getByText(/^Nốt \d+ \(.+\): bạn kéo A4$/).first()).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Các lượt gần nhất' }).getByRole('listitem').first(),
  ).toContainText('Kéo cùng')
  // The grid slots find each note in the recording, so every note can be heard (FR-SC-11).
  await expect(page.getByTestId('take-playback')).toBeVisible()
  await page.locator('[data-testid="score"] [data-index="0"]').click()
  await expect(page.getByRole('button', { name: 'Bạn kéo' })).toBeEnabled()
})
