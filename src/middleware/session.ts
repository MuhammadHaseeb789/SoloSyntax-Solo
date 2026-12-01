import type { Session } from '@/types'

/**
 * Session storage boundary. sessionStorage (not localStorage) so a token dies with the tab.
 * Day 2: Supabase Auth issues the JWT; the server re-validates it on every request.
 */
const KEY = 'obehub.session'

export const sessionStore = {
  get(): Session | null {
    try {
      const raw = sessionStorage.getItem(KEY)
      if (!raw) return null
      const s = JSON.parse(raw) as Session
      if (!s?.token || !s?.user || typeof s.expiresAt !== 'number') return null
      if (Date.now() >= s.expiresAt) {
        sessionStorage.removeItem(KEY)
        return null
      }
      return s
    } catch {
      return null
    }
  },
  set(s: Session) {
    try { sessionStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage unavailable - session stays in memory */ }
  },
  clear() {
    try { sessionStorage.removeItem(KEY) } catch { /* ignore */ }
  },
}

export function isExpired(s: Session | null, now = Date.now()) {
  return !s || now >= s.expiresAt
}
