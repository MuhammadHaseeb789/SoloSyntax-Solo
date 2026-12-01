import type { CloDef, MilestoneKey, PloDef, ProjectStage, Rubric } from '@/types'

/** Ordered FYP lifecycle - each milestone unlocks only after the previous is verified. */
export const MILESTONES: { key: MilestoneKey; title: string; short: string; weight: number }[] = [
  { key: 'proposal', title: 'Proposal', short: 'Proposal', weight: 10 },
  { key: 'design', title: 'Design (SRS / SDS)', short: 'Design', weight: 20 },
  { key: 'implementation', title: 'Implementation', short: 'Implement.', weight: 30 },
  { key: 'testing', title: 'Testing & Validation', short: 'Testing', weight: 15 },
  { key: 'final', title: 'Final Evaluation', short: 'Final', weight: 25 },
]

export const MILESTONE_TITLE = Object.fromEntries(MILESTONES.map((m) => [m.key, m.title])) as Record<MilestoneKey, string>

export const STAGES: { key: ProjectStage; title: string }[] = [
  { key: 'not_started', title: 'Not Started' },
  { key: 'in_progress', title: 'In Progress' },
  { key: 'submitted', title: 'Submitted' },
  { key: 'under_review', title: 'Under Review' },
  { key: 'verified', title: 'Verified' },
]

/** Business rules (single source of truth - reused by /api on Day 2) */
export const RULES = {
  maxRevisionsPerMilestone: 3,
  maxFileBytes: 10 * 1024 * 1024,
  allowedMime: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/x-zip-compressed'],
  allowedExt: ['.pdf', '.docx', '.zip'],
  /** Student-level pass mark on a CLO (% of max marks) */
  cloThreshold: 50,
  /** Cohort target: % of students who must cross the threshold for the CLO to be "attained" */
  cloTarget: 70,
  minReviewCommentLength: 20,
  sessionHours: 8,
} as const

/** PEC (Washington Accord) graduate attributes - 12 PLOs */
export const PLOS: PloDef[] = [
  { id: 'PLO1', short: 'Eng. Knowledge', title: 'Engineering Knowledge' },
  { id: 'PLO2', short: 'Problem Analysis', title: 'Problem Analysis' },
  { id: 'PLO3', short: 'Design / Dev.', title: 'Design / Development of Solutions' },
  { id: 'PLO4', short: 'Investigation', title: 'Investigation' },
  { id: 'PLO5', short: 'Modern Tools', title: 'Modern Tool Usage' },
  { id: 'PLO6', short: 'Eng. & Society', title: 'The Engineer and Society' },
  { id: 'PLO7', short: 'Sustainability', title: 'Environment and Sustainability' },
  { id: 'PLO8', short: 'Ethics', title: 'Ethics' },
  { id: 'PLO9', short: 'Teamwork', title: 'Individual and Team Work' },
  { id: 'PLO10', short: 'Communication', title: 'Communication' },
  { id: 'PLO11', short: 'Project Mgmt.', title: 'Project Management' },
  { id: 'PLO12', short: 'Lifelong Learning', title: 'Lifelong Learning' },
]

/** FYP course CLOs and their CLO -> PLO mapping strength (1 low, 2 medium, 3 high) */
export const CLOS: CloDef[] = [
  { id: 'CLO1', title: 'Analyse a complex problem and critically review literature', plos: [{ plo: 'PLO2', strength: 3 }, { plo: 'PLO12', strength: 1 }] },
  { id: 'CLO2', title: 'Design a solution that meets requirements and constraints', plos: [{ plo: 'PLO3', strength: 3 }, { plo: 'PLO6', strength: 1 }, { plo: 'PLO7', strength: 2 }] },
  { id: 'CLO3', title: 'Implement the solution using modern tools and practices', plos: [{ plo: 'PLO5', strength: 3 }, { plo: 'PLO1', strength: 2 }] },
  { id: 'CLO4', title: 'Test, validate and evaluate results through investigation', plos: [{ plo: 'PLO4', strength: 3 }, { plo: 'PLO2', strength: 1 }] },
  { id: 'CLO5', title: 'Work in a team and manage the project plan', plos: [{ plo: 'PLO9', strength: 2 }, { plo: 'PLO11', strength: 3 }] },
  { id: 'CLO6', title: 'Communicate effectively and act ethically', plos: [{ plo: 'PLO10', strength: 3 }, { plo: 'PLO8', strength: 2 }] },
]

const L = (a: string, b: string, c: string, d: string): [string, string, string, string] => [a, b, c, d]

export const RUBRICS: Record<MilestoneKey, Rubric> = {
  proposal: { milestoneKey: 'proposal', criteria: [
    { id: 'p1', title: 'Problem definition', weight: 30, clo: 'CLO1', levels: L('Vague', 'Partially defined', 'Clear', 'Clear, justified, measurable') },
    { id: 'p2', title: 'Literature review', weight: 25, clo: 'CLO1', levels: L('< 5 sources', 'Descriptive', 'Comparative', 'Critical, identifies gap') },
    { id: 'p3', title: 'Objectives & scope', weight: 20, clo: 'CLO2', levels: L('Missing', 'Broad', 'Specific', 'SMART & bounded') },
    { id: 'p4', title: 'Work plan & timeline', weight: 15, clo: 'CLO5', levels: L('None', 'Unrealistic', 'Feasible', 'Feasible with risk plan') },
    { id: 'p5', title: 'Writing quality', weight: 10, clo: 'CLO6', levels: L('Poor', 'Fair', 'Good', 'Excellent') },
  ] },
  design: { milestoneKey: 'design', criteria: [
    { id: 'd1', title: 'Requirements (SRS)', weight: 25, clo: 'CLO2', levels: L('Incomplete', 'Partial', 'Complete', 'Complete & traceable') },
    { id: 'd2', title: 'Architecture & design (SDS)', weight: 35, clo: 'CLO2', levels: L('Missing', 'Basic', 'Sound', 'Well-justified alternatives') },
    { id: 'd3', title: 'Constraints & sustainability', weight: 15, clo: 'CLO2', levels: L('Ignored', 'Mentioned', 'Addressed', 'Analysed with trade-offs') },
    { id: 'd4', title: 'Team contribution', weight: 10, clo: 'CLO5', levels: L('Uneven', 'Some', 'Balanced', 'Balanced & documented') },
    { id: 'd5', title: 'Documentation', weight: 15, clo: 'CLO6', levels: L('Poor', 'Fair', 'Good', 'Excellent') },
  ] },
  implementation: { milestoneKey: 'implementation', criteria: [
    { id: 'i1', title: 'Functional completeness', weight: 40, clo: 'CLO3', levels: L('< 25%', '25-60%', '60-90%', '> 90%') },
    { id: 'i2', title: 'Tool usage & code quality', weight: 25, clo: 'CLO3', levels: L('Poor', 'Fair', 'Good', 'Industry-grade') },
    { id: 'i3', title: 'Progress against plan', weight: 20, clo: 'CLO5', levels: L('Far behind', 'Behind', 'On track', 'Ahead') },
    { id: 'i4', title: 'Demonstration', weight: 15, clo: 'CLO6', levels: L('Failed', 'Partial', 'Working', 'Polished') },
  ] },
  testing: { milestoneKey: 'testing', criteria: [
    { id: 't1', title: 'Test plan & coverage', weight: 30, clo: 'CLO4', levels: L('None', 'Ad hoc', 'Planned', 'Systematic') },
    { id: 't2', title: 'Results & validation', weight: 40, clo: 'CLO4', levels: L('None', 'Weak', 'Adequate', 'Rigorous') },
    { id: 't3', title: 'Limitations analysis', weight: 15, clo: 'CLO4', levels: L('None', 'Listed', 'Explained', 'Explained with fixes') },
    { id: 't4', title: 'Test report', weight: 15, clo: 'CLO6', levels: L('Poor', 'Fair', 'Good', 'Excellent') },
  ] },
  final: { milestoneKey: 'final', criteria: [
    { id: 'f1', title: 'Overall solution quality', weight: 25, clo: 'CLO3', levels: L('Weak', 'Fair', 'Good', 'Outstanding') },
    { id: 'f2', title: 'Evaluation of outcomes', weight: 20, clo: 'CLO4', levels: L('Weak', 'Fair', 'Good', 'Outstanding') },
    { id: 'f3', title: 'Presentation & viva', weight: 25, clo: 'CLO6', levels: L('Weak', 'Fair', 'Good', 'Outstanding') },
    { id: 'f4', title: 'Project management', weight: 15, clo: 'CLO5', levels: L('Weak', 'Fair', 'Good', 'Outstanding') },
    { id: 'f5', title: 'Ethics & societal impact', weight: 15, clo: 'CLO6', levels: L('Weak', 'Fair', 'Good', 'Outstanding') },
  ] },
}
