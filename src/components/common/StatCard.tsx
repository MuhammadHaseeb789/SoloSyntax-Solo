import * as React from 'react'
import { cn } from '@/lib/utils'

export function StatCard({ label, value, hint, icon: Icon, tone = 'navy', className, children }: {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  tone?: 'navy' | 'ok' | 'warn' | 'bad'
  className?: string
  children?: React.ReactNode
}) {
  const toneCls = { navy: 'bg-navy-50 text-navy-700', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', bad: 'bg-bad-soft text-bad' }[tone]
  return (
    <div className={cn('card flex min-w-0 flex-col p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted sm:text-xs">{label}</p>
        {Icon && <span className={cn('hidden rounded-lg p-2 sm:inline-flex', toneCls)}><Icon className="size-4" /></span>}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-ink tabular sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  )
}
