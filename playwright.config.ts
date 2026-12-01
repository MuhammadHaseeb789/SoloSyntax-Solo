import { defineConfig, devices } from '@playwright/test'

const executablePath = process.env.PW_CHROME_PATH || undefined
const baseURL = process.env.E2E_BASE_URL || 'http://localhost:4173'

/**
 * Runs the Day 1 acceptance suite on a desktop and a mobile viewport.
 *   npm run build && npm run test:e2e              (local preview)
 *   E2E_BASE_URL=https://your-app.vercel.app npm run test:e2e   (against the live staging URL)
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure', launchOptions: { executablePath } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : { command: 'npm run preview', url: baseURL, reuseExistingServer: true, timeout: 60_000 },
})
