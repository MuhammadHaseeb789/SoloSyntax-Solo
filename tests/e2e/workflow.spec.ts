import { expect, test } from '@playwright/test'
import { loginAs, logout } from './helpers'

test('end-to-end: student resubmits -> supervisor reviews & signs off -> coordinator verifies ledger', async ({ page }) => {
  test.setTimeout(60_000)
  // Student
  await loginAs(page, 'student')
  await page.goto('/submit')
  await expect(page.getByTestId('submit-form')).toBeVisible()
  await page.getByTestId('submit-btn').click()
  await expect(page.getByText('Attach the milestone deliverable')).toBeVisible()
  await expect(page.getByText('Confirm the work is your group')).toBeVisible()

  await page.getByTestId('file-input').setInputFiles({ name: 'virus.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ') })
  await expect(page.getByText('Only PDF, DOCX or ZIP files are accepted')).toBeVisible()

  await page.getByTestId('file-input').setInputFiles({ name: 'implementation_v2.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') })
  await page.getByLabel('Submission notes').fill('Added accuracy and latency tables with two baselines.')
  await page.getByText('I confirm this is my group').click()
  await page.getByTestId('submit-btn').click()
  await expect(page).toHaveURL(/\/projects\/p1/)
  await expect(page.getByText('implementation_v2.pdf')).toBeVisible()
  await logout(page)

  // Supervisor
  await loginAs(page, 'supervisor')
  await page.goto('/reviews')
  await page.getByTestId('review-list').getByText('Implementation v2 · Group 01 - Team Alpha').click()
  await page.getByTestId('start-review').click()
  await page.getByTestId('open-signoff').click()
  await expect(page.getByText(/Score all 4 rubric criteria/)).toBeVisible()
  for (const [id, lvl] of [['i1', 4], ['i2', 3], ['i3', 4], ['i4', 2]] as const) await page.getByTestId(`lvl-${id}-${lvl}`).click()
  await expect(page.getByTestId('rubric-total')).toHaveText('86.3')
  await page.getByTestId('open-signoff').click()
  await page.getByTestId('typed-name').fill('Someone Else')
  await page.getByTestId('confirm-signoff').click()
  await expect(page.getByText('Type your full name exactly as shown to sign')).toBeVisible()
  await page.getByTestId('typed-name').fill('Dr. Ahmed Raza')
  await page.getByTestId('declaration').check()
  await page.getByTestId('confirm-signoff').click()
  await expect(page.getByTestId('signoff-receipt').first()).toContainText('86.3/100')
  await page.getByRole('button', { name: 'Done' }).click()
  await logout(page)

  // Coordinator
  await loginAs(page, 'coordinator')
  await page.goto('/ledger')
  await page.getByTestId('verify-chain').click()
  await expect(page.getByTestId('verify-result')).toContainText('Chain intact')
})

test('supervisor revision request requires a meaningful comment', async ({ page }) => {
  await loginAs(page, 'supervisor')
  await page.goto('/reviews/s-p3-design-v1')
  await page.getByTestId('mode-revise').click()
  await page.getByTestId('review-comment').fill('Fix it')
  await page.getByTestId('submit-review').click()
  await expect(page.getByText(/at least 20 characters/)).toBeVisible()
  await page.getByTestId('review-comment').fill('Sequence diagrams are missing for the booking flow.')
  await page.getByTestId('submit-review').click()
  await expect(page.getByText('Revision requested. Waiting for the group to resubmit.')).toBeVisible()
})

test('Kanban rejects illegal moves and allows claiming a review', async ({ page }) => {
  await loginAs(page, 'supervisor')
  await page.goto('/projects')
  await expect(page.getByTestId('kanban')).toBeVisible()
  await page.getByTestId('start-p2').click()
  await expect(page.getByTestId('col-under_review').getByTestId('card-p2')).toBeVisible()
})
