import { expect, type Page } from '@playwright/test'

export async function loginAs(page: Page, role: 'coordinator' | 'supervisor' | 'student') {
  await page.goto('/login')
  await page.getByTestId(`demo-${role}`).click()
  await page.getByTestId('login-submit').click()
  await expect(page).toHaveURL(/\/dashboard/)
}

export async function logout(page: Page) {
  await page.getByTestId('user-menu').click()
  await page.getByTestId('logout').click()
  await expect(page).toHaveURL(/\/login/)
}

export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1200) < 1024
