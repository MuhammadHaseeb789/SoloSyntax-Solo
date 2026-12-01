import { expect, test } from '@playwright/test'
import { loginAs } from './helpers'

test.describe('Auth, validation & route guards', () => {
  test('client-side validation blocks bad input without calling the API', async ({ page }) => {
    const calls: string[] = []
    page.on('request', (r) => { if (r.url().includes('/api/')) calls.push(r.url()) })
    await page.goto('/login')
    await page.getByLabel('University email').fill('someone@gmail.com')
    await page.getByLabel('Password', { exact: true }).fill('123')
    await page.getByTestId('login-submit').click()
    await expect(page.getByText('Use your university email (.edu.pk)')).toBeVisible()
    await expect(page.getByText('Password must be at least 8 characters')).toBeVisible()
    expect(calls).toHaveLength(0)
  })

  test('wrong password shows a server error', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('University email').fill('student@lgu.edu.pk')
    await page.getByLabel('Password', { exact: true }).fill('WrongPass1')
    await page.getByTestId('login-submit').click()
    await expect(page.getByTestId('login-error')).toContainText('Incorrect email or password')
  })

  test('anonymous user is redirected to /login and returned after sign-in', async ({ page }) => {
    await page.goto('/ledger')
    await expect(page).toHaveURL(/\/login\?next=%2Fledger/)
    await page.getByTestId('demo-coordinator').click()
    await page.getByTestId('login-submit').click()
    await expect(page).toHaveURL(/\/ledger$/)
  })

  test('student cannot open coordinator pages (403)', async ({ page }) => {
    await loginAs(page, 'student')
    await page.goto('/obe')
    await expect(page.getByTestId('forbidden')).toBeVisible()
    await page.goto('/reviews')
    await expect(page.getByTestId('forbidden')).toBeVisible()
  })

  test('role-specific navigation', async ({ page }) => {
    await loginAs(page, 'student')
    const nav = page.isClosed() ? null : page
    if ((page.viewportSize()?.width ?? 1200) < 1024) await nav!.getByTestId('mobile-menu').click()
    const main = page.getByRole('navigation', { name: 'Main' }).last()
    await expect(main.getByRole('link', { name: 'Submit Milestone' })).toBeVisible()
    await expect(main.getByRole('link', { name: 'OBE Attainment' })).toHaveCount(0)
  })

  test('open redirect is blocked', async ({ page }) => {
    await loginAs(page, 'coordinator')
    await page.goto('/login?next=//evil.example.com')
    await expect(page).toHaveURL(/\/dashboard$/)
  })
})
