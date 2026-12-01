import * as React from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, FileText, Inbox } from 'lucide-react'
import { endpoints } from '@/services/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { AsyncView, EmptyState, LoadingList } from '@/components/common/states'
import { SubmissionStatusBadge } from '@/components/common/status'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { MILESTONE_TITLE } from '@/lib/domain/constants'
import { formatDateTime } from '@/lib/utils'
import type { SubmissionStatus } from '@/types'

const TABS: { key: string; label: string; statuses: SubmissionStatus[] }[] = [
  { key: 'pending', label: 'Needs review', statuses: ['submitted', 'under_review'] },
  { key: 'revision', label: 'Awaiting resubmission', statuses: ['revision_requested'] },
  { key: 'done', label: 'Completed', statuses: ['approved', 'rejected'] },
]

export default function ReviewQueuePage() {
  const [tab, setTab] = React.useState('pending')
  const q = useQuery({ queryKey: ['submissions', {}], queryFn: () => endpoints.submissions() })
  const statuses = TABS.find((t) => t.key === tab)!.statuses
  return (
    <>
      <PageHeader eyebrow="Supervisor" title="Review queue" description="Deliverables from your groups. Open one to score the rubric, leave feedback and digitally sign off." />
      <Tabs value={tab} onValueChange={setTab} className="mb-4">
        <TabsList>
          {TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key}>
              {t.label}
              {q.data && <span className="ml-1.5 rounded-full bg-navy-100 px-1.5 text-[10px] tabular">{q.data.filter((s) => t.statuses.includes(s.status)).length}</span>}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <AsyncView query={q} loading={<LoadingList />} empty={<EmptyState icon={Inbox} title="Nothing in your queue" description="New submissions from your groups will appear here." />}>
        {(all) => {
          const rows = all.filter((s) => statuses.includes(s.status))
          if (!rows.length) return <EmptyState icon={Inbox} title="Nothing here" description={tab === 'pending' ? 'You are all caught up.' : 'No submissions in this state.'} />
          return (
            <ul className="card divide-y divide-line" data-testid="review-list">
              {rows.map((s) => (
                <li key={s.id}>
                  <Link to={`/reviews/${s.id}`} className="flex items-center gap-4 p-4 hover:bg-canvas">
                    <span className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-navy-50 sm:flex"><FileText className="size-5 text-navy-600" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{MILESTONE_TITLE[s.milestoneKey]} v{s.version} · {s.groupName}</p>
                      <p className="truncate text-xs text-muted">{s.projectTitle} · {s.fileName} · {formatDateTime(s.submittedAt)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                      {s.late && <Badge tone="bad">Late</Badge>}
                      <SubmissionStatusBadge status={s.status} />
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )
        }}
      </AsyncView>
    </>
  )
}
