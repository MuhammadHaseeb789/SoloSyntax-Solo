import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@/lib/auth'
import { sessionStore } from './session'
import { RedirectIfAuthed, RequireAuth, RequireRole } from './guards'
import type { Role } from '@/types'

function asRole(role: Role) {
  sessionStore.set({ token: 'mock.x.1', expiresAt: Date.now() + 60_000, user: { id: 'u', name: 'U', email: 'u@lgu.edu.pk', role, department: 'CS' } })
}

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<RedirectIfAuthed><p>login page</p></RedirectIfAuthed>} />
            <Route path="/dashboard" element={<p>dashboard</p>} />
            <Route path="/403" element={<p>forbidden</p>} />
            <Route element={<RequireAuth />}>
              <Route path="/private" element={<p>private</p>} />
              <Route element={<RequireRole roles={['coordinator']} />}>
                <Route path="/obe" element={<p>obe report</p>} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('route guards', () => {
  it('redirects anonymous users to /login', () => {
    renderAt('/private')
    expect(screen.getByText('login page')).toBeInTheDocument()
  })
  it('lets authenticated users through', () => {
    asRole('student')
    renderAt('/private')
    expect(screen.getByText('private')).toBeInTheDocument()
  })
  it('sends the wrong role to /403', () => {
    asRole('student')
    renderAt('/obe')
    expect(screen.getByText('forbidden')).toBeInTheDocument()
  })
  it('allows the right role', () => {
    asRole('coordinator')
    renderAt('/obe')
    expect(screen.getByText('obe report')).toBeInTheDocument()
  })
  it('blocks open redirects after login (?next=//evil.com)', () => {
    asRole('coordinator')
    renderAt('/login?next=//evil.com')
    expect(screen.getByText('dashboard')).toBeInTheDocument()
  })
})
