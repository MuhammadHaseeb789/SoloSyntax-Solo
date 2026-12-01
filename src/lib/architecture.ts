import type { Role } from '@/types'

/**
 * Architecture manifest - rendered on /architecture and mirrored in ARCHITECTURE.md.
 * A unit test asserts every endpoint the frontend calls is listed here.
 */

export interface EndpointDoc {
  method: 'GET' | 'POST' | 'PATCH'
  path: string
  roles: Role[] | 'public'
  purpose: string
  rules: string
}

export const API_ENDPOINTS: EndpointDoc[] = [
  { method: 'POST', path: '/api/auth/login', roles: 'public', purpose: 'Email + password sign-in (Supabase Auth) → short-lived JWT', rules: 'Rate-limited 5/min per IP · .edu.pk email only · generic error message' },
  { method: 'GET', path: '/api/auth/me', roles: ['coordinator', 'supervisor', 'student'], purpose: 'Current profile + role', rules: 'JWT verified server-side; role read from DB, never from client' },
  { method: 'GET', path: '/api/dashboard/summary', roles: ['coordinator', 'supervisor', 'student'], purpose: 'Bento KPIs, pipeline, deadlines, activity', rules: 'Aggregates only rows the caller can see (RLS)' },
  { method: 'GET', path: '/api/projects', roles: ['coordinator', 'supervisor', 'student'], purpose: 'Projects with derived Kanban stage', rules: 'Coordinator: all · Supervisor: assigned · Student: own group' },
  { method: 'GET', path: '/api/projects/:id', roles: ['coordinator', 'supervisor', 'student'], purpose: 'Project, members, milestone timeline', rules: 'Out-of-scope id → 404 (no existence leak)' },
  { method: 'PATCH', path: '/api/projects/:id/stage', roles: ['supervisor'], purpose: 'Kanban move: Submitted → Under Review', rules: 'Only legal manual transition; other moves → 409. Stage is derived' },
  { method: 'GET', path: '/api/submissions', roles: ['coordinator', 'supervisor', 'student'], purpose: 'Submission list (filters: status, projectId)', rules: 'Scoped by RLS' },
  { method: 'GET', path: '/api/submissions/:id', roles: ['coordinator', 'supervisor', 'student'], purpose: 'Submission + comments + signed file URL', rules: 'Storage URL signed for 60 s' },
  { method: 'POST', path: '/api/projects/:id/milestones/:key/submissions', roles: ['student'], purpose: 'Submit / resubmit a milestone deliverable (new version)', rules: 'Own group only · previous milestone verified · PDF/DOCX/ZIP ≤ 10 MB · late flag · revision limit 3' },
  { method: 'POST', path: '/api/submissions/:id/start-review', roles: ['supervisor'], purpose: 'Claim review (Submitted → Under Review)', rules: 'Assigned supervisor only' },
  { method: 'POST', path: '/api/submissions/:id/review', roles: ['supervisor'], purpose: 'Request revision or reject with feedback', rules: 'Comment ≥ 20 chars · state machine enforced · revision counter' },
  { method: 'POST', path: '/api/submissions/:id/signoff', roles: ['supervisor'], purpose: 'Approve + digital sign-off; server computes rubric score & CLO split', rules: 'Typed-name signature · all criteria scored · SHA-256 hash chain · next milestone unlocked' },
  { method: 'GET', path: '/api/signoffs', roles: ['coordinator', 'supervisor'], purpose: 'Append-only sign-off ledger', rules: 'Supervisor sees own groups only' },
  { method: 'GET', path: '/api/signoffs/verify', roles: ['coordinator'], purpose: 'Recompute the whole hash chain and report integrity', rules: 'Read-only, coordinator only' },
  { method: 'GET', path: '/api/rubrics/:key', roles: ['coordinator', 'supervisor', 'student'], purpose: 'Rubric criteria, weights, CLO mapping', rules: 'Weights must sum to 100 (DB check constraint)' },
  { method: 'GET', path: '/api/obe/attainment', roles: ['coordinator', 'supervisor'], purpose: 'CLO & PLO attainment report', rules: 'Threshold 50% · target 70% · mapping-strength-weighted PLO' },
  { method: 'GET', path: '/api/health', roles: 'public', purpose: 'Liveness + DB ping (daily Vercel Cron keeps Supabase free tier awake)', rules: 'No data returned' },
]

export const SECURITY_BOUNDARIES: { title: string; layer: string; points: string[] }[] = [
  {
    title: '.env & secret isolation',
    layer: 'Build / deploy',
    points: [
      '.env* git-ignored; only .env.example (placeholders) is committed',
      'Only VITE_* vars reach the browser: API mode, public Supabase URL + anon key (safe under RLS)',
      'SUPABASE_SERVICE_ROLE_KEY & SIGNOFF_HMAC_SECRET live only in Vercel Function env vars',
      'npm run check:secrets scans the repo for keys / JWTs / .env files before every push',
    ],
  },
  {
    title: 'Auth guards',
    layer: 'Browser + API',
    points: [
      'Client: RequireAuth / RequireRole route guards, <Can> action guards, 403 page',
      'Client: interceptor blocks calls with an expired session and redirects to /login (safe ?next=)',
      'Server: every Function verifies the Supabase JWT and loads role from profiles (never trusts client role)',
      'Ownership checks: supervisor must be assigned; student must be a group member',
    ],
  },
  {
    title: 'Database access rules (RLS)',
    layer: 'Supabase Postgres',
    points: [
      'Row-Level Security ON for every table; default deny',
      'projects / submissions: visible if coordinator OR assigned supervisor OR group member',
      'signoffs: INSERT via service role only; UPDATE/DELETE revoked + trigger → append-only',
      'Evidence files in a PRIVATE storage bucket; access through 60-second signed URLs',
    ],
  },
  {
    title: 'Input validation',
    layer: 'Browser + API',
    points: [
      'zod schemas on every form (email domain, file type/size, comment length, rubric completeness)',
      'Same rules re-checked server-side (shared src/lib/domain module) → 422 with field details',
      'Free text sanitised (tags & control characters stripped); React escapes output',
      'Idempotency-Key on every write to prevent double submissions',
    ],
  },
  {
    title: 'Transport & headers',
    layer: 'Vercel edge',
    points: [
      'HTTPS only + HSTS preload',
      'Strict CSP (script-src self, frame-ancestors none), X-Frame-Options DENY, nosniff',
      'Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy',
      'Token in sessionStorage (cleared with tab) + auto-logout at expiry',
    ],
  },
  {
    title: 'Audit & integrity',
    layer: 'API + DB',
    points: [
      'Every sign-off stores payloadHash = SHA-256(canonical JSON) and hash = SHA-256(prevHash:payloadHash)',
      'Coordinator can re-verify the whole chain from /ledger',
      'X-Request-Id on every call for tracing; state transitions enforced by one shared state machine',
    ],
  },
]

export const FREEMIUM_STACK: { layer: string; service: string; tier: string; why: string }[] = [
  { layer: 'Frontend hosting', service: 'Vercel', tier: 'Hobby (free)', why: 'Global CDN, Git push → preview deploys, immutable asset caching, security headers via vercel.json' },
  { layer: 'API', service: 'Vercel Functions (/api)', tier: 'Hobby (free)', why: 'Same repo & domain (no CORS), Node runtime, shared TypeScript business rules, Vercel Cron for keep-alive' },
  { layer: 'Database', service: 'Supabase Postgres', tier: 'Free (500 MB)', why: 'Relational data, Row-Level Security, SQL check constraints & triggers' },
  { layer: 'Auth', service: 'Supabase Auth', tier: 'Free (50k MAU)', why: 'Email/password, JWT, role stored in profiles table' },
  { layer: 'File storage', service: 'Supabase Storage', tier: 'Free (1 GB)', why: 'Private bucket for deliverables, signed URLs' },
  { layer: 'Fallback hosts', service: 'Netlify / Cloudflare Pages', tier: 'Free', why: 'netlify.toml and _redirects included. Same static build' },
  { layer: 'CI', service: 'GitHub Actions', tier: 'Free (public repo)', why: 'Typecheck, unit tests, build and secret scan on every push' },
]

export const PERMISSIONS: { action: string; coordinator: boolean; supervisor: boolean; student: boolean }[] = [
  { action: 'View all cohort projects', coordinator: true, supervisor: false, student: false },
  { action: 'View assigned / own project', coordinator: true, supervisor: true, student: true },
  { action: 'Submit / resubmit milestone', coordinator: false, supervisor: false, student: true },
  { action: 'Start review, request revision, reject', coordinator: false, supervisor: true, student: false },
  { action: 'Score rubric & digitally sign off', coordinator: false, supervisor: true, student: false },
  { action: 'View CLO / PLO attainment', coordinator: true, supervisor: true, student: false },
  { action: 'View sign-off ledger', coordinator: true, supervisor: true, student: false },
  { action: 'Verify ledger hash chain', coordinator: true, supervisor: false, student: false },
  { action: 'Configure rubrics, deadlines, CLO-PLO map (Day 2)', coordinator: true, supervisor: false, student: false },
]

export const DATA_MODEL: { table: string; columns: string; rls: string }[] = [
  { table: 'profiles', columns: 'id (auth.uid), name, email, role, department', rls: 'self read; coordinator read all' },
  { table: 'projects', columns: 'id, code, title, program, batch, supervisor_id', rls: 'coordinator | supervisor_id = uid | member' },
  { table: 'project_members', columns: 'project_id, user_id, roll_no', rls: 'same as project' },
  { table: 'milestones', columns: 'project_id, key, status, due_date, revisions, score', rls: 'same as project; writes via API only' },
  { table: 'submissions', columns: 'id, project_id, milestone_key, version, file_path, notes, late, status', rls: 'same as project; student insert own' },
  { table: 'review_comments', columns: 'submission_id, author_id, text, created_at', rls: 'same as submission' },
  { table: 'signoffs', columns: 'seq, submission_id, supervisor_id, score, rubric_levels, payload_hash, prev_hash, hash, signed_at', rls: 'append-only; no update/delete' },
  { table: 'rubrics / clos / clo_plo_map', columns: 'criteria, weights, CLO → PLO strength', rls: 'read: authenticated; write: coordinator' },
]

export const SIGNOFF_FLOW: { actor: string; step: string }[] = [
  { actor: 'Browser', step: 'Supervisor scores every rubric criterion; zod checks completeness and shows a preview score' },
  { actor: 'Browser', step: 'Sign dialog: typed full name + declaration validated client-side' },
  { actor: 'Interceptor', step: 'Adds Authorization: Bearer <JWT>, X-Request-Id, Idempotency-Key' },
  { actor: 'Vercel Function', step: 'Verifies JWT → loads role → checks caller is the assigned supervisor' },
  { actor: 'Vercel Function', step: 'Re-validates the payload and checks the state machine (Under Review → Approved)' },
  { actor: 'Vercel Function', step: 'Computes the rubric score and CLO split server-side, ignoring any client score' },
  { actor: 'Supabase', step: 'One transaction: update submission + milestone, unlock next milestone, insert hash-chained signoff' },
  { actor: 'Browser', step: 'Receipt shows ledger #, SHA-256 hash and previous hash; dashboards revalidate' },
]
