import * as React from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import type { Role, Session, User } from '@/types'
import { sessionStore } from '@/middleware/session'
import { endpoints } from '@/services/endpoints'
import { AUTH_EVENT, FORBIDDEN_EVENT } from '@/services/api'

interface AuthCtx {
  user: User | null
  session: Session | null
  login: (email: string, password: string) => Promise<User>
  logout: (reason?: string) => void
  hasRole: (...roles: Role[]) => boolean
}

const Ctx = React.createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(() => sessionStore.get())
  const navigate = useNavigate()
  const location = useLocation()
  const qc = useQueryClient()
  const locRef = React.useRef(location)
  locRef.current = location

  const logout = React.useCallback((reason?: string) => {
    sessionStore.clear()
    setSession(null)
    qc.clear()
    const next = locRef.current.pathname + locRef.current.search
    const params = new URLSearchParams()
    if (reason) params.set('reason', reason)
    if (reason && next !== '/login') params.set('next', next)
    navigate(`/login${params.size ? `?${params}` : ''}`, { replace: true })
  }, [navigate, qc])

  // Interceptor -> UI bridge: any 401 from the API logs the user out
  React.useEffect(() => {
    const onAuth = () => { if (sessionStore.get() === null) logout('expired') }
    const onForbidden = (e: Event) => toast.error('Access denied', { description: (e as CustomEvent<string>).detail })
    window.addEventListener(AUTH_EVENT, onAuth)
    window.addEventListener(FORBIDDEN_EVENT, onForbidden)
    return () => {
      window.removeEventListener(AUTH_EVENT, onAuth)
      window.removeEventListener(FORBIDDEN_EVENT, onForbidden)
    }
  }, [logout])

  // Auto-logout exactly when the token expires
  React.useEffect(() => {
    if (!session) return
    const ms = session.expiresAt - Date.now()
    const t = setTimeout(() => logout('expired'), Math.max(0, Math.min(ms, 2 ** 31 - 1)))
    return () => clearTimeout(t)
  }, [session, logout])

  const login = React.useCallback(async (email: string, password: string) => {
    const s = await endpoints.login(email, password)
    sessionStore.set(s)
    setSession(s)
    return s.user
  }, [])

  const value = React.useMemo<AuthCtx>(() => ({
    user: session?.user ?? null,
    session,
    login,
    logout,
    hasRole: (...roles) => !!session && roles.includes(session.user.role),
  }), [session, login, logout])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = React.useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>')
  return v
}
