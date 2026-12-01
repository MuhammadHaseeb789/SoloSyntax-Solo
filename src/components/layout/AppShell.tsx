import * as React from 'react'
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom'
import { ChevronsLeft, ChevronsRight, FlaskConical, LogOut, Menu, X, GraduationCap } from 'lucide-react'
import { NAV } from '@/routes/nav'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { Avatar, Tooltip } from '@/components/ui/misc'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger } from '@/components/ui/dropdown'
import { ROLE_LABEL } from '@/types'
import { API_MODE } from '@/services/api'
import { simulator, type SimMode } from '@/middleware/simulator'
import { useQueryClient } from '@tanstack/react-query'

const COLLAPSE_KEY = 'obehub.sidebar.collapsed'

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5 px-1">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
        <GraduationCap className="size-5 text-emerald-300" />
      </span>
      {!collapsed && (
        <span className="leading-tight">
          <span className="block text-sm font-bold text-white">OBE &amp; FYP Hub</span>
          <span className="block text-[11px] text-navy-200">HEC · PEC Verification</span>
        </span>
      )}
    </Link>
  )
}

function SideNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { user } = useAuth()
  const items = NAV.filter((n) => user && n.roles.includes(user.role))
  return (
    <nav aria-label="Main" className="mt-6 flex flex-col gap-1">
      {items.map((n) => {
        const link = (
          <NavLink
            key={n.to}
            to={n.to}
            onClick={onNavigate}
            className={({ isActive }) => cn(
              'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              isActive ? 'bg-white text-navy-900 shadow-sm' : 'text-navy-100 hover:bg-white/10 hover:text-white',
              collapsed && 'justify-center px-0',
            )}
          >
            <n.icon className="size-[18px] shrink-0" aria-hidden />
            {!collapsed && <span>{n.label}</span>}
            {collapsed && <span className="sr-only">{n.label}</span>}
          </NavLink>
        )
        return collapsed ? <Tooltip key={n.to} content={n.label}>{link}</Tooltip> : link
      })}
    </nav>
  )
}

function SimulatorMenu() {
  const [mode, setMode] = React.useState<SimMode>(simulator.get())
  const qc = useQueryClient()
  React.useEffect(() => simulator.subscribe(setMode), [])
  if (API_MODE !== 'mock') return null
  const modes: { m: SimMode; label: string }[] = [
    { m: 'normal', label: 'Normal' },
    { m: 'slow', label: 'Slow network (loading)' },
    { m: 'empty', label: 'Empty data' },
    { m: 'error', label: 'Server error (503)' },
    { m: 'offline', label: 'Offline' },
  ]
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <Button variant={mode === 'normal' ? 'outline' : 'warning'} size="sm" aria-label="State simulator" data-testid="sim-trigger">
          <FlaskConical /> <span className="hidden sm:inline">{mode === 'normal' ? 'Simulate' : `Sim: ${mode}`}</span>
        </Button>
      </DropdownTrigger>
      <DropdownContent>
        <DropdownLabel>Demo state simulator</DropdownLabel>
        {modes.map((x) => (
          <DropdownItem key={x.m} data-testid={`sim-${x.m}`} onSelect={() => { simulator.set(x.m); qc.invalidateQueries() }}>
            <span className={cn('size-2 rounded-full', mode === x.m ? 'bg-ok' : 'bg-line')} /> {x.label}
          </DropdownItem>
        ))}
      </DropdownContent>
    </Dropdown>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  if (!user) return null
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-canvas cursor-pointer" aria-label="Account menu" data-testid="user-menu">
          <Avatar name={user.name} />
          <span className="hidden text-left leading-tight md:block">
            <span className="block text-sm font-semibold text-ink">{user.name}</span>
            <span className="block text-[11px] text-muted">{ROLE_LABEL[user.role]}</span>
          </span>
        </button>
      </DropdownTrigger>
      <DropdownContent>
        <DropdownLabel>{user.email}</DropdownLabel>
        <DropdownSeparator />
        <DropdownItem onSelect={() => logout()} data-testid="logout"><LogOut /> Sign out</DropdownItem>
      </DropdownContent>
    </Dropdown>
  )
}

export function AppShell() {
  const { user } = useAuth()
  const [collapsed, setCollapsed] = React.useState(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } })
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const loc = useLocation()
  React.useEffect(() => setMobileOpen(false), [loc.pathname])
  const toggle = () => setCollapsed((c) => { try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1') } catch { /* ignore */ } return !c })

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col bg-navy-900 px-3 py-5 transition-[width] duration-200 lg:flex', collapsed ? 'w-[76px]' : 'w-64')} data-testid="sidebar">
        <Brand collapsed={collapsed} />
        <SideNav collapsed={collapsed} />
        <div className="mt-auto space-y-3">
          {!collapsed && user && (
            <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
              <p className="text-[11px] uppercase tracking-wider text-navy-300">Signed in as</p>
              <p className="mt-0.5 text-sm font-semibold text-white">{ROLE_LABEL[user.role]}</p>
              <p className="text-[11px] text-navy-200">{user.department}</p>
            </div>
          )}
          <button onClick={toggle} className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium text-navy-200 hover:bg-white/10 cursor-pointer" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} data-testid="collapse-sidebar">
            {collapsed ? <ChevronsRight className="size-4" /> : (<><ChevronsLeft className="size-4" /> Collapse</>)}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-navy-900 px-3 py-5 shadow-xl">
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setMobileOpen(false)} className="rounded-md p-2 text-navy-100 hover:bg-white/10 cursor-pointer" aria-label="Close menu"><X className="size-5" /></button>
            </div>
            <SideNav onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-md p-2 text-ink hover:bg-canvas lg:hidden cursor-pointer" onClick={() => setMobileOpen(true)} aria-label="Open menu" data-testid="mobile-menu">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            {user && <Badge tone="navy" className="hidden sm:inline-flex">{ROLE_LABEL[user.role]} workspace</Badge>}
          </div>
          <SimulatorMenu />
          <UserMenu />
        </header>
        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export function PublicShell() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-navy-900 px-4 sm:px-6">
        <Brand />
        <Button asChild variant="secondary" size="sm"><Link to="/login">Sign in</Link></Button>
      </header>
      <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8"><Outlet /></main>
    </div>
  )
}

export function MaybeShell() {
  const { session } = useAuth()
  return session ? <AppShell /> : <PublicShell />
}
