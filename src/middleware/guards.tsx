import * as React from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { Role } from '@/types'
import { useAuth } from '@/lib/auth'

/**
 * Route guards (frontend security boundary #1).
 * They improve UX only - the API (and on Day 2, Supabase RLS) is the real enforcement point.
 */
export function RequireAuth() {
  const { session } = useAuth()
  const loc = useLocation()
  if (!session) {
    const next = encodeURIComponent(loc.pathname + loc.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <Outlet />
}

export function RequireRole({ roles, children }: { roles: Role[]; children?: React.ReactNode }) {
  const { user } = useAuth()
  const loc = useLocation()
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to="/403" replace state={{ from: loc.pathname, need: roles }} />
  return children ? <>{children}</> : <Outlet />
}

export function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const { session } = useAuth()
  const loc = useLocation()
  if (session) {
    const next = new URLSearchParams(loc.search).get('next')
    // only allow same-app relative redirects (blocks open-redirect attacks like ?next=https://evil.com)
    const safe = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
    return <Navigate to={safe} replace />
  }
  return <>{children}</>
}

/** Component-level guard: hide actions the current role cannot perform. */
export function Can({ roles, children, fallback = null }: { roles: Role[]; children: React.ReactNode; fallback?: React.ReactNode }) {
  const { user } = useAuth()
  return <>{user && roles.includes(user.role) ? children : fallback}</>
}
