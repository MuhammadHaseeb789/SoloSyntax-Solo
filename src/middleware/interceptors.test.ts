import { describe, expect, it, vi } from 'vitest'
import { ApiError, createApiClient, type ApiRequest } from './apiClient'
import { installInterceptors } from './interceptors'
import { sessionStore } from './session'

function setup(handler: (req: ApiRequest, n: number) => unknown) {
  const seen: ApiRequest[] = []
  let n = 0
  const api = createApiClient({
    transport: async (req) => {
      seen.push(req)
      const out = handler(req, n++)
      if (out instanceof Error) throw out
      return { status: 200, data: out, headers: {} }
    },
  })
  const hooks = { onUnauthorized: vi.fn(), onForbidden: vi.fn() }
  installInterceptors(api, hooks, { baseDelayMs: 1 })
  return { api, seen, hooks }
}

const login = () => sessionStore.set({ token: 'mock.abc.9999999999999', expiresAt: Date.now() + 60_000, user: { id: 'u', name: 'U', email: 'u@lgu.edu.pk', role: 'student', department: 'CS' } })

describe('API interceptors', () => {
  it('attaches bearer token, request id and idempotency key on writes', async () => {
    login()
    const { api, seen } = setup(() => ({ ok: true }))
    await api.post('/submissions/1/review', { a: 1 })
    expect(seen[0]!.headers.Authorization).toBe('Bearer mock.abc.9999999999999')
    expect(seen[0]!.headers['X-Request-Id']).toBeTruthy()
    expect(seen[0]!.headers['Idempotency-Key']).toBeTruthy()
    await api.get('/projects')
    expect(seen[1]!.headers['Idempotency-Key']).toBeUndefined()
  })

  it('blocks requests with no / expired session before they hit the network and triggers logout', async () => {
    sessionStore.set({ token: 't', expiresAt: Date.now() - 1, user: { id: 'u', name: 'U', email: 'u@lgu.edu.pk', role: 'student', department: 'CS' } })
    const { api, seen, hooks } = setup(() => ({}))
    await expect(api.get('/projects')).rejects.toMatchObject({ status: 401, code: 'SESSION_EXPIRED' })
    expect(seen).toHaveLength(0)
    expect(hooks.onUnauthorized).toHaveBeenCalledOnce()
  })

  it('lets public endpoints through without a session', async () => {
    const { api, seen } = setup(() => ({ token: 'x' }))
    await api.post('/auth/login', { email: 'a', password: 'b' })
    expect(seen[0]!.headers.Authorization).toBeUndefined()
  })

  it('retries GET on 503 with backoff, then succeeds', async () => {
    login()
    const { api, seen } = setup((_r, n) => (n < 2 ? new ApiError(503, 'DOWN', 'down') : ['ok']))
    await expect(api.get('/projects')).resolves.toEqual(['ok'])
    expect(seen).toHaveLength(3)
    expect(new Set(seen.map((r) => r.headers['X-Request-Id'])).size).toBe(1)
  })

  it('never retries writes', async () => {
    login()
    const { api, seen } = setup(() => new ApiError(503, 'DOWN', 'down'))
    await expect(api.post('/x', {})).rejects.toBeInstanceOf(ApiError)
    expect(seen).toHaveLength(1)
  })

  it('401 from the server clears the session; 403 raises the forbidden hook', async () => {
    login()
    const a = setup(() => new ApiError(401, 'TOKEN_EXPIRED', 'expired'))
    await expect(a.api.get('/projects')).rejects.toMatchObject({ status: 401 })
    expect(sessionStore.get()).toBeNull()
    expect(a.hooks.onUnauthorized).toHaveBeenCalled()
    login()
    const b = setup(() => new ApiError(403, 'FORBIDDEN', 'nope'))
    await expect(b.api.get('/obe/attainment')).rejects.toMatchObject({ status: 403 })
    expect(b.hooks.onForbidden).toHaveBeenCalledWith('nope')
  })

  it('normalises network failures', async () => {
    login()
    const { api } = setup(() => new TypeError('Failed to fetch'))
    await expect(api.post('/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK' })
  })
})
