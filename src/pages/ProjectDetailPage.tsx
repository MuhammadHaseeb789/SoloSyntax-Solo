import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, FileText, MessageSquareText, ShieldCheck, Upload, Users } from 'lucide-react'
import { endpoints } from '@/services/endpoints'
import { useAuth } from '@/lib/auth'
import { PageHeader } from '@/components/common/PageHeader'
import { AsyncView, EmptyState, LoadingList } from '@/components/common/states'
import { MilestoneStepper } from '@/components/common/MilestoneStepper'
import { SubmissionStatusBadge } from '@/components/common/status'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress, Skeleton, Avatar } from '@/components/ui/misc'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Can } from '@/middleware/guards'
import { MILESTONES, MILESTONE_TITLE } from '@/lib/domain/constants'
import { formatDateTime, shortHash } from '@/lib/utils'
import type { Submission } from '@/types'

export default function ProjectDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['project', id], queryFn: () => endpoints.project(id) })
  const subs = useQuery({ queryKey: ['submissions', { projectId: id }], queryFn: () => endpoints.submissions({ projectId: id }) })
  const ledger = useQuery({ queryKey: ['signoffs'], queryFn: endpoints.signoffs, enabled: user?.role !== 'student' })

  return (
    <AsyncView query={q} loading={<div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-40" /><LoadingList /></div>}>
      {(p) => {
        const canSubmit = ['open', 'revision_requested'].includes(p.current.status)
        return (
          <>
            <PageHeader eyebrow={`${p.code} · ${p.program} · ${p.batch}`} title={p.title} description={`${p.groupName} · Supervisor: ${p.supervisorName}`}
              actions={<>
                <Can roles={['student']}>{canSubmit && <Button asChild><Link to="/submit"><Upload /> Submit {MILESTONE_TITLE[p.current.key]}</Link></Button>}</Can>
                <Can roles={['supervisor']}><Button asChild variant="outline"><Link to="/reviews">Review queue</Link></Button></Can>
              </>} />
            <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
              <Card>
                <CardHeader><div><CardTitle>Milestone timeline</CardTitle><CardDescription>Each milestone unlocks only after the previous one is signed off</CardDescription></div><Badge tone={p.stage === 'verified' ? 'ok' : 'navy'}>{p.progress}% complete</Badge></CardHeader>
                <CardContent className="pt-6"><MilestoneStepper milestones={p.milestones} /></CardContent>
              </Card>
              <Card>
                <CardHeader><div><CardTitle className="flex items-center gap-2"><Users className="size-4 text-muted" /> Group members</CardTitle></div></CardHeader>
                <CardContent className="space-y-3">
                  {p.members.map((m) => (
                    <div key={m.rollNo} className="flex items-center gap-3"><Avatar name={m.name} /><div><p className="text-sm font-medium">{m.name}</p><p className="font-mono text-[11px] text-muted">{m.rollNo}</p></div></div>
                  ))}
                  <Progress value={p.progress} tone="ok" className="mt-2" label="Project progress" />
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="submissions" className="mt-6">
              <TabsList>
                <TabsTrigger value="submissions">Submissions &amp; feedback</TabsTrigger>
                {user?.role !== 'student' && <TabsTrigger value="signoffs">Sign-off records</TabsTrigger>}
              </TabsList>
              <TabsContent value="submissions" className="mt-4">
                <AsyncView query={subs} loading={<LoadingList rows={3} />} empty={<EmptyState icon={FileText} title="No submissions yet" description="Deliverables uploaded by the group appear here with version history." />}>
                  {(list) => <SubmissionHistory list={list} />}
                </AsyncView>
              </TabsContent>
              <TabsContent value="signoffs" className="mt-4">
                {(() => {
                  const rows = (ledger.data ?? []).filter((s) => s.projectId === p.id)
                  if (ledger.isPending) return <LoadingList rows={2} />
                  if (!rows.length) return <EmptyState icon={ShieldCheck} title="No sign-offs yet" />
                  return (
                    <div className="card divide-y divide-line">
                      {rows.map((s) => (
                        <div key={s.id} className="flex flex-wrap items-center gap-3 p-4">
                          <ShieldCheck className="size-5 text-ok" />
                          <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{MILESTONE_TITLE[s.milestoneKey]} · {s.score}/100</p><p className="text-xs text-muted">{s.supervisorName} · {formatDateTime(s.signedAt)}</p></div>
                          <code className="rounded bg-canvas px-2 py-1 font-mono text-[11px] text-muted" title={s.hash}>#{s.seq} {shortHash(s.hash)}</code>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </TabsContent>
            </Tabs>
          </>
        )
      }}
    </AsyncView>
  )
}

function SubmissionHistory({ list }: { list: Submission[] }) {
  const { user } = useAuth()
  return (
    <div className="space-y-4">
      {MILESTONES.map((m) => {
        const rows = list.filter((s) => s.milestoneKey === m.key).sort((a, b) => b.version - a.version)
        if (!rows.length) return null
        return (
          <Card key={m.key}>
            <CardHeader><div><CardTitle>{m.title}</CardTitle><CardDescription>{rows.length} version{rows.length > 1 ? 's' : ''}</CardDescription></div></CardHeader>
            <CardContent className="space-y-3">
              {rows.map((s) => (
                <div key={s.id} className="rounded-lg border border-line p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="size-4 text-navy-600" />
                    <span className="text-sm font-semibold">{s.fileName}</span>
                    <Badge>v{s.version}</Badge>
                    {s.late && <Badge tone="bad">Late</Badge>}
                    <span className="ml-auto"><SubmissionStatusBadge status={s.status} /></span>
                  </div>
                  <p className="mt-1.5 text-sm text-muted">{s.notes}</p>
                  <p className="mt-1 text-xs text-muted">Submitted by {s.submittedBy} · {formatDateTime(s.submittedAt)}{s.rubricTotal !== undefined && <> · <b className="text-ok">Score {s.rubricTotal}/100</b></>}</p>
                  {s.comments.map((c) => (
                    <div key={c.id} className="mt-3 flex gap-2 rounded-md bg-warn-soft/50 p-3">
                      <MessageSquareText className="mt-0.5 size-4 shrink-0 text-warn" />
                      <div><p className="text-sm text-ink">{c.text}</p><p className="mt-1 text-[11px] text-muted">{c.authorName} · {formatDateTime(c.at)}</p></div>
                    </div>
                  ))}
                  {user?.role === 'supervisor' && ['submitted', 'under_review'].includes(s.status) && (
                    <Button asChild size="sm" className="mt-3"><Link to={`/reviews/${s.id}`}><ExternalLink /> Open in review workspace</Link></Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
