import type { AttainmentReport, CloAttainment, CloDef, Milestone, MilestoneKey, MilestoneStatus, PloAttainment, PloDef, Project, ProjectStage, ProjectView, Rubric } from '@/types'
import { MILESTONES, RULES } from './constants'

/**
 * Pure business-rule functions. The browser uses them for instant previews;
 * on Day 2 the very same module runs inside the Vercel Functions, where the
 * result is authoritative (the client value is never trusted).
 */

/** Weighted rubric score out of 100. Levels are 1..4. */
export function computeRubricScore(rubric: Rubric, levels: Record<string, number>): number {
  const totalWeight = rubric.criteria.reduce((s, c) => s + c.weight, 0)
  if (totalWeight !== 100) throw new Error(`Rubric weights must sum to 100 (got ${totalWeight})`)
  let score = 0
  for (const c of rubric.criteria) {
    const lvl = levels[c.id]
    if (!Number.isInteger(lvl) || lvl! < 1 || lvl! > 4) throw new Error(`Missing or invalid level for "${c.title}"`)
    score += (lvl! / 4) * c.weight
  }
  return Math.round(score * 10) / 10
}

/** Per-CLO percentage (0-100) earned in one rubric. */
export function rubricCloBreakdown(rubric: Rubric, levels: Record<string, number>): Record<string, number> {
  const acc: Record<string, { got: number; max: number }> = {}
  for (const c of rubric.criteria) {
    const a = (acc[c.clo] ??= { got: 0, max: 0 })
    a.got += ((levels[c.id] ?? 0) / 4) * c.weight
    a.max += c.weight
  }
  return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, Math.round((v.got / v.max) * 1000) / 10]))
}

/**
 * CLO attainment (cohort method used in HEC/PEC OBE files):
 * a student "attains" a CLO when their score >= threshold; the CLO is attained
 * for the cohort when >= target % of assessed students attain it.
 */
export function computeCloAttainment(
  studentScores: { studentId: string; clo: string; score: number }[],
  clos: CloDef[],
  threshold: number = RULES.cloThreshold,
  target: number = RULES.cloTarget,
): CloAttainment[] {
  return clos.map((clo) => {
    const rows = studentScores.filter((s) => s.clo === clo.id)
    const above = rows.filter((r) => r.score >= threshold).length
    const attainment = rows.length ? (above / rows.length) * 100 : 0
    const avg = rows.length ? rows.reduce((s, r) => s + r.score, 0) / rows.length : 0
    return {
      clo: clo.id,
      title: clo.title,
      attainment: round1(attainment),
      avgScore: round1(avg),
      studentsAssessed: rows.length,
      studentsAbove: above,
      attained: rows.length > 0 && attainment >= target,
    }
  })
}

/** PLO attainment = mapping-strength-weighted mean of contributing CLO attainments. */
export function computePloAttainment(cloResults: CloAttainment[], clos: CloDef[], plos: PloDef[], target: number = RULES.cloTarget): PloAttainment[] {
  return plos.map((p) => {
    let num = 0
    let den = 0
    const contributing: string[] = []
    for (const clo of clos) {
      const link = clo.plos.find((x) => x.plo === p.id)
      const res = cloResults.find((r) => r.clo === clo.id)
      if (link && res && res.studentsAssessed > 0) {
        num += res.attainment * link.strength
        den += link.strength
        contributing.push(clo.id)
      }
    }
    const attainment = den ? round1(num / den) : 0
    return { plo: p.id, short: p.short, attainment, attained: den > 0 && attainment >= target, contributing }
  })
}

export function buildAttainmentReport(studentScores: { studentId: string; clo: string; score: number }[], clos: CloDef[], plos: PloDef[]): AttainmentReport {
  const cloRes = computeCloAttainment(studentScores, clos)
  return {
    threshold: RULES.cloThreshold,
    target: RULES.cloTarget,
    clos: cloRes,
    plos: computePloAttainment(cloRes, clos, plos),
    mapping: clos,
    plosDef: plos,
    generatedAt: new Date().toISOString(),
  }
}

/** A milestone may be submitted only if every earlier milestone is verified. */
export function canSubmitMilestone(project: Project, key: MilestoneKey): { ok: true } | { ok: false; reason: string } {
  const idx = MILESTONES.findIndex((m) => m.key === key)
  if (idx < 0) return { ok: false, reason: 'Unknown milestone' }
  const ms = project.milestones[idx]!
  for (let i = 0; i < idx; i++) {
    if (project.milestones[i]!.status !== 'verified') return { ok: false, reason: `${MILESTONES[i]!.title} must be verified first` }
  }
  if (ms.status === 'verified') return { ok: false, reason: 'Milestone already verified and signed off' }
  if (ms.status === 'submitted' || ms.status === 'under_review') return { ok: false, reason: 'A submission is already awaiting review' }
  if (ms.status === 'rejected') return { ok: false, reason: 'Milestone was rejected - contact the FYP Coordinator' }
  if (ms.status === 'revision_requested' && ms.revisions >= RULES.maxRevisionsPerMilestone) {
    return { ok: false, reason: `Revision limit (${RULES.maxRevisionsPerMilestone}) reached` }
  }
  return { ok: true }
}

/** Allowed submission state transitions (server enforces the same table). */
export const SUBMISSION_TRANSITIONS: Record<string, string[]> = {
  submitted: ['under_review'],
  under_review: ['revision_requested', 'approved', 'rejected'],
  revision_requested: [],
  approved: [],
  rejected: [],
}
export function canTransition(from: string, to: string) {
  return SUBMISSION_TRANSITIONS[from]?.includes(to) ?? false
}

export function currentMilestone(p: Project): Milestone {
  return p.milestones.find((m) => m.status !== 'verified') ?? p.milestones[p.milestones.length - 1]!
}

const STATUS_TO_STAGE: Record<MilestoneStatus, ProjectStage> = {
  locked: 'not_started',
  open: 'in_progress',
  revision_requested: 'in_progress',
  rejected: 'in_progress',
  submitted: 'submitted',
  under_review: 'under_review',
  verified: 'verified',
}

/** Kanban stage is DERIVED from milestone state - never set directly. */
export function deriveStage(p: Project): ProjectStage {
  if (p.milestones.every((m) => m.status === 'verified')) return 'verified'
  const cur = currentMilestone(p)
  if (cur.key === 'proposal' && cur.status === 'open' && cur.revisions === 0) return 'not_started'
  return STATUS_TO_STAGE[cur.status]
}

export function projectProgress(p: Project): number {
  let pctDone = 0
  p.milestones.forEach((m, i) => {
    if (m.status === 'verified') pctDone += MILESTONES[i]!.weight
  })
  return pctDone
}

export function toProjectView(p: Project): ProjectView {
  return { ...p, stage: deriveStage(p), progress: projectProgress(p), current: currentMilestone(p) }
}

export function isLate(dueDate: string, at: Date = new Date()) {
  return at.getTime() > new Date(dueDate).getTime()
}

function round1(n: number) {
  return Math.round(n * 10) / 10
}
