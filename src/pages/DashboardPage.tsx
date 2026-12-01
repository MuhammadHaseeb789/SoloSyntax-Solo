import * as React from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertOctagon, ArrowRight, CalendarClock, CheckCircle2, ClipboardCheck, FileClock, FolderKanban, RotateCcw, ShieldCheck, Upload } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import { endpoints } from '@/services/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { StatCard } from '@/components/common/StatCard'
import { AsyncView, EmptyState, LoadingGrid } from '@/components/common/states'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress, Skeleton } from '@/components/ui/misc'
import { MilestoneStepper } from '@/components/common/MilestoneStepper'
import { MilestoneStatusBadge, STAGE_TONE } from '@/components/common/status'
import { MILESTONE_TITLE, RULES, STAGES } from '@/lib/domain/constants'
import { cn, daysUntil, formatDate, formatDateTime } from '@/lib/utils'
import type { DashboardSummary, ProjectView } from '@/types'

const AttainmentBars = React.lazy(() => import('@/components/charts/Charts').then((m) => ({ default: m.AttainmentBars })))

export default function DashboardPage() {
  const { user } = useAuth()
  if (user?.role === 'student') return <StudentDashboard />
  return <StaffDashboard />
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function StaffDashboard() {
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['dashboard'], queryFn: endpoints.dashboard })
  const isCoord = user?.role === 'coordinator'
  return (
    <>
      <PageHeader
        eyebrow={isCoord ? 'Accreditation overview' : 'Supervision overview'}
        title={`${greeting()}, ${user?.name.split(' ').slice(0, 2).join(' ')}`}
        description={isCoord ? 'Live FYP progress, pending verifications and CLO attainment for the current cohort.' : 'Groups you supervise, deliverables waiting for your review and recent sign-offs.'}
        actions={isCoord
          ? <><Button asChild variant="outline"><Link to="/obe">OBE report</Link></Button><Button asChild><Link to="/projects"><FolderKanban /> FYP board</Link></Button></>
          : <Button asChild><Link to="/reviews"><ClipboardCheck /> Review queue</Link></Button>}
      />
      <AsyncView query={q} loading={<DashSkeleton />} isEmpty={(d) => d.totals.projects === 0}
        empty={<EmptyState title="No projects yet" description={isCoord ? 'Projects appear here once groups are registered for this cohort.' : 'No groups are assigned to you yet.'} />}>
        {(d) => <StaffBento d={d} isCoord={isCoord} />}
      </AsyncView>
    </>
  )
}

function DashSkeleton() {
  return (
    <div className="space-y-4">
      <LoadingGrid />
      <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-72 lg:col-span-2" /><Skeleton className="h-72" /></div>
    </div>
  )
}

function StaffBento({ d, isCoord }: { d: DashboardSummary; isCoord: boolean }) {
  const stageTotal = Object.values(d.stageCounts).reduce((a, b) => a + b, 0)
  const complianceTone = d.complianceScore >= 80 ? 'ok' : d.complianceScore >= 60 ? 'warn' : 'bad'
  return (
    <div className="grid auto-rows-min grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" data-testid="bento">
      <StatCard className="col-span-2" label="Milestone compliance" value={`${d.complianceScore}%`} icon={ShieldCheck} tone={complianceTone}
        hint="Share of milestones past their due date that are verified and signed off">
        <Progress className="mt-4" value={d.complianceScore} tone={complianceTone} label="Compliance" />
      </StatCard>
      <StatCard label="Pending verifications" value={d.totals.pendingReviews} icon={FileClock} tone="warn" hint="Submitted or under review" />
      <StatCard label="Overdue groups" value={d.totals.overdue} icon={AlertOctagon} tone={d.totals.overdue ? 'bad' : 'ok'} hint="Current milestone past due" />
      <StatCard label={isCoord ? 'Active projects' : 'My groups'} value={d.totals.projects} icon={FolderKanban} hint={`${d.totals.verifiedMilestones} milestones verified`} />
      <StatCard label="Digital sign-offs" value={d.totals.signOffs} icon={CheckCircle2} tone="ok" hint="Hash-chained ledger entries" />
      <StatCard className="col-span-2" label="Revision requests open" value={d.totals.revisionRequests} icon={RotateCcw} tone="warn" hint={`Max ${RULES.maxRevisionsPerMilestone} revisions per milestone`} />

      <Card className="col-span-2">
        <CardHeader>
          <div><CardTitle>CLO attainment snapshot</CardTitle><CardDescription>% of students scoring ≥ {RULES.cloThreshold}% · target {RULES.cloTarget}%</CardDescription></div>
          <Button asChild variant="ghost" size="sm"><Link to="/obe">Details <ArrowRight /></Link></Button>
        </CardHeader>
        <CardContent>
          {d.cloSnapshot.length ? (
            <React.Suspense fallback={<Skeleton className="h-60" />}>
              <AttainmentBars data={d.cloSnapshot} target={RULES.cloTarget} height={260} />
            </React.Suspense>
          ) : <EmptyState title="No signed-off assessments yet" className="py-8" />}
        </CardContent>
      </Card>

      <Card className="col-span-2">
        <CardHeader><div><CardTitle>Project pipeline</CardTitle><CardDescription>Stage of each group's current milestone</CardDescription></div></CardHeader>
        <CardContent>
          <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-canvas" role="img" aria-label="Project stage distribution">
            {STAGES.map((s) => d.stageCounts[s.key] > 0 && (
              <div key={s.key} className={cn('h-full first:rounded-l-full last:rounded-r-full', STAGE_TONE[s.key])} style={{ width: `${(d.stageCounts[s.key] / stageTotal) * 100}%` }} title={`${s.title}: ${d.stageCounts[s.key]}`} />
            ))}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            {STAGES.map((s) => (
              <li key={s.key} className="flex items-center gap-2 text-sm">
                <span className={cn('size-2.5 rounded-sm', STAGE_TONE[s.key])} /><span className="text-muted">{s.title}</span>
                <span className="ml-auto font-semibold tabular">{d.stageCounts[s.key]}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Milestones verified across groups</p>
            {d.milestoneProgress.map((m) => (
              <div key={m.key} className="grid grid-cols-[110px_1fr_48px] items-center gap-3 text-sm">
                <span className="truncate text-muted">{MILESTONE_TITLE[m.key].split(' (')[0]}</span>
                <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-canvas">
                  <div className="h-full rounded-l-full bg-ok" style={{ width: `${(m.verified / m.total) * 100}%` }} />
                  <div className="h-full bg-amber-400" style={{ width: `${(m.pending / m.total) * 100}%` }} />
                </div>
                <span className="text-right text-xs font-semibold tabular">{m.verified}/{m.total}</span>
              </div>
            ))}
            <p className="flex gap-4 text-[11px] text-muted"><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-ok" />Verified</span><span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-amber-400" />Pending review</span></p>
          </div>
        </CardContent>
      </Card>

      <Card className="col-span-2 md:col-span-1 xl:col-span-2">
        <CardHeader><div><CardTitle>Upcoming deadlines</CardTitle><CardDescription>Current milestone per group</CardDescription></div></CardHeader>
        <CardContent className="space-y-3">
          {d.upcoming.length === 0 && <p className="text-sm text-muted">All caught up.</p>}
          {d.upcoming.map((u) => {
            const days = daysUntil(u.dueDate)
            return (
              <Link key={u.projectId} to={`/projects/${u.projectId}`} className="block rounded-lg p-2 -m-2 hover:bg-canvas">
                <p className="truncate text-sm font-medium text-ink">{u.projectTitle}</p>
                <p className="flex items-center gap-1.5 text-xs text-muted">
                  <CalendarClock className="size-3.5" /> {MILESTONE_TITLE[u.milestoneKey]} ·
                  {['submitted', 'under_review'].includes(u.status)
                    ? <span className="font-semibold text-info">awaiting review</span>
                    : <span className={cn('font-semibold', days < 0 ? 'text-bad' : days <= 7 ? 'text-warn' : 'text-muted')}>{days < 0 ? `${-days}d overdue` : `in ${days}d`}</span>}
                </p>
              </Link>
            )
          })}
        </CardContent>
      </Card>

      <Card className="col-span-2 md:col-span-1 xl:col-span-2">
        <CardHeader><div><CardTitle>Recent activity</CardTitle><CardDescription>Submissions, feedback, sign-offs</CardDescription></div></CardHeader>
        <CardContent>
          <ol className="relative space-y-4 border-l border-line pl-4">
            {d.recentActivity.map((a) => (
              <li key={a.id} className="relative">
                <span className={cn('absolute -left-[21px] top-1.5 size-2.5 rounded-full ring-4 ring-surface', { ok: 'bg-ok', warn: 'bg-amber-500', bad: 'bg-bad', info: 'bg-navy-500' }[a.tone])} />
                <p className="text-[13px] leading-snug text-ink">{a.text}</p>
                <p className="text-[11px] text-muted">{formatDateTime(a.at)}</p>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  )
}

function StudentDashboard() {
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['project', user?.projectId], queryFn: () => endpoints.project(user!.projectId!), enabled: !!user?.projectId })
  const subs = useQuery({ queryKey: ['submissions', { projectId: user?.projectId }], queryFn: () => endpoints.submissions({ projectId: user!.projectId! }), enabled: !!user?.projectId })
  return (
    <>
      <PageHeader eyebrow="Student group workspace" title={`${greeting()}, ${user?.name.split(' - ')[1] ?? user?.name}`} description="Track your FYP milestones, deadlines and supervisor feedback." />
      {!user?.projectId ? <EmptyState title="No project registered" description="Ask your FYP coordinator to register your group's project." /> : (
        <AsyncView query={q} loading={<DashSkeleton />}>
          {(p) => <StudentBento p={p} latestFeedback={subs.data?.flatMap((s) => s.comments.map((c) => ({ ...c, milestone: s.milestoneKey, version: s.version }))).sort((a, b) => b.at.localeCompare(a.at))[0]} />}
        </AsyncView>
      )}
    </>
  )
}

function StudentBento({ p, latestFeedback }: { p: ProjectView; latestFeedback?: { authorName: string; text: string; at: string; milestone: string; version: number } }) {
  const days = daysUntil(p.current.dueDate)
  const canSubmit = ['open', 'revision_requested'].includes(p.current.status)
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" data-testid="bento">
      <Card className="md:col-span-2 xl:col-span-4">
        <CardHeader>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-navy-600">{p.code} · {p.domain}</p>
            <CardTitle className="mt-0.5 text-lg">{p.title}</CardTitle>
            <CardDescription>Supervisor: {p.supervisorName} · {p.members.map((m) => m.name).join(', ')}</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0"><Link to={`/projects/${p.id}`}>Open timeline</Link></Button>
        </CardHeader>
        <CardContent className="pt-6"><MilestoneStepper milestones={p.milestones} /></CardContent>
      </Card>
      <StatCard label="Overall progress" value={`${p.progress}%`} hint="Weighted by milestone">
        <Progress className="mt-4" value={p.progress} tone="ok" label="Progress" />
      </StatCard>
      <StatCard label="Current milestone" value={<span className="text-xl">{MILESTONE_TITLE[p.current.key]}</span>} hint={<MilestoneStatusBadge status={p.current.status} />} />
      <StatCard label="Due" value={days < 0 ? `${-days}d late` : `${days} days`} tone={days < 0 ? 'bad' : days <= 7 ? 'warn' : 'navy'} icon={CalendarClock} hint={formatDate(p.current.dueDate)} />
      <Card className="flex flex-col justify-between p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Next action</p>
          <p className="mt-2 text-sm text-ink">{canSubmit ? (p.current.status === 'revision_requested' ? 'Address the supervisor feedback and resubmit.' : 'Upload your deliverable for supervisor review.') : p.stage === 'verified' ? 'All milestones verified. Well done!' : 'Waiting for your supervisor to review.'}</p>
        </div>
        {canSubmit && <Button asChild className="mt-4"><Link to="/submit"><Upload /> Submit {MILESTONE_TITLE[p.current.key]}</Link></Button>}
      </Card>
      <Card className="md:col-span-2 xl:col-span-4">
        <CardHeader><div><CardTitle>Latest supervisor feedback</CardTitle></div></CardHeader>
        <CardContent>
          {latestFeedback ? (
            <blockquote className="rounded-lg border-l-4 border-amber-500 bg-warn-soft/60 p-4">
              <p className="text-sm text-ink">{latestFeedback.text}</p>
              <footer className="mt-2 text-xs text-muted">{latestFeedback.authorName} · {MILESTONE_TITLE[latestFeedback.milestone as keyof typeof MILESTONE_TITLE]} v{latestFeedback.version} · {formatDateTime(latestFeedback.at)}</footer>
            </blockquote>
          ) : <p className="text-sm text-muted">No feedback yet.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
