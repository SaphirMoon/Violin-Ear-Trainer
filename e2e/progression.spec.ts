import { expect, test, type Page } from '@playwright/test'

/** Writes an assessment straight into IndexedDB, as if measured `daysAgo` days ago. */
async function seedAssessment(page: Page, timbre: string, thresholdCents: number, daysAgo: number) {
  await page.evaluate(
    ({ timbre, thresholdCents, daysAgo }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('violin-ear-trainer')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const at = Date.now() - daysAgo * 86_400_000
          const tx = open.result.transaction('assessments', 'readwrite')
          tx.objectStore('assessments').put({
            id: `seed-${timbre}-${thresholdCents}`,
            createdAt: at,
            updatedAt: at,
            schemaVersion: 1,
            timbre,
            register: 'A4-E5',
            thresholdCents,
            reversals: [],
            trialCount: 40,
          })
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    { timbre, thresholdCents, daysAgo },
  )
}

test('tier 1 unlocks the violin timbre below 25 cents with sine (FR-DI-05)', async ({ page }) => {
  await page.goto('/#/discrim')
  const violin = page.getByRole('radio', { name: 'Violin (khoá)' })
  await expect(violin).toBeDisabled()
  await expect(page.getByText(/Âm violin mở khi ngưỡng với sóng sine dưới 25 cent/)).toBeVisible()

  await seedAssessment(page, 'sine', 21, 1)
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Violin', exact: true })).toBeEnabled()
  await expect(page.getByText(/Âm violin mở khi/)).toHaveCount(0)
})

test('reminds to re-measure a week after the last assessment (FR-AS-04)', async ({ page }) => {
  await page.goto('/')
  await seedAssessment(page, 'sine', 28, 9)
  await page.reload()
  await expect(page.getByText(/Đã 9 ngày từ lần đo gần nhất/)).toBeVisible()
  await page.getByRole('link', { name: 'Đo lại' }).click()
  await expect(page.getByText('Đến lúc đo lại.')).toBeVisible()
})
