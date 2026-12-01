import type { ApiRequest, ApiResponse, Transport } from '@/middleware/apiClient'
import { ApiError } from '@/middleware/apiClient'
import { simulator } from '@/middleware/simulator'
import { CLOS, MILESTONES, MILESTONE_TITLE, PLOS, RULES, RUBRICS } from '@/lib/domain/constants'
import { buildAttainmentReport, canSubmitMilestone, canTransition, computeRubricScore, isLate, rubricCloBreakdown, toProjectView } from '@/lib/domain/rules'
import { sanitizeText } from '@/middleware/validation'
import type { DashboardSummary, MilestoneKey, Project, ProjectStage, Role, Session, SignOff, Submission, User } from '@/types'
import { DEMO_PASSWORD, SAMPLE_NOTES, USERS, rng, seedProjects } from './seed'
import { GENESIS_HASH, canonical, sha256 } from './hash'

/**
 * In-browser mock of the Day 2 REST API. It enforces the SAME role guards,
 * ownership checks and state transitions the real Vercel Functions will, so the
 * frontend middlewares can be demonstrated end-to-end before the backend exists.
 */

interface Db {
  projects: Project[]
  submissions: Submission[]
  signoffs: SignOff[]
}

const DB_KEY = 'obehub.mockdb.v1'
let db: Db | null = null
let seeding: Promise<Db> | null = null

function persist() {
  try {
    const clean = { ...db!, submissions: db!.submissions.map(({ previewUrl: _p, ...s }) => s) }
    sessionStorage.setItem(DB_KEY, JSON.stringify(clean))
  } catch { /* storage full / unavailable - keep in memory */ }
}

async function getDb(): Promise<Db> {
  if (db) return db
  seeding ??= (async () => {
    try {
      const raw = sessionStorage.getItem(DB_KEY)
      if (raw) return (db = JSON.parse(raw) as Db)
    } catch { /* ignore */ }
    db = await seed()
    persist()
    return db
  })()
  return seeding
}

export function resetMockDb() {
  db = null
  seeding = null
  try { sessionStorage.removeItem(DB_KEY) } catch { /* ignore */ }
}

async function seed(): Promise<Db> {
  const projects = seedProjects()
  const submissions: Submission[] = []
  const signoffs: SignOff[] = []
  const rand = rng(2026)
  const users = Object.fromEntries(USERS.map((u) => [u.id, u]))

  for (const p of projects) {
    p.milestones.forEach((m, idx) => {
      if (m.status === 'locked' || m.status === 'open') return
      const due = new Date(m.dueDate).getTime()
      const versions = m.status === 'revision_requested' ? Math.max(1, m.revisions) : m.revisions + 1
      for (let v = 1; v <= versions; v++) {
        const isLast = v === versions
        const at = new Date(due - (versions - v + 1) * 4 * 86_400_000 + rand() * 86_400_000).toISOString()
        let status: Submission['status'] = 'revision_requested'
        if (isLast) status = m.status === 'verified' ? 'approved' : m.status === 'revision_requested' ? 'revision_requested' : (m.status as Submission['status'])
        const s: Submission = {
          id: `s-${p.id}-${m.key}-v${v}`,
          projectId: p.id,
          projectTitle: p.title,
          groupName: p.groupName,
          milestoneKey: m.key,
          version: v,
          fileName: `${p.code}_${MILESTONES[idx]!.short.replace('.', '')}_v${v}.pdf`,
          fileSize: Math.round(600_000 + rand() * 4_000_000),
          mimeType: 'application/pdf',
          notes: SAMPLE_NOTES[m.key],
          submittedAt: at,
          submittedBy: p.members[0]!.name,
          late: false,
          status,
          comments: [],
        }
        if (status === 'revision_requested') {
          s.comments.push({ id: `c-${s.id}`, authorName: p.supervisorName, authorRole: 'supervisor', text: 'Results section lacks quantitative evaluation. Add accuracy / latency tables and compare with at least two baselines before resubmitting.', at: new Date(new Date(at).getTime() + 2 * 86_400_000).toISOString() })
        }
        if (status === 'approved') {
          const levels: Record<string, number> = {}
          for (const c of RUBRICS[m.key].criteria) levels[c.id] = 2 + Math.round(rand() * 2 - (rand() < 0.12 ? 1 : 0))
          for (const c of RUBRICS[m.key].criteria) levels[c.id] = Math.min(4, Math.max(1, levels[c.id]!))
          s.rubricLevels = levels
          s.rubricTotal = computeRubricScore(RUBRICS[m.key], levels)
          m.score = s.rubricTotal
        }
        submissions.push(s)
      }
    })
  }

  // Build the hash-chained sign-off ledger in chronological order
  const approved = submissions.filter((s) => s.status === 'approved').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))
  for (const s of approved) {
    const p = projects.find((x) => x.id === s.projectId)!
    const signedAt = new Date(new Date(s.submittedAt).getTime() + 3 * 86_400_000).toISOString()
    signoffs.push(await makeSignOff(signoffs, s, p, users[p.supervisorId]!, signedAt))
  }
  return { projects, submissions, signoffs }
}

async function makeSignOff(ledger: SignOff[], s: Submission, p: Project, sup: User, signedAt: string): Promise<SignOff> {
  const prevHash = ledger.at(-1)?.hash ?? GENESIS_HASH
  const payload = { submissionId: s.id, projectId: p.id, milestoneKey: s.milestoneKey, version: s.version, fileName: s.fileName, rubricLevels: s.rubricLevels, score: s.rubricTotal, supervisorId: sup.id, signedAt }
  const payloadHash = await sha256(canonical(payload))
  const hash = await sha256(`${prevHash}:${payloadHash}`)
  return {
    seq: ledger.length + 1,
    id: `so-${ledger.length + 1}`,
    submissionId: s.id,
    projectId: p.id,
    projectTitle: p.title,
    milestoneKey: s.milestoneKey,
    supervisorId: sup.id,
    supervisorName: sup.name,
    score: s.rubricTotal!,
    signedAt,
    payloadHash,
    prevHash,
    hash,
  }
}

/* ------------------------------------------------------------------ */
/* Auth helpers (mock token - Day 2: Supabase JWT verified server-side) */

function issueToken(user: User, expiresAt: number) {
  return `mock.${btoa(user.id)}.${expiresAt}`
}

function authenticate(req: ApiRequest): User {
  const h = req.headers.Authorization ?? ''
  const m = /^Bearer mock\.([^.]+)\.(\d+)$/.exec(h)
  if (!m) throw new ApiError(401, 'UNAUTHENTICATED', 'Missing or invalid token')
  if (Date.now() > Number(m[2])) throw new ApiError(401, 'TOKEN_EXPIRED', 'Your session has expired. Please sign in again.')
  let id = ''
  try { id = atob(m[1]!) } catch { /* fallthrough */ }
  const user = USERS.find((u) => u.id === id)
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Unknown user')
  return user
}

function requireRole(user: User, ...roles: Role[]) {
  if (!roles.includes(user.role)) throw new ApiError(403, 'FORBIDDEN', `This action requires: ${roles.join(' / ')}`)
}

/** Row-level access rule (mirrors the Supabase RLS policy planned for Day 2). */
function canSeeProject(user: User, p: Project) {
  if (user.role === 'coordinator') return true
  if (user.role === 'supervisor') return p.supervisorId === user.id
  return user.projectId === p.id
}

function visibleProjects(d: Db, user: User) {
  return d.projects.filter((p) => canSeeProject(user, p))
}

function getProjectOr404(user: User, d: Db, id: string) {
  const p = d.projects.find((x) => x.id === id)
  // 404 (not 403) for projects outside your scope - do not leak existence
  if (!p || !canSeeProject(user, p)) throw new ApiError(404, 'NOT_FOUND', 'Project not found')
  return p
}

function getSubmissionOr404(user: User, d: Db, id: string) {
  const s = d.submissions.find((x) => x.id === id)
  if (!s) throw new ApiError(404, 'NOT_FOUND', 'Submission not found')
  getProjectOr404(user, d, s.projectId)
  return s
}

/* ------------------------------------------------------------------ */
/* Route table                                                         */

type Handler = (ctx: { req: ApiRequest; params: Record<string, string>; d: Db; user: User | null }) => Promise<unknown> | unknown

const routes: { method: string; pattern: RegExp; keys: string[]; isPublic?: boolean; handler: Handler }[] = []
function route(method: string, path: string, handler: Handler, isPublic = false) {
  const keys: string[] = []
  const pattern = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)' }) + '$')
  routes.push({ method, pattern, keys, handler, isPublic })
}

route('POST', '/auth/login', ({ req }) => {
  const { email, password } = (req.body ?? {}) as { email?: string; password?: string }
  const user = USERS.find((u) => u.email === String(email ?? '').toLowerCase())
  if (!user || password !== DEMO_PASSWORD) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password')
  const expiresAt = Date.now() + RULES.sessionHours * 3_600_000
  const session: Session = { token: issueToken(user, expiresAt), user, expiresAt }
  return session
}, true)

route('GET', '/auth/me', ({ user }) => user)

route('GET', '/dashboard/summary', ({ d, user }) => summary(d, user!))

route('GET', '/projects', ({ d, user }) => {
  if (simulator.get() === 'empty') return []
  return visibleProjects(d, user!).map(toProjectView)
})

route('GET', '/projects/:id', ({ d, user, params }) => toProjectView(getProjectOr404(user!, d, params.id!)))

route('PATCH', '/projects/:id/stage', ({ d, user, params, req }) => {
  requireRole(user!, 'coordinator', 'supervisor')
  const p = getProjectOr404(user!, d, params.id!)
  const target = (req.body as { stage?: ProjectStage })?.stage
  const view = toProjectView(p)
  // Only legal manual transition: Submitted -> Under Review (supervisor claims the review)
  if (view.stage === 'submitted' && target === 'under_review') {
    if (user!.role !== 'supervisor') throw new ApiError(403, 'FORBIDDEN', 'Only the assigned supervisor can start a review')
    const s = latestSubmission(d, p.id, view.current.key)!
    startReview(p, s)
    persist()
    return toProjectView(p)
  }
  throw new ApiError(409, 'INVALID_TRANSITION', `Cannot move from "${view.stage.replace('_', ' ')}" to "${String(target).replace('_', ' ')}". Stages are derived from milestone sign-offs.`)
})

route('GET', '/submissions', ({ d, user, req }) => {
  if (simulator.get() === 'empty') return []
  const status = req.query?.status as string | undefined
  const projectId = req.query?.projectId as string | undefined
  const ids = new Set(visibleProjects(d, user!).map((p) => p.id))
  return d.submissions
    .filter((s) => ids.has(s.projectId))
    .filter((s) => !status || status.split(',').includes(s.status))
    .filter((s) => !projectId || s.projectId === projectId)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
})

route('GET', '/submissions/:id', ({ d, user, params }) => getSubmissionOr404(user!, d, params.id!))

route('POST', '/projects/:id/milestones/:key/submissions', ({ d, user, params, req }) => {
  requireRole(user!, 'student')
  const p = getProjectOr404(user!, d, params.id!)
  const key = params.key as MilestoneKey
  const ms = p.milestones.find((m) => m.key === key)
  if (!ms) throw new ApiError(404, 'NOT_FOUND', 'Milestone not found')
  const check = canSubmitMilestone(p, key)
  if (!check.ok) throw new ApiError(409, 'MILESTONE_LOCKED', check.reason)
  const body = req.body as { fileName?: string; fileSize?: number; mimeType?: string; notes?: string; previewUrl?: string }
  // Server-side re-validation (never trust the client)
  const details: Record<string, string> = {}
  const notes = sanitizeText(String(body?.notes ?? ''))
  if (notes.length < 10) details.notes = 'Submission notes must be at least 10 characters'
  if (!body?.fileName || !RULES.allowedExt.some((e) => body.fileName!.toLowerCase().endsWith(e))) details.file = 'Only PDF, DOCX or ZIP files are accepted'
  if (!body?.fileSize || body.fileSize > RULES.maxFileBytes) details.file = 'File must be 10 MB or smaller'
  if (Object.keys(details).length) throw new ApiError(422, 'VALIDATION_FAILED', 'Some fields are invalid', details)

  const version = d.submissions.filter((s) => s.projectId === p.id && s.milestoneKey === key).length + 1
  const now = new Date()
  const s: Submission = {
    id: `s-${p.id}-${key}-v${version}-${now.getTime().toString(36)}`,
    projectId: p.id,
    projectTitle: p.title,
    groupName: p.groupName,
    milestoneKey: key,
    version,
    fileName: body.fileName!,
    fileSize: body.fileSize!,
    mimeType: body.mimeType ?? 'application/pdf',
    notes,
    submittedAt: now.toISOString(),
    submittedBy: user!.name,
    late: isLate(ms.dueDate, now),
    status: 'submitted',
    comments: [],
    previewUrl: body.previewUrl,
  }
  d.submissions.push(s)
  ms.status = 'submitted'
  p.updatedAt = now.toISOString()
  persist()
  return s
})

route('POST', '/submissions/:id/start-review', ({ d, user, params }) => {
  requireRole(user!, 'supervisor')
  const s = getSubmissionOr404(user!, d, params.id!)
  const p = d.projects.find((x) => x.id === s.projectId)!
  startReview(p, s)
  persist()
  return s
})

route('POST', '/submissions/:id/review', ({ d, user, params, req }) => {
  requireRole(user!, 'supervisor')
  const s = getSubmissionOr404(user!, d, params.id!)
  const p = d.projects.find((x) => x.id === s.projectId)!
  if (p.supervisorId !== user!.id) throw new ApiError(403, 'FORBIDDEN', 'Only the assigned supervisor can review')
  const { decision, comment } = req.body as { decision: 'revise' | 'reject'; comment: string }
  const text = sanitizeText(String(comment ?? ''))
  if (text.length < RULES.minReviewCommentLength) throw new ApiError(422, 'VALIDATION_FAILED', 'Comment too short', { comment: `At least ${RULES.minReviewCommentLength} characters` })
  const to = decision === 'reject' ? 'rejected' : 'revision_requested'
  if (!canTransition(s.status, to)) throw new ApiError(409, 'INVALID_TRANSITION', `Submission is "${s.status.replace('_', ' ')}" - start the review first`)
  const ms = p.milestones.find((m) => m.key === s.milestoneKey)!
  if (to === 'revision_requested') {
    if (ms.revisions >= RULES.maxRevisionsPerMilestone) throw new ApiError(409, 'REVISION_LIMIT', `Revision limit (${RULES.maxRevisionsPerMilestone}) reached - approve or reject`)
    ms.revisions += 1
  }
  s.status = to
  ms.status = to === 'rejected' ? 'rejected' : 'revision_requested'
  s.comments.push({ id: `c-${Date.now()}`, authorName: user!.name, authorRole: 'supervisor', text, at: new Date().toISOString() })
  p.updatedAt = new Date().toISOString()
  persist()
  return s
})

route('POST', '/submissions/:id/signoff', async ({ d, user, params, req }) => {
  requireRole(user!, 'supervisor')
  const s = getSubmissionOr404(user!, d, params.id!)
  const p = d.projects.find((x) => x.id === s.projectId)!
  if (p.supervisorId !== user!.id) throw new ApiError(403, 'FORBIDDEN', 'Only the assigned supervisor can sign off')
  const { rubricLevels, typedName, declaration, comment } = req.body as { rubricLevels: Record<string, number>; typedName: string; declaration: boolean; comment?: string }
  if (!declaration || String(typedName ?? '').trim().toLowerCase() !== user!.name.toLowerCase()) throw new ApiError(422, 'SIGNATURE_MISMATCH', 'Typed name does not match the signing supervisor')
  if (!canTransition(s.status, 'approved')) throw new ApiError(409, 'INVALID_TRANSITION', `Submission is "${s.status.replace('_', ' ')}" - start the review first`)
  let total: number
  try { total = computeRubricScore(RUBRICS[s.milestoneKey], rubricLevels ?? {}) } catch (e) { throw new ApiError(422, 'RUBRIC_INCOMPLETE', (e as Error).message) }
  s.rubricLevels = rubricLevels
  s.rubricTotal = total // server-computed, client preview is ignored
  s.status = 'approved'
  if (comment) s.comments.push({ id: `c-${Date.now()}`, authorName: user!.name, authorRole: 'supervisor', text: sanitizeText(comment), at: new Date().toISOString() })
  const ms = p.milestones.find((m) => m.key === s.milestoneKey)!
  ms.status = 'verified'
  ms.score = total
  const idx = p.milestones.indexOf(ms)
  if (p.milestones[idx + 1]?.status === 'locked') p.milestones[idx + 1]!.status = 'open'
  p.updatedAt = new Date().toISOString()
  const so = await makeSignOff(d.signoffs, s, p, user!, new Date().toISOString())
  d.signoffs.push(so)
  persist()
  return so
})

route('GET', '/signoffs', ({ d, user }) => {
  if (simulator.get() === 'empty') return []
  const ids = new Set(visibleProjects(d, user!).map((p) => p.id))
  return d.signoffs.filter((s) => ids.has(s.projectId)).sort((a, b) => b.seq - a.seq)
})

route('GET', '/signoffs/verify', async ({ d, user }) => {
  requireRole(user!, 'coordinator')
  let prev = GENESIS_HASH
  for (const so of d.signoffs) {
    const expected = await sha256(`${prev}:${so.payloadHash}`)
    if (so.prevHash !== prev || so.hash !== expected) return { valid: false, brokenAt: so.seq, checked: so.seq }
    prev = so.hash
  }
  return { valid: true, checked: d.signoffs.length, head: prev }
})

route('GET', '/rubrics/:key', ({ params }) => {
  const r = RUBRICS[params.key as MilestoneKey]
  if (!r) throw new ApiError(404, 'NOT_FOUND', 'Rubric not found')
  return r
})

route('GET', '/obe/attainment', ({ d, user }) => {
  requireRole(user!, 'coordinator', 'supervisor')
  return attainment(d, visibleProjects(d, user!))
})

/* ------------------------------------------------------------------ */

function latestSubmission(d: Db, projectId: string, key: MilestoneKey) {
  return d.submissions.filter((s) => s.projectId === projectId && s.milestoneKey === key).sort((a, b) => b.version - a.version)[0]
}

function startReview(p: Project, s: Submission) {
  if (!canTransition(s.status, 'under_review')) throw new ApiError(409, 'INVALID_TRANSITION', `Submission is already "${s.status.replace('_', ' ')}"`)
  s.status = 'under_review'
  p.milestones.find((m) => m.key === s.milestoneKey)!.status = 'under_review'
}

/** Demo realism: individual viva / peer-assessment components pull some CLOs down. */
const CLO_BIAS: Record<string, number> = { CLO1: 0, CLO2: -6, CLO3: -4, CLO4: -16, CLO5: -9, CLO6: -12 }

function attainment(d: Db, projects: Project[]) {
  const rows: { studentId: string; clo: string; score: number }[] = []
  const rand = rng(77)
  for (const p of projects) {
    const signed = d.submissions.filter((s) => s.projectId === p.id && s.status === 'approved' && s.rubricLevels)
    const perClo: Record<string, number[]> = {}
    for (const s of signed) {
      const b = rubricCloBreakdown(RUBRICS[s.milestoneKey], s.rubricLevels!)
      for (const [clo, v] of Object.entries(b)) (perClo[clo] ??= []).push(v)
    }
    for (const m of p.members) {
      for (const [clo, vals] of Object.entries(perClo)) {
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length
        // individual contribution varies around the group score (peer + viva component)
        rows.push({ studentId: m.rollNo, clo, score: Math.max(0, Math.min(100, mean + (CLO_BIAS[clo] ?? 0) + (rand() - 0.5) * 44)) })
      }
    }
  }
  return buildAttainmentReport(rows, CLOS, PLOS)
}

function summary(d: Db, user: User): DashboardSummary {
  const projects = visibleProjects(d, user).map(toProjectView)
  const ids = new Set(projects.map((p) => p.id))
  const subs = d.submissions.filter((s) => ids.has(s.projectId))
  const now = Date.now()
  const stageCounts = { not_started: 0, in_progress: 0, submitted: 0, under_review: 0, verified: 0 } as Record<ProjectStage, number>
  projects.forEach((p) => stageCounts[p.stage]++)
  const allMs = projects.flatMap((p) => p.milestones.filter((m) => m.status !== 'locked'))
  const overdue = projects.filter((p) => ['open', 'revision_requested'].includes(p.current.status) && new Date(p.current.dueDate).getTime() < now).length
  const verifiedMilestones = allMs.filter((m) => m.status === 'verified').length
  const dueSoFar = projects.flatMap((p) => p.milestones.filter((m) => new Date(m.dueDate).getTime() < now))
  const complianceScore = dueSoFar.length ? Math.round((dueSoFar.filter((m) => m.status === 'verified').length / dueSoFar.length) * 100) : 100
  const report = user.role === 'student' ? null : attainment(d, visibleProjects(d, user))
  const so = d.signoffs.filter((s) => ids.has(s.projectId))

  const activity: DashboardSummary['recentActivity'] = [
    ...subs.map((s) => ({ id: `a-${s.id}`, text: `${s.groupName} submitted ${MILESTONE_TITLE[s.milestoneKey]} v${s.version}`, at: s.submittedAt, tone: 'info' as const })),
    ...subs.flatMap((s) => s.comments.map((c) => ({ id: `a-${c.id}`, text: `${c.authorName} requested changes on ${MILESTONE_TITLE[s.milestoneKey]} - ${s.groupName}`, at: c.at, tone: 'warn' as const }))),
    ...so.map((s) => ({ id: `a-${s.id}`, text: `${s.supervisorName} signed off ${MILESTONE_TITLE[s.milestoneKey]} - ${s.projectTitle} (${s.score}/100)`, at: s.signedAt, tone: 'ok' as const })),
  ].filter((a) => new Date(a.at).getTime() <= now).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)

  return {
    role: user.role,
    totals: {
      projects: projects.length,
      verifiedMilestones,
      pendingReviews: subs.filter((s) => s.status === 'submitted' || s.status === 'under_review').length,
      overdue,
      revisionRequests: subs.filter((s) => s.status === 'revision_requested').length,
      signOffs: so.length,
    },
    complianceScore,
    stageCounts,
    upcoming: projects
      .filter((p) => p.stage !== 'verified')
      .map((p) => ({ projectId: p.id, projectTitle: p.title, milestoneKey: p.current.key, dueDate: p.current.dueDate, status: p.current.status }))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6),
    recentActivity: activity,
    cloSnapshot: report ? report.clos.map((c) => ({ clo: c.clo, attainment: c.attainment })) : [],
    milestoneProgress: MILESTONES.map((m, i) => ({
      key: m.key,
      verified: projects.filter((p) => p.milestones[i]!.status === 'verified').length,
      pending: projects.filter((p) => ['submitted', 'under_review'].includes(p.milestones[i]!.status)).length,
      total: projects.length,
    })),
  }
}

/* ------------------------------------------------------------------ */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const mockTransport: Transport = async (req): Promise<ApiResponse> => {
  const mode = simulator.get()
  await sleep(mode === 'slow' ? 2500 : 220 + Math.random() * 280)
  if (req.signal?.aborted) throw req.signal.reason ?? new DOMException('Aborted', 'AbortError')
  if (mode === 'offline') throw new TypeError('Failed to fetch')
  if (mode === 'error' && req.method === 'GET' && !req.path.startsWith('/auth')) {
    throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'The verification service is temporarily unavailable.', undefined, req.headers['X-Request-Id'])
  }
  const d = await getDb()
  for (const r of routes) {
    if (r.method !== req.method) continue
    const m = r.pattern.exec(req.path)
    if (!m) continue
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1]!)]))
    const user = r.isPublic ? null : authenticate(req)
    const data = structuredClone(await r.handler({ req, params, d, user }))
    return { status: req.method === 'POST' ? 201 : 200, data, headers: { 'x-request-id': req.headers['X-Request-Id'] ?? '' } }
  }
  throw new ApiError(404, 'ROUTE_NOT_FOUND', `No route for ${req.method} ${req.path}`)
}
export const getDbForTests = () => getDb()
