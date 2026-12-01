import { createApiClient, httpTransport, type Transport } from '@/middleware/apiClient'
import { installInterceptors } from '@/middleware/interceptors'

export const API_MODE: 'mock' | 'http' = import.meta.env.VITE_API_MODE === 'http' ? 'http' : 'mock'

/** Mock transport is code-split, so it never ships in the Day 2 http bundle path. */
const lazyMock: Transport = async (req) => (await import('./mock/server')).mockTransport(req)

export const api = createApiClient({
  transport: API_MODE === 'http' ? httpTransport(import.meta.env.VITE_API_BASE_URL ?? '/api') : lazyMock,
  timeoutMs: 15_000,
})

export const AUTH_EVENT = 'obehub:unauthorized'
export const FORBIDDEN_EVENT = 'obehub:forbidden'

installInterceptors(api, {
  onUnauthorized: (reason) => window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: reason })),
  onForbidden: (message) => window.dispatchEvent(new CustomEvent(FORBIDDEN_EVENT, { detail: message })),
})
