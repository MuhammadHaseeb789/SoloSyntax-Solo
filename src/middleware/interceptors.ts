import { ApiError, type ApiClient } from './apiClient'
import { sessionStore } from './session'

export interface InterceptorHooks {
  onUnauthorized: (reason: string) => void
  onForbidden?: (message: string) => void
}

const MUTATING = new Set(['POST', 'PATCH', 'PUT', 'DELETE'])
const RETRYABLE = new Set([0, 502, 503, 504])

export function uid() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/** Registers every frontend API middleware. Returns an un-register function (used by tests). */
export function installInterceptors(api: ApiClient, hooks: InterceptorHooks, opts: { maxRetries?: number; baseDelayMs?: number } = {}) {
  const { maxRetries = 2, baseDelayMs = 300 } = opts
  const off: (() => void)[] = []

  // 1. Auth: attach bearer token; block calls with an expired session before they leave the browser
  off.push(api.interceptors.request.use((req) => {
    const isPublic = req.path.startsWith('/auth/login') || req.path.startsWith('/public/')
    const session = sessionStore.get()
    if (!isPublic) {
      if (!session) throw new ApiError(401, 'SESSION_EXPIRED', 'Your session has expired. Please sign in again.')
      req.headers.Authorization = `Bearer ${session.token}`
    }
    return req
  }))

  // 2. Traceability + safe retries: request id on every call, idempotency key on writes
  off.push(api.interceptors.request.use((req) => {
    req.headers['X-Request-Id'] ??= uid()
    if (MUTATING.has(req.method)) req.headers['Idempotency-Key'] ??= uid()
    req.headers['X-Client'] = 'obe-hub-web/1.0'
    return req
  }))

  // 3. Retry GETs on network / 5xx with exponential backoff (never retry writes)
  off.push(api.interceptors.error.use(async (err, req, retry) => {
    const attempt = req.attempt ?? 0
    if (req.method === 'GET' && RETRYABLE.has(err.status) && err.code !== 'TIMEOUT' && attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt))
      return retry({ ...req, attempt: attempt + 1 })
    }
    throw err
  }))

  // 4. Auth failures -> wipe session and send the user to /login
  off.push(api.interceptors.error.use(async (err) => {
    if (err.status === 401) {
      sessionStore.clear()
      hooks.onUnauthorized(err.message)
    } else if (err.status === 403) {
      hooks.onForbidden?.(err.message)
    }
    throw err
  }))

  return () => off.forEach((f) => f())
}
