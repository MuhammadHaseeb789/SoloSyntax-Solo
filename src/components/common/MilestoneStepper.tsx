import { Check, Lock, RotateCcw, X } from 'lucide-react'
import { MILESTONES } from '@/lib/domain/constants'
import type { Milestone } from '@/types'
import { cn, formatDate } from '@/lib/utils'
import { MilestoneStatusBadge } from './status'

/** Horizontal on desktop, vertical timeline on mobile. */
export function MilestoneStepper({ milestones, compact = false }: { milestones: Milestone[]; compact?: boolean }) {
  return (
    <ol className={cn('grid gap-0', compact ? 'grid-cols-5' : 'md:grid-cols-5')} aria-label="FYP milestone timeline">
      {milestones.map((m, i) => {
        const def = MILESTONES[i]!
        const done = m.status === 'verified'
        const active = ['open', 'submitted', 'under_review', 'revision_requested'].includes(m.status)
        const bad = m.status === 'rejected'
        const dot = done ? 'bg-ok text-white border-ok' : bad ? 'bg-bad text-white border-bad' : m.status === 'revision_requested' ? 'bg-amber-500 text-white border-amber-500' : active ? 'bg-surface text-navy-800 border-navy-700 ring-4 ring-navy-100' : 'bg-canvas text-muted border-line'
        const line = done ? 'bg-ok' : 'bg-line'
        if (compact) {
          return (
            <li key={m.key} className="flex flex-col items-center" title={`${def.title}: ${m.status.replace('_', ' ')}`}>
              <div className="flex w-full items-center">
                <span className={cn('h-0.5 flex-1', i === 0 ? 'bg-transparent' : milestones[i - 1]!.status === 'verified' ? 'bg-ok' : 'bg-line')} />
                <span className={cn('flex size-5 items-center justify-center rounded-full border-2 text-[10px] font-bold', dot)}>
                  {done ? <Check className="size-3" /> : i + 1}
                </span>
                <span className={cn('h-0.5 flex-1', i === milestones.length - 1 ? 'bg-transparent' : line)} />
              </div>
            </li>
          )
        }
        return (
          <li key={m.key} className="relative flex gap-4 pb-6 md:flex-col md:items-center md:pb-0 md:text-center">
            {/* connector */}
            {i < milestones.length - 1 && <span aria-hidden className={cn('absolute left-[17px] top-9 h-[calc(100%-2.25rem)] w-0.5 md:left-[calc(50%+22px)] md:top-[17px] md:h-0.5 md:w-[calc(100%-44px)]', line)} />}
            <span className={cn('relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold', dot)}>
              {done ? <Check className="size-4" /> : bad ? <X className="size-4" /> : m.status === 'revision_requested' ? <RotateCcw className="size-4" /> : m.status === 'locked' ? <Lock className="size-3.5" /> : i + 1}
            </span>
            <div className="min-w-0 md:mt-3 md:px-2">
              <p className="text-sm font-semibold text-ink">{def.title}</p>
              <p className="text-xs text-muted">Due {formatDate(m.dueDate)} · {def.weight}%</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 md:justify-center">
                <MilestoneStatusBadge status={m.status} />
                {m.score !== undefined && <span className="text-xs font-semibold text-ok tabular">{m.score}/100</span>}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
