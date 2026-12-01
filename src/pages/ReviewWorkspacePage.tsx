import * as React from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, CheckCircle2, Download, Eye, FileText, Fingerprint, MessageSquareText, PenLine, RotateCcw, ShieldCheck, XCircle } from 'lucide-react'
import { endpoints } from '@/services/endpoints'
import { useAuth } from '@/lib/auth'
import { PageHeader } from '@/components/common/PageHeader'
import { AsyncView, ErrorState } from '@/components/common/states'
import { SubmissionStatusBadge } from '@/components/common/status'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { FieldError, Input, Label, Textarea } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/misc'
import { MILESTONE_TITLE, RUBRICS, RULES } from '@/lib/domain/constants'
import { computeRubricScore, rubricCloBreakdown } from '@/lib/domain/rules'
import { fieldErrors, reviewSchema, rubricLevelsSchema, signOffSchema } from '@/middleware/validation'
import { cn, formatDateTime, shortHash } from '@/lib/utils'
import type { SignOff, Submission } from '@/types'

const LEVEL_LABEL = ['Unsatisfactory', 'Developing', 'Proficient', 'Exemplary']

export default function ReviewWorkspacePage() {
  const { id = '' } = useParams()
  const q = useQuery({ queryKey: ['submission', id], queryFn: () => endpoints.submission(id) })
  return (
    <>
      <Button asChild variant="link" size="sm" className="mb-2"><Link to="/reviews"><ArrowLeft /> Review queue</Link></Button>
      <AsyncView query={q} loading={<div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]"><Skeleton className="h-[560px]" /><Skeleton className="h-[560px]" /></div>}>
        {(s) => <Workspace s={s} />}
      </AsyncView>
    </>
  )
}

function Workspace({ s }: { s: Submission }) {
  return (
    <>
      <PageHeader eyebrow={`${s.groupName}`} title={`${MILESTONE_TITLE[s.milestoneKey]} · v${s.version}`} description={s.projectTitle}
        actions={<><SubmissionStatusBadge status={s.status} />{s.late && <Badge tone="bad">Late submission</Badge>}</>} />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <DocumentViewer s={s} />
          <Card>
            <CardHeader><div><CardTitle className="flex items-center gap-2"><MessageSquareText className="size-4 text-muted" /> Feedback thread</CardTitle></div></CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg bg-canvas p-3"><p className="text-sm">{s.notes}</p><p className="mt-1 text-[11px] text-muted">{s.submittedBy} (student) · {formatDateTime(s.submittedAt)}</p></div>
              {s.comments.map((c) => (
                <div key={c.id} className="rounded-lg bg-warn-soft/50 p-3"><p className="text-sm">{c.text}</p><p className="mt-1 text-[11px] text-muted">{c.authorName} · {formatDateTime(c.at)}</p></div>
              ))}
            </CardContent>
          </Card>
        </div>
        <DecisionPanel s={s} />
      </div>
    </>
  )
}

function DocumentViewer({ s }: { s: Submission }) {
  const isPdf = s.fileName.toLowerCase().endsWith('.pdf')
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line bg-canvas px-4 py-2.5">
        <FileText className="size-4 text-navy-600" />
        <span className="truncate text-sm font-medium">{s.fileName}</span>
        <span className="text-xs text-muted">{(s.fileSize / 1024 / 1024).toFixed(2)} MB</span>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted"><Eye className="size-3.5" /> Preview</span>
      </div>
      {s.previewUrl && isPdf ? (
        <iframe title={`Preview of ${s.fileName}`} src={s.previewUrl} className="h-[520px] w-full bg-white" />
      ) : (
        // Day 1: rendered placeholder page. Day 2: signed Supabase Storage URL (60s expiry) in the iframe.
        <div className="bg-navy-50/50 p-4 sm:p-8">
          <div className="mx-auto aspect-[1/1.3] max-w-md rounded-sm bg-white p-8 shadow-md ring-1 ring-line">
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Lahore Garrison University · Final Year Project</p>
            <p className="mt-6 text-center text-base font-bold text-navy-900">{s.projectTitle}</p>
            <p className="mt-1 text-center text-xs text-muted">{MILESTONE_TITLE[s.milestoneKey]} · Version {s.version}</p>
            <p className="mt-1 text-center text-xs text-muted">{s.groupName}</p>
            <div className="mt-8 space-y-2">{Array.from({ length: 11 }).map((_, i) => <div key={i} className="h-1.5 rounded bg-navy-50" style={{ width: `${92 - ((i * 17) % 30)}%` }} />)}</div>
            <div className="mt-6 grid grid-cols-3 gap-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-12 rounded bg-navy-50" />)}</div>
          </div>
          <p className="mt-3 text-center text-xs text-muted"><Download className="mr-1 inline size-3" />Original file is served from private storage via a short-lived signed URL.</p>
        </div>
      )}
    </Card>
  )
}

function DecisionPanel({ s }: { s: Submission }) {
  const qc = useQueryClient()
  const { user } = useAuth()
  const rubric = RUBRICS[s.milestoneKey]
  const [levels, setLevels] = React.useState<Record<string, number>>(s.rubricLevels ?? {})
  const [mode, setMode] = React.useState<'approve' | 'revise' | 'reject'>('approve')
  const [comment, setComment] = React.useState('')
  const [errs, setErrs] = React.useState<Record<string, string>>({})
  const [signOpen, setSignOpen] = React.useState(false)
  // receipt lives here so it survives the panel switching to its 'approved' layout
  const [receipt, setReceipt] = React.useState<SignOff | null>(null)
  const ledger = useQuery({ queryKey: ['signoffs'], queryFn: endpoints.signoffs, enabled: s.status === 'approved' })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['submission', s.id] })
    qc.invalidateQueries({ queryKey: ['submissions'] })
    qc.invalidateQueries({ queryKey: ['projects'] })
    qc.invalidateQueries({ queryKey: ['project', s.projectId] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['signoffs'] })
  }

  const start = useMutation({ mutationFn: () => endpoints.startReview(s.id), onSuccess: () => { toast.success('Review started'); refresh() }, onError: (e) => toast.error((e as Error).message) })
  const review = useMutation({
    mutationFn: (body: { decision: 'revise' | 'reject'; comment: string }) => endpoints.review(s.id, body),
    onSuccess: (r) => { toast.success(r.status === 'rejected' ? 'Submission rejected' : 'Revision requested', { description: 'The group has been notified.' }); refresh() },
    onError: (e) => toast.error('Could not save decision', { description: (e as Error).message }),
  })

  const scored = rubric.criteria.filter((c) => levels[c.id]).length
  const complete = scored === rubric.criteria.length
  const preview = complete ? computeRubricScore(rubric, levels) : null
  const cloBreak = complete ? rubricCloBreakdown(rubric, levels) : null

  const submitNonApprove = () => {
    const r = reviewSchema.safeParse({ decision: mode, comment })
    if (!r.success) return setErrs(fieldErrors(r.error))
    setErrs({})
    review.mutate(r.data)
  }
  const openSign = () => {
    const r = rubricLevelsSchema(s.milestoneKey).safeParse(levels)
    if (!r.success) return setErrs({ rubric: r.error.issues[0]!.message })
    setErrs({})
    setSignOpen(true)
  }

  const dialog = <SignDialog open={signOpen} onOpenChange={setSignOpen} s={s} levels={levels} preview={preview} onDone={refresh} receipt={receipt} setReceipt={setReceipt} />
  if (s.status === 'approved') {
    const so = ledger.data?.find((x) => x.submissionId === s.id)
    return (
      <><Card className="h-fit">
        <CardHeader><div><CardTitle className="flex items-center gap-2 text-ok"><ShieldCheck className="size-5" /> Verified &amp; signed off</CardTitle><CardDescription>Final rubric score {s.rubricTotal}/100 (server-computed)</CardDescription></div></CardHeader>
        <CardContent>{ledger.isPending ? <Skeleton className="h-24" /> : so ? <SignOffReceipt so={so} /> : <p className="text-sm text-muted">Sign-off record not visible to your role.</p>}</CardContent>
      </Card>{dialog}</>
    )
  }
  if (s.status === 'rejected' || s.status === 'revision_requested') {
    return (
      <Card className="h-fit"><CardContent className="pt-5">
        <p className="text-sm font-semibold">{s.status === 'rejected' ? 'This submission was rejected.' : 'Revision requested. Waiting for the group to resubmit.'}</p>
        <p className="mt-1 text-sm text-muted">This version is closed. A resubmission creates a new version.</p>
      </CardContent></Card>
    )
  }
  if (s.status === 'submitted') {
    return (
      <Card className="h-fit"><CardHeader><div><CardTitle>Start review</CardTitle><CardDescription>Claiming the review moves the group to "Under Review" and unlocks scoring.</CardDescription></div></CardHeader>
        <CardContent><Button onClick={() => start.mutate()} loading={start.isPending} className="w-full" data-testid="start-review"><Eye /> Start review</Button></CardContent></Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div><CardTitle>Rubric scoring</CardTitle><CardDescription>{scored}/{rubric.criteria.length} criteria scored · weights sum to 100</CardDescription></div>
          <div className="text-right"><p className="text-2xl font-bold tabular text-navy-900" data-testid="rubric-total">{preview ?? '–'}</p><p className="text-[10px] uppercase tracking-wider text-muted">preview /100</p></div>
        </CardHeader>
        <CardContent className="space-y-4">
          {rubric.criteria.map((c) => (
            <fieldset key={c.id}>
              <legend className="flex w-full items-center gap-2 text-sm font-medium">
                {c.title} <Badge tone="navy" className="ml-auto">{c.clo}</Badge><span className="text-xs text-muted tabular">{c.weight}%</span>
              </legend>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={c.title}>
                {c.levels.map((desc, i) => {
                  const lvl = i + 1
                  const on = levels[c.id] === lvl
                  return (
                    <button key={lvl} type="button" role="radio" aria-checked={on} title={`${LEVEL_LABEL[i]}: ${desc}`} data-testid={`lvl-${c.id}-${lvl}`}
                      onClick={() => setLevels((l) => ({ ...l, [c.id]: lvl }))}
                      className={cn('rounded-md border px-1.5 py-1.5 text-left transition-colors cursor-pointer', on ? 'border-navy-700 bg-navy-900 text-white' : 'border-line hover:bg-canvas')}>
                      <span className="block text-xs font-bold">{lvl}</span>
                      <span className={cn('block truncate text-[10px]', on ? 'text-navy-100' : 'text-muted')}>{desc}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ))}
          {cloBreak && <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">{Object.entries(cloBreak).map(([k, v]) => <Badge key={k} tone={v >= RULES.cloThreshold ? 'ok' : 'bad'}>{k}: {v}%</Badge>)}</div>}
          <FieldError message={errs.rubric} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><div><CardTitle>Decision</CardTitle></div></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {([['approve', 'Approve', CheckCircle2, 'ok'], ['revise', 'Revise', RotateCcw, 'warn'], ['reject', 'Reject', XCircle, 'bad']] as const).map(([k, label, Icon, tone]) => (
              <button key={k} type="button" onClick={() => { setMode(k); setErrs({}) }} data-testid={`mode-${k}`}
                className={cn('flex flex-col items-center gap-1 rounded-lg border py-2.5 text-xs font-semibold cursor-pointer', mode === k ? { ok: 'border-ok bg-ok-soft text-ok', warn: 'border-amber-500 bg-warn-soft text-warn', bad: 'border-bad bg-bad-soft text-bad' }[tone] : 'border-line text-muted hover:bg-canvas')}>
                <Icon className="size-4" />{label}
              </button>
            ))}
          </div>
          {mode === 'approve' ? (
            <Button className="w-full" variant="success" onClick={openSign} disabled={user?.role !== 'supervisor'} data-testid="open-signoff"><PenLine /> Approve &amp; digitally sign off</Button>
          ) : (
            <>
              <div>
                <Label htmlFor="review-comment">Feedback for the group</Label>
                <Textarea id="review-comment" className="mt-1.5" value={comment} onChange={(e) => setComment(e.target.value)} aria-invalid={!!errs.comment} placeholder="Be specific about what must change…" data-testid="review-comment" />
                <div className="flex justify-between"><FieldError message={errs.comment} /><span className="ml-auto mt-1 text-[11px] text-muted tabular">{comment.trim().length}/{RULES.minReviewCommentLength}+</span></div>
              </div>
              <Button className="w-full" variant={mode === 'reject' ? 'destructive' : 'warning'} loading={review.isPending} onClick={submitNonApprove} data-testid="submit-review">
                {mode === 'reject' ? 'Reject submission' : 'Request revision'}
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {dialog}
    </div>
  )
}

function SignDialog({ open, onOpenChange, s, levels, preview, onDone, receipt, setReceipt }: { open: boolean; onOpenChange: (o: boolean) => void; s: Submission; levels: Record<string, number>; preview: number | null; onDone: () => void; receipt: SignOff | null; setReceipt: (r: SignOff) => void }) {
  const { user } = useAuth()
  const [typedName, setTypedName] = React.useState('')
  const [declaration, setDeclaration] = React.useState(false)
  const [comment, setComment] = React.useState('')
  const [errs, setErrs] = React.useState<Record<string, string>>({})
  const sign = useMutation({
    mutationFn: () => endpoints.signOff(s.id, { rubricLevels: levels, typedName, declaration, comment: comment || undefined }),
    onSuccess: (so) => { setReceipt(so); toast.success('Signed off', { description: `Ledger entry #${so.seq} created` }); onDone() },
    onError: (e) => setErrs({ _form: (e as Error).message }),
  })
  const submit = () => {
    const r = signOffSchema(user!.name).safeParse({ typedName, declaration, comment })
    if (!r.success) return setErrs(fieldErrors(r.error))
    setErrs({})
    sign.mutate()
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={receipt ? 'Sign-off recorded' : 'Digital sign-off'} description={receipt ? undefined : `You are verifying ${MILESTONE_TITLE[s.milestoneKey]} v${s.version} of ${s.groupName}. This cannot be undone.`}>
        {receipt ? (
          <div className="space-y-4"><SignOffReceipt so={receipt} /><Button className="w-full" onClick={() => onOpenChange(false)}>Done</Button></div>
        ) : (
          <div className="space-y-4">
            {errs._form && <ErrorState error={new Error(errs._form)} className="py-4" />}
            <div className="flex items-center justify-between rounded-lg bg-navy-50 p-3 text-sm"><span>Rubric score (preview)</span><b className="tabular">{preview}/100</b></div>
            <div>
              <Label htmlFor="typed-name">Type your full name to sign: <span className="font-semibold">{user?.name}</span></Label>
              <Input id="typed-name" className="mt-1.5" value={typedName} onChange={(e) => setTypedName(e.target.value)} aria-invalid={!!errs.typedName} autoComplete="off" data-testid="typed-name" />
              <FieldError message={errs.typedName} />
            </div>
            <div>
              <Label htmlFor="sign-comment">Comment (optional)</Label>
              <Textarea id="sign-comment" className="mt-1.5 min-h-16" value={comment} onChange={(e) => setComment(e.target.value)} />
            </div>
            <div>
              <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-0.5 size-4 accent-navy-800" checked={declaration} onChange={(e) => setDeclaration(e.target.checked)} data-testid="declaration" />
                I have reviewed this deliverable and confirm the rubric assessment is accurate and unbiased.</label>
              <FieldError message={errs.declaration} />
            </div>
            <Button className="w-full" variant="success" loading={sign.isPending} onClick={submit} data-testid="confirm-signoff"><Fingerprint /> Sign &amp; verify</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function SignOffReceipt({ so }: { so: SignOff }) {
  return (
    <dl className="space-y-2 rounded-lg border border-ok/30 bg-ok-soft/40 p-4 text-sm" data-testid="signoff-receipt">
      <div className="flex justify-between"><dt className="text-muted">Ledger entry</dt><dd className="font-semibold">#{so.seq}</dd></div>
      <div className="flex justify-between"><dt className="text-muted">Signed by</dt><dd className="font-semibold">{so.supervisorName}</dd></div>
      <div className="flex justify-between"><dt className="text-muted">Signed at</dt><dd>{formatDateTime(so.signedAt)}</dd></div>
      <div className="flex justify-between"><dt className="text-muted">Score</dt><dd className="font-semibold">{so.score}/100</dd></div>
      <div><dt className="text-muted">Entry hash (SHA-256)</dt><dd className="mt-0.5 break-all font-mono text-[11px]">{so.hash}</dd></div>
      <div><dt className="text-muted">Previous hash</dt><dd className="mt-0.5 font-mono text-[11px]" title={so.prevHash}>{shortHash(so.prevHash)}</dd></div>
    </dl>
  )
}
