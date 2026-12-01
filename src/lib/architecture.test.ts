import { describe, expect, it } from 'vitest'
import endpointsSrc from '@/services/endpoints.ts?raw'
import { API_ENDPOINTS, FREEMIUM_STACK, SECURITY_BOUNDARIES } from './architecture'

describe('/architecture manifest stays in sync with the code', () => {
  it('documents every endpoint the frontend calls', () => {
    const called = [...endpointsSrc.matchAll(/api\.(get|post|patch)<[^>]*>\(\s*[`'](\/[^`']*)[`']/g)].map((m) => ({
      method: m[1]!.toUpperCase(),
      path: '/api' + m[2]!.replace(/\$\{encodeURIComponent\((\w+)\)\}/g, ':$1').replace(/\$\{(\w+)\}/g, ':$1').replace(/:projectId/g, ':id'),
    }))
    expect(called.length).toBeGreaterThan(10)
    const documented = new Set(API_ENDPOINTS.map((e) => `${e.method} ${e.path}`))
    for (const c of called) expect(documented, `${c.method} ${c.path} missing from /architecture`).toContain(`${c.method} ${c.path}`)
  })
  it('covers the required security boundaries and freemium stack', () => {
    const titles = SECURITY_BOUNDARIES.map((b) => b.title.toLowerCase()).join(' | ')
    expect(titles).toContain('.env')
    expect(titles).toContain('auth guards')
    expect(titles).toContain('database access rules')
    expect(FREEMIUM_STACK.map((s) => s.service).join(' ')).toMatch(/Vercel.*Supabase/s)
  })
})
