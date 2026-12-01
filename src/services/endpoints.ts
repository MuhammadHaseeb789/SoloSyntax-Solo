import { api } from './api'
import type { AttainmentReport, DashboardSummary, MilestoneKey, ProjectStage, ProjectView, Rubric, Session, SignOff, Submission, User } from '@/types'

/** Typed endpoint map - identical paths are served by Vercel Functions on Day 2 (see ARCHITECTURE.md). */
export const endpoints = {
  login: (email: string, password: string) => api.post<Session>('/auth/login', { email, password }),
  me: () => api.get<User>('/auth/me'),
  dashboard: () => api.get<DashboardSummary>('/dashboard/summary'),
  projects: () => api.get<ProjectView[]>('/projects'),
  project: (id: string) => api.get<ProjectView>(`/projects/${encodeURIComponent(id)}`),
  moveStage: (id: string, stage: ProjectStage) => api.patch<ProjectView>(`/projects/${encodeURIComponent(id)}/stage`, { stage }),
  submissions: (q: { status?: string; projectId?: string } = {}) => api.get<Submission[]>('/submissions', q),
  submission: (id: string) => api.get<Submission>(`/submissions/${encodeURIComponent(id)}`),
  submitMilestone: (projectId: string, key: MilestoneKey, body: { fileName: string; fileSize: number; mimeType: string; notes: string; previewUrl?: string }) =>
    api.post<Submission>(`/projects/${encodeURIComponent(projectId)}/milestones/${key}/submissions`, body),
  startReview: (id: string) => api.post<Submission>(`/submissions/${encodeURIComponent(id)}/start-review`),
  review: (id: string, body: { decision: 'revise' | 'reject'; comment: string }) => api.post<Submission>(`/submissions/${encodeURIComponent(id)}/review`, body),
  signOff: (id: string, body: { rubricLevels: Record<string, number>; typedName: string; declaration: boolean; comment?: string }) =>
    api.post<SignOff>(`/submissions/${encodeURIComponent(id)}/signoff`, body),
  signoffs: () => api.get<SignOff[]>('/signoffs'),
  verifyLedger: () => api.get<{ valid: boolean; checked: number; head?: string; brokenAt?: number }>('/signoffs/verify'),
  rubric: (key: MilestoneKey) => api.get<Rubric>(`/rubrics/${key}`),
  attainment: () => api.get<AttainmentReport>('/obe/attainment'),
}
