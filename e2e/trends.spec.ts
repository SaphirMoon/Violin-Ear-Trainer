import { expect, test, type Page } from '@playwright/test'

/** Tier 1 answers: 12 last week at 30 cents, 12 this week at 15 cents. */
async function seedTwoWeeks(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('violin-ear-trainer')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const now = Date.now()
          const day = 86_400_000
          const tx = open.result.transaction(['trials'], 'readwrite')
          const trials = tx.objectStore('trials')
          for (let i = 0; i < 24; i++) {
            const thisWeek = i >= 12
            const at = now - (thisWeek ? 2 : 9) * day - i * 1000
            trials.put({
              id: `seed-discrim-${i}`,
              createdAt: at,
              updatedAt: at,
              schemaVersion: 1,
              module: 'discrim',
              exerciseType: 'higher-lower',
              timbre: 'sine',
              referenceHz: 440,
              targetHz: 441,
              deviationCents: thisWeek ? 15 : 30,
              correctAnswer: 'higher',
              userAnswer: 'higher',
              isCorrect: true,
              reactionMs: 800,
              staircaseLevel: thisWeek ? 15 : 30,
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

test('home compares this week with last week per tier', async ({ page }) => {
  await page.goto('/')
  const trends = page.getByTestId('weekly-trends')
  await expect(trends).toContainText('Tuần này chưa đủ 10 lượt')
  await seedTwoWeeks(page)
  await page.reload()
  const tier1 = trends.getByRole('listitem').first()
  await expect(tier1).toContainText('15 cent')
  await expect(tier1).toContainText('tuần trước 30 cent')
  await expect(tier1).toContainText('Tiến bộ')
})
