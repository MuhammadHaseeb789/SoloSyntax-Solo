import { FileCheck2, GitCommitVertical, KanbanSquare, LayoutDashboard, Network, Radar, ShieldCheck, Upload } from 'lucide-react'
import type { Role } from '@/types'

const ALL: Role[] = ['coordinator', 'supervisor', 'student']

/** Single source for navigation AND the role matrix shown on /architecture. */
export const NAV: { to: string; label: string; icon: typeof LayoutDashboard; roles: Role[] }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
  { to: '/projects', label: 'FYP Board', icon: KanbanSquare, roles: ['coordinator', 'supervisor'] },
  { to: '/reviews', label: 'Review Queue', icon: FileCheck2, roles: ['supervisor'] },
  { to: '/my-project', label: 'My Project', icon: GitCommitVertical, roles: ['student'] },
  { to: '/submit', label: 'Submit Milestone', icon: Upload, roles: ['student'] },
  { to: '/obe', label: 'OBE Attainment', icon: Radar, roles: ['coordinator', 'supervisor'] },
  { to: '/ledger', label: 'Sign-off Ledger', icon: ShieldCheck, roles: ['coordinator', 'supervisor'] },
  { to: '/architecture', label: 'Architecture', icon: Network, roles: ALL },
]
