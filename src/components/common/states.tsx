import * as React from 'react'
import { AlertTriangle, Inbox, RefreshCw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/misc'
import { ApiError } from '@/middleware/apiClient'
import { cn } from '@/lib/utils'

export function EmptyState({ title, description, action, icon: Icon = Inbox, className }: { title: string; description?: string; action?: React.ReactNode; icon?: React.ComponentType<{ className?: string }>; className?: string }) {
  return (
    <div data-state="empty" className={cn('flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 py-12 text-center', className)}>
      <div className="mb-3 rounded-full bg-navy-50 p-3"><Icon className="size-6 text-navy-600" /></div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const e = error instanceof ApiError ? error : null
  const offline = e?.isNetwork
  const Icon = offline ? WifiOff : AlertTriangle
  return (
    <div role="alert" data-state="error" className={cn('flex flex-col items-center justify-center rounded-xl border border-bad/25 bg-bad-soft/60 px-6 py-10 text-center', className)}>
      <Icon className="mb-3 size-7 text-bad" />
      <h3 className="text-sm font-semibold text-ink">{offline ? 'You appear to be offline' : 'Something went wrong'}</h3>
      <p className="mt-1 max-w-md text-sm text-muted">{(error as Error)?.message ?? 'Unexpected error'}</p>
      {e?.requestId && <p className="mt-1 font-mono text-[11px] text-muted">Request ID: {e.requestId}</p>}
      {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}><RefreshCw /> Try again</Button>}
    </div>
  )
}

export function LoadingGrid({ cards = 4, className }: { cards?: number; className?: string }) {
  return (
    <div data-state="loading" aria-busy="true" aria-label="Loading" className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-4', className)}>
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="card p-5 space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-2 w-full" />
        </div>
      ))}
    </div>
  )
}

export function LoadingList({ rows = 5 }: { rows?: number }) {
  return (
    <div data-state="loading" aria-busy="true" aria-label="Loading" className="card divide-y divide-line">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-3 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  )
}

interface QueryLike<T> { data: T | undefined; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }

/** One place that maps a query to loading / error / empty / success UI. */
export function AsyncView<T>({ query, loading, empty, isEmpty, children }: {
  query: QueryLike<T>
  loading: React.ReactNode
  empty?: React.ReactNode
  isEmpty?: (d: T) => boolean
  children: (data: T) => React.ReactNode
}) {
  if (query.isPending) return <>{loading}</>
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />
  const d = query.data as T
  const emptyCheck = isEmpty ?? ((x: T) => Array.isArray(x) && x.length === 0)
  if (empty && emptyCheck(d)) return <>{empty}</>
  return <>{children(d)}</>
}
