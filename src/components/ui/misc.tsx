import * as React from 'react'
import * as P from '@radix-ui/react-progress'
import * as Tip from '@radix-ui/react-tooltip'
import { cn, initials } from '@/lib/utils'

export function Progress({ value, className, tone = 'navy', label }: { value: number; className?: string; tone?: 'navy' | 'ok' | 'warn' | 'bad'; label?: string }) {
  const color = { navy: 'bg-navy-700', ok: 'bg-ok', warn: 'bg-amber-500', bad: 'bg-bad' }[tone]
  return (
    <P.Root value={value} aria-label={label} className={cn('relative h-2 w-full overflow-hidden rounded-full bg-navy-50', className)}>
      <P.Indicator className={cn('h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </P.Root>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-100 text-[11px] font-bold text-navy-800', className)} title={name}>
      {initials(name)}
    </span>
  )
}

export const TooltipProvider = Tip.Provider
export function Tooltip({ content, children }: { content: React.ReactNode; children: React.ReactNode }) {
  return (
    <Tip.Root delayDuration={200}>
      <Tip.Trigger asChild>{children}</Tip.Trigger>
      <Tip.Portal>
        <Tip.Content sideOffset={6} className="z-50 rounded-md bg-navy-950 px-2.5 py-1.5 text-xs text-white shadow-lg max-w-64">
          {content}
        </Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  )
}
