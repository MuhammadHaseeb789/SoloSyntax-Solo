export type Role = 'coordinator' | 'supervisor' | 'student'

export const ROLE_LABEL: Record<Role, string> = {
  coordinator: 'FYP Coordinator',
  supervisor: 'Supervisor',
  student: 'Student Group',
}

export interface User {
  id: string
  name: string
  email: string
  role: Role
  department: string
  /** Only for student-group accounts */
  projectId?: string
}

export interface Session {
  token: string
  user: User
  /** epoch ms */
  expiresAt: number
}

export type MilestoneKey = 'proposal' | 'design' | 'implementation' | 'testing' | 'final'

export type MilestoneStatus =
  | 'locked'
  | 'open'
  | 'submitted'
  | 'under_review'
  | 'revision_requested'
  | 'verified'
  | 'rejected'

export type ProjectStage = 'not_started' | 'in_progress' | 'submitted' | 'under_review' | 'verified'

export interface Member { name: string; rollNo: string }

export interface Milestone {
  key: MilestoneKey
  status: MilestoneStatus
  dueDate: string
  /** weighted rubric total (0-100) once signed off */
  score?: number
  revisions: number
}

export interface Project {
  id: string
  code: string
  title: string
  groupName: string
  domain: string
  program: string
  batch: string
  members: Member[]
  supervisorId: string
  supervisorName: string
  milestones: Milestone[]
  updatedAt: string
}

export interface ProjectView extends Project {
  stage: ProjectStage
  progress: number
  current: Milestone
}

export type SubmissionStatus = 'submitted' | 'under_review' | 'revision_requested' | 'approved' | 'rejected'

export interface ReviewComment {
  id: string
  authorName: string
  authorRole: Role
  text: string
  at: string
}

export interface Submission {
  id: string
  projectId: string
  projectTitle: string
  groupName: string
  milestoneKey: MilestoneKey
  version: number
  fileName: string
  fileSize: number
  mimeType: string
  notes: string
  submittedAt: string
  submittedBy: string
  late: boolean
  status: SubmissionStatus
  comments: ReviewComment[]
  rubricLevels?: Record<string, number>
  rubricTotal?: number
  /** blob: URL for files uploaded during this browser session (mock mode only) */
  previewUrl?: string
}

export interface SignOff {
  seq: number
  id: string
  submissionId: string
  projectId: string
  projectTitle: string
  milestoneKey: MilestoneKey
  supervisorId: string
  supervisorName: string
  score: number
  signedAt: string
  payloadHash: string
  prevHash: string
  hash: string
}

export interface RubricCriterion {
  id: string
  title: string
  weight: number
  clo: string
  levels: [string, string, string, string]
}

export interface Rubric { milestoneKey: MilestoneKey; criteria: RubricCriterion[] }

export interface CloDef { id: string; title: string; plos: { plo: string; strength: 1 | 2 | 3 }[] }
export interface PloDef { id: string; short: string; title: string }

export interface CloAttainment { clo: string; title: string; attainment: number; avgScore: number; studentsAssessed: number; studentsAbove: number; attained: boolean }
export interface PloAttainment { plo: string; short: string; attainment: number; attained: boolean; contributing: string[] }

export interface AttainmentReport {
  threshold: number
  target: number
  clos: CloAttainment[]
  plos: PloAttainment[]
  mapping: CloDef[]
  plosDef: PloDef[]
  generatedAt: string
}

export interface DashboardSummary {
  role: Role
  totals: { projects: number; verifiedMilestones: number; pendingReviews: number; overdue: number; revisionRequests: number; signOffs: number }
  complianceScore: number
  stageCounts: Record<ProjectStage, number>
  upcoming: { projectId: string; projectTitle: string; milestoneKey: MilestoneKey; dueDate: string; status: MilestoneStatus }[]
  recentActivity: { id: string; text: string; at: string; tone: 'ok' | 'warn' | 'bad' | 'info' }[]
  cloSnapshot: { clo: string; attainment: number }[]
  milestoneProgress: { key: MilestoneKey; verified: number; pending: number; total: number }[]
}
