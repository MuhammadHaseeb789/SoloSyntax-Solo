#!/usr/bin/env node
/**
 * Day 1 requirement checker. Maps every organiser requirement to an automated check.
 *   npm run verify:day1             (commit checks are warnings)
 *   npm run verify:day1 -- --strict (commit checks must pass - run right before submitting)
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const strict = process.argv.includes('--strict')
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '')
const git = (cmd) => { try { return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString() } catch { return null } }
const results = []
const check = (group, label, ok, level = 'fail') => results.push({ group, label, ok: !!ok, level })

// P1 - Problem & scope
const readme = read('README.md')
check('P1', 'README.md exists', readme)
check('P1', 'Selected problem #5 named', /Problem #5/.test(readme) && /OBE/.test(readme))
check('P1', 'User roles documented (Coordinator / Supervisor / Student Group)', /## 3\. User roles/.test(readme) && /Coordinator/.test(readme) && /Supervisor/.test(readme) && /Student Group/.test(readme))
check('P1', 'Workflows documented', /## 4\. Workflows/.test(readme))
check('P1', 'Business rules documented', /## 5\. Business rules/.test(readme) && (readme.match(/\| BR-\d+/g) ?? []).length >= 10)

// P2 - Architecture, security, freemium
const arch = read('ARCHITECTURE.md')
const routes = read('src/routes/AppRoutes.tsx')
check('P2', 'ARCHITECTURE.md exists', arch)
check('P2', 'API endpoints mapped', /## 2\. API endpoints/.test(arch) && (arch.match(/`\/api\//g) ?? []).length >= 10)
check('P2', 'Security boundaries: .env isolation, auth guards, DB access rules', /\.env/.test(arch) && /Auth guards/.test(arch) && /Database access rules/.test(arch))
check('P2', 'Freemium cloud stack listed', /Freemium/.test(arch) && /Vercel/.test(arch) && /Supabase/.test(arch))
check('P2', '/architecture route exists in the website', /path="\/architecture"/.test(routes) && existsSync('src/pages/ArchitecturePage.tsx'))
check('P2', '.env.example present, .env ignored', existsSync('.env.example') && /^\.env$/m.test(read('.gitignore')))
check('P2', 'Security headers configured (vercel.json)', /Content-Security-Policy/.test(read('vercel.json')))

// P3 - UI, states, middlewares
const pages = ['LoginPage', 'DashboardPage', 'ProjectsBoardPage', 'ProjectDetailPage', 'SubmitMilestonePage', 'ReviewQueuePage', 'ReviewWorkspacePage', 'ObeAttainmentPage', 'LedgerPage', 'ArchitecturePage', 'ForbiddenPage', 'NotFoundPage']
check('P3', `All ${pages.length} screens present`, pages.every((p) => existsSync(`src/pages/${p}.tsx`)))
const states = read('src/components/common/states.tsx')
check('P3', 'Loading / empty / error state components', /LoadingGrid/.test(states) && /EmptyState/.test(states) && /ErrorState/.test(states))
check('P3', 'Client-side validation middleware (zod)', /z\.object/.test(read('src/middleware/validation.ts')))
check('P3', 'API interceptors (auth, request-id, retry, 401/403)', /installInterceptors/.test(read('src/middleware/interceptors.ts')) && /Authorization/.test(read('src/middleware/interceptors.ts')))
check('P3', 'Route guards (RequireAuth / RequireRole)', /RequireAuth/.test(read('src/middleware/guards.tsx')) && /RequireRole/.test(read('src/middleware/guards.tsx')))
const allSrc = pages.map((p) => read(`src/pages/${p}.tsx`)).join('\n') + read('src/components/layout/AppShell.tsx')
check('P3', 'Responsive breakpoints used (sm/md/lg/xl)', ['sm:', 'md:', 'lg:', 'xl:'].every((b) => allSrc.includes(b)))
check('P3', 'Mobile navigation drawer + collapsible desktop sidebar', /mobile-menu/.test(allSrc) && /collapse-sidebar/.test(allSrc))
check('P3', 'Multi-role dashboards (Duo requirement)', /StudentDashboard/.test(read('src/pages/DashboardPage.tsx')) && /StaffDashboard/.test(read('src/pages/DashboardPage.tsx')))
check('P3', 'Desktop + mobile e2e projects configured', /desktop/.test(read('playwright.config.ts')) && /mobile/.test(read('playwright.config.ts')))

// Security
const tracked = git('ls-files')
if (tracked !== null) {
  const envTracked = tracked.split('\n').filter((f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example'))
  check('Security', 'Zero .env files tracked by git', envTracked.length === 0)
}

// Commits
const log = git('log --reverse --pretty=format:%s%x09%an%x09%ae')
if (log === null) {
  check('Commits', 'Git repository initialised', false, strict ? 'fail' : 'warn')
} else {
  const subjects = log.split('\n').map((l) => l.split('\t'))
  const idx = (tag) => subjects.findIndex(([s]) => s.includes(tag))
  const [p1, p2, p3] = ['[Day1-P1]', '[Day1-P2]', '[Day1-P3]'].map(idx)
  const lvl = strict ? 'fail' : 'warn'
  check('Commits', '[Day1-P1] commit present', p1 >= 0, lvl)
  check('Commits', '[Day1-P2] commit present', p2 >= 0, lvl)
  check('Commits', '[Day1-P3] commit present', p3 >= 0, lvl)
  check('Commits', 'Commits are sequential P1 → P2 → P3', p1 >= 0 && p2 > p1 && p3 > p2, lvl)
  const authors = new Set(subjects.map((s) => s[2]))
  console.log(`  i  ${subjects.length} commits by ${authors.size} author(s): ${[...authors].join(', ')}  (Duo teams need 2)`)
}

let failed = 0
let group = ''
for (const r of results) {
  if (r.group !== group) { group = r.group; console.log(`\n${group}`) }
  const icon = r.ok ? '✔' : r.level === 'warn' ? '!' : '✖'
  if (!r.ok && r.level === 'fail') failed++
  console.log(`  ${icon}  ${r.label}`)
}
console.log(failed ? `\n✖ ${failed} Day 1 requirement check(s) failed.\n` : '\n✔ All Day 1 requirement checks passed.\n')
process.exit(failed ? 1 : 0)
