#!/usr/bin/env node
/**
 * Creates the three organiser-required commits in order, staging only the files that belong to each phase.
 *   node scripts/day1-commit.mjs P1
 *   node scripts/day1-commit.mjs P2
 *   node scripts/day1-commit.mjs P3
 * Runs the secret scan before every commit and refuses to commit if it fails.
 */
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const PHASES = {
  P1: {
    msg: '[Day1-P1] Problem & Scope: Problem #5 HEC/PEC OBE & FYP Milestone Verification Hub - roles, workflows, business rules',
    paths: ['README.md', '.gitignore', '.env.example', 'docs/PLAN.md'],
  },
  P2: {
    msg: '[Day1-P2] Architecture, Security & Freemium Stack: ARCHITECTURE.md + /architecture page, API map, security boundaries, Vercel + Supabase',
    paths: [
      'ARCHITECTURE.md', 'package.json', 'package-lock.json', 'vite.config.ts', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json',
      'index.html', 'vercel.json', 'netlify.toml', 'public', '.github', 'scripts/check-secrets.mjs', 'scripts/day1-commit.mjs',
      'src/main.tsx', 'src/index.css', 'src/vite-env.d.ts', 'src/types', 'src/lib/utils.ts', 'src/lib/auth.tsx', 'src/lib/architecture.ts', 'src/lib/architecture.test.ts',
      'src/lib/domain', 'src/middleware/session.ts', 'src/middleware/apiClient.ts', 'src/middleware/guards.tsx', 'src/routes', 'src/components/ui', 'src/components/layout',
      'src/components/common/PageHeader.tsx', 'src/pages/ArchitecturePage.tsx', 'src/pages/ForbiddenPage.tsx', 'src/pages/NotFoundPage.tsx',
    ],
  },
  P3: {
    msg: '[Day1-P3] UI Design, Frontend & API Middlewares: responsive desktop/mobile screens, multi-role dashboards, loading/empty/error states, zod validation, interceptors, route guards, tests',
    paths: ['.'],
  },
}

const phase = (process.argv[2] ?? '').toUpperCase()
const cfg = PHASES[phase]
if (!cfg) { console.error('Usage: node scripts/day1-commit.mjs P1|P2|P3'); process.exit(1) }
const run = (c) => execSync(c, { stdio: 'inherit' })

if (!existsSync('.git')) { console.error('Not a git repo. Run: git init && git branch -M main'); process.exit(1) }
run('node scripts/check-secrets.mjs')
const existing = cfg.paths.filter((p) => existsSync(p))
run(`git add -- ${existing.map((p) => `"${p}"`).join(' ')}`)
run(`git commit -m "${cfg.msg}"`)
console.log(`\n✔ ${phase} committed. Next: ${phase === 'P3' ? 'git push -u origin main' : `node scripts/day1-commit.mjs P${Number(phase[1]) + 1}`}`)
