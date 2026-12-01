#!/usr/bin/env node
/**
 * Fails (exit 1) if secrets or .env files would be committed.
 * Scans git-tracked + staged files when inside a git repo, otherwise the working tree.
 *   npm run check:secrets
 */
import { execSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, basename } from 'node:path'

const root = process.cwd()
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage', 'playwright-report', 'test-results', '.vercel'])
const SELF = new Set(['scripts/check-secrets.mjs'])

function listFiles() {
  try {
    const out = execSync('git ls-files --cached --others --exclude-standard', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString()
    return out.split('\n').filter(Boolean)
  } catch {
    const files = []
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        if (IGNORE_DIRS.has(name)) continue
        const p = join(dir, name)
        if (statSync(p).isDirectory()) walk(p)
        else files.push(relative(root, p).replaceAll('\\', '/'))
      }
    }
    walk(root)
    return files
  }
}

const PATTERNS = [
  ['JWT / Supabase key', /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{10,}/],
  ['Service role assignment', /SUPABASE_SERVICE_ROLE_KEY\s*=\s*['"]?[A-Za-z0-9._-]{20,}/],
  ['Private key block', /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{30,}/],
  ['Stripe live key', /sk_live_[A-Za-z0-9]{16,}/],
  ['Google API key', /AIza[0-9A-Za-z_-]{35}/],
  ['Postgres URL with password', /postgres(ql)?:\/\/[^:\s]+:[^@\s]{6,}@/],
]

const problems = []
const files = listFiles()
for (const f of files) {
  const name = basename(f)
  if (/^\.env(\..+)?$/.test(name) && name !== '.env.example') problems.push(`${f}: .env file must not be committed`)
  if (SELF.has(f) || /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|zip|pdf|lock)$/i.test(f)) continue
  let text
  try { text = readFileSync(join(root, f), 'utf8') } catch { continue }
  if (text.length > 2_000_000) continue
  for (const [label, re] of PATTERNS) {
    const m = text.match(re)
    if (m) problems.push(`${f}: possible ${label} (${m[0].slice(0, 12)}…)`)
  }
}

// .gitignore must protect .env
try {
  const gi = readFileSync(join(root, '.gitignore'), 'utf8')
  if (!/^\.env$/m.test(gi)) problems.push('.gitignore does not list .env')
} catch { problems.push('.gitignore is missing') }

if (problems.length) {
  console.error('\n✖ Secret scan FAILED:\n  ' + problems.join('\n  ') + '\n')
  process.exit(1)
}
console.log(`✔ Secret scan passed: ${files.length} files checked, no .env files or secrets found.`)
