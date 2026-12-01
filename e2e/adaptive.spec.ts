import { expect, test, type Page } from '@playwright/test'

/** Writes skill levels and tier 2 answers straight into IndexedDB. */
async function seedPractice(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('violin-ear-trainer')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const now = Date.now()
          const base = (id: string, at: number) => ({
            id,
            createdAt: at,
            updatedAt: at,
            schemaVersion: 1,
          })
          const tx = open.result.transaction(['skillState', 'trials'], 'readwrite')
          const skills = tx.objectStore('skillState')
          skills.put({
            ...base('discrim:higher-lower:sine', now),
            key: 'discrim:higher-lower:sine',
            currentDeltaCents: 12,
          })
          skills.put({ ...base('inton:P5', now), key: 'inton:P5', currentDeltaCents: 38 })
          const trials = tx.objectStore('trials')
          // Tier 2: in-tune notes mostly called "sharp".
          for (let i = 0; i < 24; i++) {
            const inTune = i < 16
            trials.put({
              ...base(`seed-inton-${i}`, now - (24 - i) * 1000),
              module: 'inton',
              exerciseType: 'drone-P5',
              timbre: 'violin',
              referenceHz: 293.66,
              targetHz: 440,
              deviationCents: inTune ? 0 : -20,
              interval: 'P5',
              correctAnswer: inTune ? 'in-tune' : 'flat',
              userAnswer: inTune && i < 11 ? 'sharp' : inTune ? 'in-tune' : 'flat',
              isCorrect: !(inTune && i < 11),
              reactionMs: 900,
              staircaseLevel: 38,
            })
          }
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
}

test('today’s plan leans towards the weakest tier (FR-SE-01 P1)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('plan-reason')).toContainText('theo mặc định')
  await seedPractice(page)
  await page.reload()
  await expect(page.getByTestId('plan-reason')).toContainText('Thêm thời gian cho Nghe phô')
  await expect(page.getByText('13', { exact: true })).toBeVisible()
})

test('progress page reports an answer bias (FR-PR-03)', async ({ page }) => {
  await page.goto('/#/progress')
  await expect(page.getByTestId('bias-empty')).toBeVisible()
  await seedPractice(page)
  await page.reload()
  await expect(page.getByTestId('bias-list')).toContainText(
    'Nghe phô: khi nốt thật ra đúng, bạn chọn "Già"',
  )
})
