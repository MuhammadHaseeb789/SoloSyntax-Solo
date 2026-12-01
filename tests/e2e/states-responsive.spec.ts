import { expect, test } from '@playwright/test'
import { isMobile, loginAs } from './helpers'

test.describe('Loading / empty / error states', () => {
  test('slow network shows skeletons', async ({ page }) => {
    await loginAs(page, 'coordinator')
    await page.goto('/projects?simulate=slow')
    await expect(page.locator('[data-state="loading"], .skeleton').first()).toBeVisible()
    await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 10_000 })
  })
  test('empty data shows an empty state', async ({ page }) => {
    await loginAs(page, 'coordinator')
    await page.goto('/projects?simulate=empty')
    await expect(page.locator('[data-state="empty"]')).toContainText('No projects to show')
  })
  test('server error shows an error state with retry, and recovers', async ({ page }) => {
    await loginAs(page, 'coordinator')
    await page.goto('/ledger?simulate=error')
    const err = page.locator('[data-state="error"]')
    await expect(err).toContainText('temporarily unavailable', { timeout: 10_000 })
    await page.getByTestId('sim-trigger').click()
    await page.getByTestId('sim-normal').click()
    await expect(page.getByTestId('ledger')).toBeVisible({ timeout: 10_000 })
  })
  test('offline shows a network error', async ({ page }) => {
    await loginAs(page, 'coordinator')
    await page.goto('/obe?simulate=offline')
    await expect(page.locator('[data-state="error"]')).toContainText('offline', { timeout: 10_000 })
  })
})

test.describe('Responsive layout', () => {
  for (const path of ['/dashboard', '/projects', '/obe', '/ledger', '/architecture']) {
    test(`no horizontal page overflow on ${path}`, async ({ page }) => {
      await loginAs(page, 'coordinator')
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(800)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    })
  }

  test('sidebar on desktop, drawer on mobile', async ({ page }) => {
    await loginAs(page, 'coordinator')
    if (isMobile(page)) {
      await expect(page.getByTestId('sidebar')).toBeHidden()
      await page.getByTestId('mobile-menu').click()
      await page.getByRole('dialog', { name: 'Navigation' }).getByRole('link', { name: 'OBE Attainment' }).click()
      await expect(page).toHaveURL(/\/obe/)
      await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeHidden()
    } else {
      await expect(page.getByTestId('sidebar')).toBeVisible()
      const wide = (await page.getByTestId('sidebar').boundingBox())!.width
      await page.getByTestId('collapse-sidebar').click()
      await expect.poll(async () => (await page.getByTestId('sidebar').boundingBox())!.width).toBeLessThan(wide)
    }
  })

  test('student dashboard renders the milestone stepper', async ({ page }) => {
    await loginAs(page, 'student')
    await expect(page.getByLabel('FYP milestone timeline').first()).toBeVisible()
  })
})
