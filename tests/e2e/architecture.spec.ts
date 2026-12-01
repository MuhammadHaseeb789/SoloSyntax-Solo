import { expect, test } from '@playwright/test'

test('/architecture is public and maps endpoints, security boundaries and freemium stack', async ({ page }) => {
  await page.goto('/architecture')
  await expect(page.getByTestId('architecture-page')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Architecture, security & stack flow' })).toBeVisible()
  const table = page.getByTestId('endpoint-table')
  await expect(table).toContainText('/api/submissions/:id/signoff')
  await expect(table).toContainText('/api/obe/attainment')
  await expect(page.getByRole('heading', { name: 'Security boundaries' })).toBeVisible()
  for (const t of ['.env & secret isolation', 'Auth guards', 'Database access rules (RLS)']) await expect(page.getByText(t, { exact: true })).toBeVisible()
  await expect(page.getByTestId('stack-table')).toContainText('Supabase')
  await expect(page.getByTestId('stack-table')).toContainText('Vercel')
  await expect(page.getByTestId('role-matrix')).toBeVisible()
  // filter endpoints by role
  await page.getByLabel('Filter endpoints by role').selectOption('student')
  await expect(table).not.toContainText('/api/signoffs/verify')
})
