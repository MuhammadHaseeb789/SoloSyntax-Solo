import { CheckCircle2, CircleDashed, Clock3, Eye, Lock, RotateCcw, XCircle, FileUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { MilestoneStatus, ProjectStage, SubmissionStatus } from '@/types'

const MS: Record<MilestoneStatus, { label: string; tone: 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'navy'; Icon: typeof Lock }> = {
  locked: { label: 'Locked', tone: 'neutral', Icon: Lock },
  open: { label: 'Open', tone: 'navy', Icon: CircleDashed },
  submitted: { label: 'Submitted', tone: 'info', Icon: FileUp },
  under_review: { label: 'Under review', tone: 'warn', Icon: Eye },
  revision_requested: { label: 'Revision requested', tone: 'warn', Icon: RotateCcw },
  verified: { label: 'Verified', tone: 'ok', Icon: CheckCircle2 },
  rejected: { label: 'Rejected', tone: 'bad', Icon: XCircle },
}

const SUB: Record<SubmissionStatus, { label: string; tone: 'ok' | 'warn' | 'bad' | 'info'; Icon: typeof Lock }> = {
  submitted: { label: 'Pending', tone: 'warn', Icon: Clock3 },
  under_review: { label: 'Under review', tone: 'warn', Icon: Eye },
  revision_requested: { label: 'Revision requested', tone: 'warn', Icon: RotateCcw },
  approved: { label: 'Verified', tone: 'ok', Icon: CheckCircle2 },
  rejected: { label: 'Rejected', tone: 'bad', Icon: XCircle },
}

export const STAGE_TONE: Record<ProjectStage, string> = {
  not_started: 'bg-slate-400',
  in_progress: 'bg-navy-500',
  submitted: 'bg-sky-600',
  under_review: 'bg-amber-500',
  verified: 'bg-ok',
}

export function MilestoneStatusBadge({ status }: { status: MilestoneStatus }) {
  const s = MS[status]
  return <Badge tone={s.tone}><s.Icon aria-hidden />{s.label}</Badge>
}

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
  const s = SUB[status]
  return <Badge tone={s.tone}><s.Icon aria-hidden />{s.label}</Badge>
}
