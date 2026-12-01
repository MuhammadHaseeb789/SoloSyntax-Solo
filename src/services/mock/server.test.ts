import { beforeEach, describe, expect, it } from 'vitest'
import { mockTransport, resetMockDb } from './server'
import type { ApiRequest } from '@/middleware/apiClient'
import type { Session } from '@/types'

async function call<T>(method: ApiRequest['method'], path: string, body?: unknown, token?: string): Promise<T> {
  const res = await mockTransport({ method, path, body, headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return res.data as T
}
const login = async (email: string) => (await call<Session>('POST', '/auth/login', { email, password: 'Demo@1234' })).token

describe('mock API enforces the same server rules as Day 2', () => {
  beforeEach(() => resetMockDb())

  it('rejects wrong credentials and missing tokens', async () => {
    await expect(call('POST', '/auth/login', { email: 'student@lgu.edu.pk', password: 'nope' })).rejects.toMatchObject({ status: 401 })
    await expect(call('GET', '/projects')).rejects.toMatchObject({ status: 401 })
  })

  it('scopes data: student sees only own project, others are 404', async () => {
    const t = await login('student@lgu.edu.pk')
    const projects = await call<{ id: string }[]>('GET', '/projects', undefined, t)
    expect(projects.map((p) => p.id)).toEqual(['p1'])
    await expect(call('GET', '/projects/p2', undefined, t)).rejects.toMatchObject({ status: 404 })
  })

  it('role guards: student cannot sign off or read attainment', async () => {
    const t = await login('student@lgu.edu.pk')
    await expect(call('POST', '/submissions/s-p2-implementation-v1/signoff', {}, t)).rejects.toMatchObject({ status: 403 })
    await expect(call('GET', '/obe/attainment', undefined, t)).rejects.toMatchObject({ status: 403 })
  })

  it('supervisor cannot review another supervisor’s group', async () => {
    const t = await login('supervisor2@lgu.edu.pk')
    await expect(call('POST', '/submissions/s-p2-implementation-v1/start-review', {}, t)).rejects.toMatchObject({ status: 404 })
  })

  it('enforces sequential milestones', async () => {
    const t = await login('student@lgu.edu.pk')
    await expect(call('POST', '/projects/p1/milestones/testing/submissions', { fileName: 'a.pdf', fileSize: 10, notes: 'Testing report v1 attached' }, t)).rejects.toMatchObject({ status: 409 })
  })

  it('full flow: resubmit -> review -> sign-off appends to a valid hash chain', async () => {
    const st = await login('student@lgu.edu.pk')
    const sub = await call<{ id: string; version: number; status: string }>('POST', '/projects/p1/milestones/implementation/submissions', { fileName: 'impl_v2.pdf', fileSize: 2048, mimeType: 'application/pdf', notes: 'Added evaluation tables' }, st)
    expect(sub).toMatchObject({ version: 2, status: 'submitted' })

    const sv = await login('supervisor@lgu.edu.pk')
    await expect(call('POST', `/submissions/${sub.id}/signoff`, { rubricLevels: {}, typedName: 'Dr. Ahmed Raza', declaration: true }, sv)).rejects.toMatchObject({ status: 409 })
    await call('POST', `/submissions/${sub.id}/start-review`, {}, sv)
    await expect(call('POST', `/submissions/${sub.id}/signoff`, { rubricLevels: { i1: 4 }, typedName: 'Dr. Ahmed Raza', declaration: true }, sv)).rejects.toMatchObject({ status: 422 })
    await expect(call('POST', `/submissions/${sub.id}/signoff`, { rubricLevels: { i1: 4, i2: 4, i3: 4, i4: 4 }, typedName: 'Someone Else', declaration: true }, sv)).rejects.toMatchObject({ status: 422 })
    const so = await call<{ score: number; hash: string; prevHash: string; seq: number }>('POST', `/submissions/${sub.id}/signoff`, { rubricLevels: { i1: 4, i2: 3, i3: 4, i4: 2 }, typedName: 'Dr. Ahmed Raza', declaration: true }, sv)
    expect(so.score).toBe(40 + 18.8 + 20 + 7.5)
    expect(so.hash).toMatch(/^[0-9a-f]{64}$/)

    const project = await call<{ milestones: { key: string; status: string }[] }>('GET', '/projects/p1', undefined, sv)
    expect(project.milestones.find((m) => m.key === 'implementation')!.status).toBe('verified')
    expect(project.milestones.find((m) => m.key === 'testing')!.status).toBe('open')

    const co = await login('coordinator@lgu.edu.pk')
    const v = await call<{ valid: boolean; checked: number }>('GET', '/signoffs/verify', undefined, co)
    expect(v.valid).toBe(true)
    expect(v.checked).toBe(so.seq)
  })

  it('detects ledger tampering', async () => {
    const { getDbForTests } = await import('./server')
    const db = await getDbForTests()
    db.signoffs[2]!.payloadHash = 'f'.repeat(64)
    const co = await login('coordinator@lgu.edu.pk')
    const v = await call<{ valid: boolean; brokenAt: number }>('GET', '/signoffs/verify', undefined, co)
    expect(v).toMatchObject({ valid: false, brokenAt: 3 })
  })

  it('Kanban: only Submitted -> Under Review is a legal manual move', async () => {
    const sv = await login('supervisor@lgu.edu.pk')
    await expect(call('PATCH', '/projects/p3/stage', { stage: 'verified' }, sv)).rejects.toMatchObject({ status: 409 })
    const p = await call<{ stage: string }>('PATCH', '/projects/p2/stage', { stage: 'under_review' }, sv)
    expect(p.stage).toBe('under_review')
  })
})
