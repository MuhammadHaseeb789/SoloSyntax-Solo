import { describe, expect, it } from 'vitest'
import { CLOS, PLOS, RUBRICS } from './constants'
import { canSubmitMilestone, canTransition, computeCloAttainment, computePloAttainment, computeRubricScore, deriveStage, rubricCloBreakdown } from './rules'
import type { MilestoneStatus, Project } from '@/types'

const allLevels = (key: keyof typeof RUBRICS, lvl: number) => Object.fromEntries(RUBRICS[key].criteria.map((c) => [c.id, lvl]))

function project(statuses: MilestoneStatus[], revisions = 0): Project {
  const keys = ['proposal', 'design', 'implementation', 'testing', 'final'] as const
  return {
    id: 'p', code: 'X', title: 'T', groupName: 'G', domain: 'D', program: 'P', batch: 'B', members: [], supervisorId: 's', supervisorName: 'S', updatedAt: '',
    milestones: keys.map((k, i) => ({ key: k, status: statuses[i] ?? 'locked', dueDate: new Date().toISOString(), revisions: i === statuses.length - 1 ? revisions : 0 })),
  }
}

describe('rubric scoring (server-side rule)', () => {
  it('every rubric weights sum to 100', () => {
    for (const r of Object.values(RUBRICS)) expect(r.criteria.reduce((s, c) => s + c.weight, 0)).toBe(100)
  })
  it('all Exemplary = 100, all Unsatisfactory = 25', () => {
    expect(computeRubricScore(RUBRICS.design, allLevels('design', 4))).toBe(100)
    expect(computeRubricScore(RUBRICS.design, allLevels('design', 1))).toBe(25)
  })
  it('weighted mix is exact', () => {
    // proposal: 30,25,20,15,10 with levels 4,3,2,1,4 => 30 + 18.75 + 10 + 3.75 + 10 = 72.5
    expect(computeRubricScore(RUBRICS.proposal, { p1: 4, p2: 3, p3: 2, p4: 1, p5: 4 })).toBe(72.5)
  })
  it('rejects missing or out-of-range levels', () => {
    expect(() => computeRubricScore(RUBRICS.proposal, { p1: 4 })).toThrow(/Missing or invalid level/)
    expect(() => computeRubricScore(RUBRICS.proposal, { ...allLevels('proposal', 3), p1: 5 })).toThrow()
  })
  it('splits a rubric into per-CLO percentages', () => {
    const b = rubricCloBreakdown(RUBRICS.proposal, { p1: 4, p2: 4, p3: 2, p4: 4, p5: 1 })
    expect(b).toEqual({ CLO1: 100, CLO2: 50, CLO5: 100, CLO6: 25 })
  })
})

describe('CLO / PLO attainment', () => {
  const scores = [
    { studentId: 'a', clo: 'CLO1', score: 80 }, { studentId: 'b', clo: 'CLO1', score: 55 }, { studentId: 'c', clo: 'CLO1', score: 40 }, { studentId: 'd', clo: 'CLO1', score: 90 },
    { studentId: 'a', clo: 'CLO2', score: 30 }, { studentId: 'b', clo: 'CLO2', score: 45 },
  ]
  it('uses threshold 50 / target 70', () => {
    const r = computeCloAttainment(scores, CLOS, 50, 70)
    const c1 = r.find((x) => x.clo === 'CLO1')!
    expect(c1.studentsAbove).toBe(3)
    expect(c1.attainment).toBe(75)
    expect(c1.attained).toBe(true)
    expect(r.find((x) => x.clo === 'CLO2')!.attained).toBe(false)
    expect(r.find((x) => x.clo === 'CLO3')!.studentsAssessed).toBe(0)
  })
  it('PLO = mapping-strength weighted mean of contributing CLOs', () => {
    const clo = computeCloAttainment(scores, CLOS, 50, 70)
    const plo = computePloAttainment(clo, CLOS, PLOS, 70)
    // PLO2 <- CLO1 (strength 3, 75%) and CLO4 (unassessed) => 75
    expect(plo.find((p) => p.plo === 'PLO2')!.attainment).toBe(75)
    // PLO3 <- CLO2 only (strength 3, 0%) => 0, not attained
    expect(plo.find((p) => p.plo === 'PLO3')!).toMatchObject({ attainment: 0, attained: false })
  })
})

describe('milestone workflow rules', () => {
  it('blocks a milestone until the previous one is verified', () => {
    const r = canSubmitMilestone(project(['open']), 'design')
    expect(r).toEqual({ ok: false, reason: 'Proposal must be verified first' })
    expect(canSubmitMilestone(project(['verified', 'open']), 'design').ok).toBe(true)
  })
  it('blocks duplicate submissions and enforces the revision limit', () => {
    expect(canSubmitMilestone(project(['submitted']), 'proposal').ok).toBe(false)
    expect(canSubmitMilestone(project(['revision_requested'], 2), 'proposal').ok).toBe(true)
    expect(canSubmitMilestone(project(['revision_requested'], 3), 'proposal').ok).toBe(false)
  })
  it('state machine only allows legal transitions', () => {
    expect(canTransition('submitted', 'under_review')).toBe(true)
    expect(canTransition('submitted', 'approved')).toBe(false)
    expect(canTransition('under_review', 'approved')).toBe(true)
    expect(canTransition('approved', 'rejected')).toBe(false)
  })
  it('derives the Kanban stage from milestone state', () => {
    expect(deriveStage(project(['open']))).toBe('not_started')
    expect(deriveStage(project(['verified', 'open']))).toBe('in_progress')
    expect(deriveStage(project(['verified', 'submitted']))).toBe('submitted')
    expect(deriveStage(project(['verified', 'under_review']))).toBe('under_review')
    expect(deriveStage(project(['verified', 'verified', 'verified', 'verified', 'verified']))).toBe('verified')
  })
})
