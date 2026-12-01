import * as React from 'react'
import { ArrowDown, ArrowRight, Check, Cloud, Database, Globe, KeyRound, Lock, Minus, Monitor, Server, ShieldCheck } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/input'
import { API_ENDPOINTS, DATA_MODEL, FREEMIUM_STACK, PERMISSIONS, SECURITY_BOUNDARIES, SIGNOFF_FLOW } from '@/lib/architecture'
import { API_MODE } from '@/services/api'
import { ROLE_LABEL, type Role } from '@/types'
import { cn } from '@/lib/utils'

const METHOD_TONE = { GET: 'info', POST: 'ok', PATCH: 'warn' } as const

export default function ArchitecturePage() {
  const [roleFilter, setRoleFilter] = React.useState<'all' | Role | 'public'>('all')
  const endpoints = API_ENDPOINTS.filter((e) => roleFilter === 'all' || (roleFilter === 'public' ? e.roles === 'public' : e.roles !== 'public' && e.roles.includes(roleFilter)))

  return (
    <div data-testid="architecture-page">
      <PageHeader eyebrow="IntraTech 3.0 · Problem #5" title="Architecture, security & stack flow"
        description="How the OBE & FYP Verification Hub is built, where each security boundary sits, and which free-tier cloud services run it."
        actions={<>
          <Badge tone={API_MODE === 'mock' ? 'warn' : 'ok'}>API mode: {API_MODE === 'mock' ? 'Day 1 mock (in-browser)' : 'Live /api'}</Badge>
          <Badge tone="navy">Build: {import.meta.env.MODE}</Badge>
        </>} />

      {/* 1. Stack flow diagram */}
      <section aria-labelledby="flow-h" className="card p-5 sm:p-6">
        <h2 id="flow-h" className="text-base font-semibold">System &amp; request flow</h2>
        <p className="text-sm text-muted">Dashed outlines mark trust boundaries. Everything left of the API boundary is treated as untrusted.</p>
        <div className="mt-5 grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
          <Tier icon={Monitor} title="Browser (untrusted)" tone="navy" items={['React 19 SPA · Tailwind · shadcn/ui', 'Route guards (RequireAuth / RequireRole)', 'zod validation middleware', 'API interceptors: auth, request-id, idempotency, retry, 401→logout']} />
          <Arrow />
          <Tier icon={Globe} title="Vercel Edge CDN" tone="navy" items={['HTTPS + HSTS', 'CSP / X-Frame-Options / nosniff', 'Immutable hashed assets (1y cache)', 'SPA rewrites, /api passthrough']} />
          <Arrow />
          <Tier icon={Server} title="Vercel Functions /api (trusted)" tone="ok" boundary items={['JWT verification → role from DB', 'Ownership + state-machine checks', 'Rubric & CLO/PLO engine (shared module)', 'SHA-256 hash-chain signer', 'Holds server-only secrets']} />
          <Arrow />
          <Tier icon={Database} title="Supabase (data)" tone="ok" boundary items={['Postgres + Row-Level Security', 'Append-only signoffs (trigger)', 'Auth (JWT issuer)', 'Private Storage bucket + signed URLs']} />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-navy-50 p-3 text-xs text-navy-900">
          <KeyRound className="size-4" /><b>.env boundary:</b>
          <code className="rounded bg-white px-1.5 py-0.5">VITE_API_MODE</code><code className="rounded bg-white px-1.5 py-0.5">VITE_SUPABASE_URL</code><code className="rounded bg-white px-1.5 py-0.5">VITE_SUPABASE_ANON_KEY</code>
          <span className="text-muted">→ browser (public)</span>
          <span className="mx-1 text-line">|</span>
          <code className="rounded bg-white px-1.5 py-0.5">SUPABASE_SERVICE_ROLE_KEY</code><code className="rounded bg-white px-1.5 py-0.5">SIGNOFF_HMAC_SECRET</code>
          <span className="text-muted">→ Vercel Functions only, never committed</span>
        </div>
      </section>

      {/* 2. Endpoints */}
      <section aria-labelledby="api-h" className="mt-6">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 id="api-h" className="text-base font-semibold">API endpoints ({API_ENDPOINTS.length})</h2><p className="text-sm text-muted">Day 1: served by the in-browser mock with the same guards. Day 2: Vercel Functions at the same paths.</p></div>
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)} className="sm:w-52" aria-label="Filter endpoints by role">
            <option value="all">All roles</option><option value="public">Public</option>
            <option value="coordinator">FYP Coordinator</option><option value="supervisor">Supervisor</option><option value="student">Student Group</option>
          </Select>
        </div>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm" data-testid="endpoint-table">
            <thead className="bg-canvas text-left text-xs uppercase tracking-wider text-muted"><tr><th className="p-3">Method</th><th className="p-3">Path</th><th className="p-3">Roles</th><th className="p-3">Purpose</th><th className="p-3">Guards &amp; rules</th></tr></thead>
            <tbody className="divide-y divide-line">
              {endpoints.map((e) => (
                <tr key={e.method + e.path} className="align-top">
                  <td className="p-3"><Badge tone={METHOD_TONE[e.method]}>{e.method}</Badge></td>
                  <td className="p-3 font-mono text-xs text-ink whitespace-nowrap">{e.path}</td>
                  <td className="p-3">{e.roles === 'public' ? <Badge>public</Badge> : <div className="flex flex-wrap gap-1">{e.roles.map((r) => <Badge key={r} tone="navy">{ROLE_LABEL[r].replace('FYP ', '')}</Badge>)}</div>}</td>
                  <td className="p-3 text-ink">{e.purpose}</td>
                  <td className="p-3 text-muted">{e.rules}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Security boundaries */}
      <section aria-labelledby="sec-h" className="mt-6">
        <h2 id="sec-h" className="mb-3 text-base font-semibold">Security boundaries</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SECURITY_BOUNDARIES.map((b) => (
            <Card key={b.title}>
              <CardHeader><div><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-ok" />{b.title}</CardTitle><CardDescription>{b.layer}</CardDescription></div></CardHeader>
              <CardContent><ul className="space-y-2 text-sm">{b.points.map((p) => <li key={p} className="flex gap-2"><Lock className="mt-0.5 size-3.5 shrink-0 text-navy-500" /><span>{p}</span></li>)}</ul></CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {/* 4. Sign-off sequence */}
        <Card>
          <CardHeader><div><CardTitle>Example flow: supervisor digital sign-off</CardTitle><CardDescription>Validation runs twice; the server's result is authoritative</CardDescription></div></CardHeader>
          <CardContent>
            <ol className="space-y-2.5">
              {SIGNOFF_FLOW.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[11px] font-bold text-white">{i + 1}</span>
                  <div className="text-sm"><Badge tone={s.actor === 'Browser' || s.actor === 'Interceptor' ? 'navy' : s.actor === 'Supabase' ? 'ok' : 'info'} className="mr-1.5">{s.actor}</Badge>{s.step}</div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {/* 5. Role matrix */}
        <Card>
          <CardHeader><div><CardTitle>Role permission matrix</CardTitle><CardDescription>Enforced by route guards (UX) and API + RLS (security)</CardDescription></div></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-sm" data-testid="role-matrix">
              <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="pb-2">Action</th><th className="pb-2 text-center">Coord.</th><th className="pb-2 text-center">Superv.</th><th className="pb-2 text-center">Student</th></tr></thead>
              <tbody className="divide-y divide-line">
                {PERMISSIONS.map((p) => (
                  <tr key={p.action}><td className="py-2 pr-2">{p.action}</td>{([p.coordinator, p.supervisor, p.student] as const).map((v, i) => <td key={i} className="py-2 text-center">{v ? <Check className="mx-auto size-4 text-ok" aria-label="allowed" /> : <Minus className="mx-auto size-4 text-line" aria-label="denied" />}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {/* 6. Freemium stack */}
        <Card>
          <CardHeader><div><CardTitle className="flex items-center gap-2"><Cloud className="size-4 text-navy-600" />Freemium cloud stack</CardTitle><CardDescription>Every component runs on a free tier</CardDescription></div></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm" data-testid="stack-table">
              <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="pb-2">Layer</th><th className="pb-2">Service</th><th className="pb-2">Tier</th><th className="pb-2">Why</th></tr></thead>
              <tbody className="divide-y divide-line">{FREEMIUM_STACK.map((s) => <tr key={s.layer} className="align-top"><td className="py-2 pr-2 font-medium">{s.layer}</td><td className="py-2 pr-2">{s.service}</td><td className="py-2 pr-2"><Badge tone="ok">{s.tier}</Badge></td><td className="py-2 text-muted">{s.why}</td></tr>)}</tbody>
            </table>
          </CardContent>
        </Card>
        {/* 7. Data model */}
        <Card>
          <CardHeader><div><CardTitle className="flex items-center gap-2"><Database className="size-4 text-navy-600" />Data model &amp; RLS (Day 2)</CardTitle><CardDescription>Supabase Postgres, RLS on every table</CardDescription></div></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="pb-2">Table</th><th className="pb-2">Key columns</th><th className="pb-2">Access rule</th></tr></thead>
              <tbody className="divide-y divide-line">{DATA_MODEL.map((t) => <tr key={t.table} className="align-top"><td className="py-2 pr-2 font-mono text-xs font-semibold">{t.table}</td><td className="py-2 pr-2 text-muted">{t.columns}</td><td className="py-2">{t.rls}</td></tr>)}</tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Tier({ icon: Icon, title, items, tone, boundary }: { icon: typeof Monitor; title: string; items: string[]; tone: 'navy' | 'ok'; boundary?: boolean }) {
  return (
    <div className={cn('rounded-xl p-4', boundary ? 'border-2 border-dashed border-ok/50 bg-ok-soft/30' : 'border-2 border-dashed border-navy-200 bg-navy-50/50')}>
      <div className="flex items-center gap-2">
        <span className={cn('rounded-lg p-1.5', tone === 'ok' ? 'bg-ok text-white' : 'bg-navy-900 text-white')}><Icon className="size-4" /></span>
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      <ul className="mt-3 space-y-1.5 text-xs text-ink">{items.map((i) => <li key={i} className="flex gap-1.5"><span className="mt-1.5 size-1 shrink-0 rounded-full bg-navy-400" />{i}</li>)}</ul>
    </div>
  )
}

function Arrow() {
  return (
    <div className="flex items-center justify-center text-navy-300" aria-hidden>
      <ArrowDown className="size-5 lg:hidden" /><ArrowRight className="hidden size-5 lg:block" />
    </div>
  )
}
