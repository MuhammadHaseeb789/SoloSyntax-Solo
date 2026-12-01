import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CalendarClock, Eye, GripVertical, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { endpoints } from '@/services/endpoints'
import { useAuth } from '@/lib/auth'
import { PageHeader } from '@/components/common/PageHeader'
import { AsyncView, EmptyState } from '@/components/common/states'
import { MilestoneStepper } from '@/components/common/MilestoneStepper'
import { STAGE_TONE } from '@/components/common/status'
import { Input, Select } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/misc'
import { Badge } from '@/components/ui/badge'
import { MILESTONE_TITLE, STAGES } from '@/lib/domain/constants'
import { ApiError } from '@/middleware/apiClient'
import { cn, daysUntil, formatDate } from '@/lib/utils'
import type { ProjectStage, ProjectView } from '@/types'

export default function ProjectsBoardPage() {
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['projects'], queryFn: endpoints.projects })
  const [search, setSearch] = React.useState('')
  const [sup, setSup] = React.useState('all')

  const supervisors = React.useMemo(() => [...new Map((q.data ?? []).map((p) => [p.supervisorId, p.supervisorName])).entries()], [q.data])

  return (
    <>
      <PageHeader eyebrow="FYP lifecycle" title={user?.role === 'coordinator' ? 'FYP project board' : 'My groups'}
        description="Stages are derived from each group's current milestone. Drag a Submitted card to Under Review to claim it. Verification only happens through a digital sign-off." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative sm:max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search project, group or code" className="pl-9" aria-label="Search projects" />
        </div>
        {user?.role === 'coordinator' && (
          <Select value={sup} onChange={(e) => setSup(e.target.value)} className="sm:w-56" aria-label="Filter by supervisor">
            <option value="all">All supervisors</option>
            {supervisors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </Select>
        )}
      </div>
      <AsyncView query={q}
        loading={<div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">{STAGES.map((s) => <Skeleton key={s.key} className="h-80" />)}</div>}
        empty={<EmptyState icon={Users} title="No projects to show" description="Projects assigned to you will appear on this board." />}>
        {(projects) => <Board projects={projects.filter((p) => (sup === 'all' || p.supervisorId === sup) && `${p.title} ${p.groupName} ${p.code}`.toLowerCase().includes(search.toLowerCase()))} />}
      </AsyncView>
    </>
  )
}

function Board({ projects }: { projects: ProjectView[] }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [dragId, setDragId] = React.useState<string | null>(null)
  const [overCol, setOverCol] = React.useState<ProjectStage | null>(null)

  const move = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: ProjectStage }) => endpoints.moveStage(id, stage),
    onSuccess: (p) => {
      toast.success('Review started', { description: `${p.groupName} moved to Under Review` })
      qc.invalidateQueries({ queryKey: ['projects'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['submissions'] })
    },
    onError: (e) => { if (!(e instanceof ApiError && e.status === 403)) toast.error('Move not allowed', { description: (e as Error).message }) },
  })

  const onDrop = (stage: ProjectStage) => {
    const p = projects.find((x) => x.id === dragId)
    setDragId(null); setOverCol(null)
    if (!p || p.stage === stage) return
    if (stage === 'verified' && p.stage === 'under_review' && user?.role === 'supervisor') {
      toast.info('Verification requires a digital sign-off', { description: 'Opening the review workspace…' })
      navigate(`/reviews`)
      return
    }
    move.mutate({ id: p.id, stage })
  }

  if (!projects.length) return <EmptyState title="No matches" description="Try a different search or filter." />

  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-5 xl:overflow-visible" data-testid="kanban">
      {STAGES.map((col) => {
        const items = projects.filter((p) => p.stage === col.key)
        return (
          <section key={col.key} aria-label={col.title} data-testid={`col-${col.key}`}
            onDragOver={(e) => { e.preventDefault(); setOverCol(col.key) }}
            onDragLeave={() => setOverCol((c) => (c === col.key ? null : c))}
            onDrop={() => onDrop(col.key)}
            className={cn('flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col rounded-xl bg-navy-50/60 p-2.5 ring-1 ring-line transition-colors sm:w-72 xl:w-auto xl:max-w-none', overCol === col.key && 'bg-navy-100/70 ring-navy-300')}>
            <header className="mb-2 flex items-center gap-2 px-1.5 py-1">
              <span className={cn('size-2.5 rounded-sm', STAGE_TONE[col.key])} />
              <h2 className="text-sm font-semibold text-ink">{col.title}</h2>
              <span className="ml-auto rounded-full bg-surface px-2 text-xs font-semibold text-muted tabular">{items.length}</span>
            </header>
            <div className="flex min-h-24 flex-col gap-2.5">
              {items.map((p) => <ProjectCard key={p.id} p={p} dragging={dragId === p.id} onDragStart={() => setDragId(p.id)} onDragEnd={() => { setDragId(null); setOverCol(null) }}
                onStartReview={user?.role === 'supervisor' && p.stage === 'submitted' ? () => move.mutate({ id: p.id, stage: 'under_review' }) : undefined} />)}
              {items.length === 0 && <p className="rounded-lg border border-dashed border-line py-6 text-center text-xs text-muted">No projects</p>}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function ProjectCard({ p, dragging, onDragStart, onDragEnd, onStartReview }: { p: ProjectView; dragging: boolean; onDragStart: () => void; onDragEnd: () => void; onStartReview?: () => void }) {
  const days = daysUntil(p.current.dueDate)
  const overdue = days < 0 && ['open', 'revision_requested'].includes(p.current.status)
  return (
    <article draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; onDragStart() }} onDragEnd={onDragEnd}
      data-testid={`card-${p.id}`}
      className={cn('group card cursor-grab p-3.5 transition-shadow hover:shadow-md active:cursor-grabbing', dragging && 'opacity-50')}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold text-navy-600">{p.code}</p>
          <Link to={`/projects/${p.id}`} className="mt-0.5 block text-sm font-semibold leading-snug text-ink hover:text-navy-700">{p.title}</Link>
        </div>
        <GripVertical className="size-4 shrink-0 text-line group-hover:text-muted" aria-hidden />
      </div>
      <p className="mt-1 truncate text-xs text-muted">{p.groupName} · {p.supervisorName}</p>
      <div className="mt-3"><MilestoneStepper milestones={p.milestones} compact /></div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Badge tone="navy">{MILESTONE_TITLE[p.current.key]}</Badge>
        {p.stage !== 'verified' && (
          <span className={cn('inline-flex items-center gap-1 text-[11px] font-medium', overdue ? 'text-bad' : days <= 7 ? 'text-warn' : 'text-muted')}>
            <CalendarClock className="size-3" />{overdue ? `${-days}d overdue` : formatDate(p.current.dueDate, { day: '2-digit', month: 'short' })}
          </span>
        )}
        <span className="ml-auto text-[11px] font-semibold text-muted tabular">{p.progress}%</span>
      </div>
      {/* touch-friendly alternative to drag & drop */}
      {onStartReview && <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={onStartReview} data-testid={`start-${p.id}`}><Eye /> Start review</Button>}
    </article>
  )
}
