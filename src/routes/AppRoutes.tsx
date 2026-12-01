import * as React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RedirectIfAuthed, RequireAuth, RequireRole } from '@/middleware/guards'
import { AppShell, MaybeShell } from '@/components/layout/AppShell'
import { LoadingGrid } from '@/components/common/states'

// Every page is its own chunk -> small first load, fast on Vercel's CDN
const Login = React.lazy(() => import('@/pages/LoginPage'))
const Dashboard = React.lazy(() => import('@/pages/DashboardPage'))
const Board = React.lazy(() => import('@/pages/ProjectsBoardPage'))
const ProjectDetail = React.lazy(() => import('@/pages/ProjectDetailPage'))
const MyProject = React.lazy(() => import('@/pages/MyProjectPage'))
const Submit = React.lazy(() => import('@/pages/SubmitMilestonePage'))
const Reviews = React.lazy(() => import('@/pages/ReviewQueuePage'))
const ReviewWorkspace = React.lazy(() => import('@/pages/ReviewWorkspacePage'))
const Obe = React.lazy(() => import('@/pages/ObeAttainmentPage'))
const Ledger = React.lazy(() => import('@/pages/LedgerPage'))
const Architecture = React.lazy(() => import('@/pages/ArchitecturePage'))
const Forbidden = React.lazy(() => import('@/pages/ForbiddenPage'))
const NotFound = React.lazy(() => import('@/pages/NotFoundPage'))

export function AppRoutes() {
  return (
    <React.Suspense fallback={<div className="p-6"><LoadingGrid /></div>}>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<RedirectIfAuthed><Login /></RedirectIfAuthed>} />

        {/* Public: judges can open /architecture without an account */}
        <Route element={<MaybeShell />}>
          <Route path="/architecture" element={<Architecture />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route element={<RequireRole roles={['coordinator', 'supervisor']} />}>
              <Route path="/projects" element={<Board />} />
              <Route path="/obe" element={<Obe />} />
              <Route path="/ledger" element={<Ledger />} />
            </Route>
            <Route element={<RequireRole roles={['supervisor']} />}>
              <Route path="/reviews" element={<Reviews />} />
              <Route path="/reviews/:id" element={<ReviewWorkspace />} />
            </Route>
            <Route element={<RequireRole roles={['student']} />}>
              <Route path="/my-project" element={<MyProject />} />
              <Route path="/submit" element={<Submit />} />
            </Route>
            <Route path="/403" element={<Forbidden />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </React.Suspense>
  )
}
