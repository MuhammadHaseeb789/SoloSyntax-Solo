import * as React from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertCircle, FileText, Lock, UploadCloud, X } from 'lucide-react'
import { endpoints } from '@/services/endpoints'
import { useAuth } from '@/lib/auth'
import { submissionSchema, type SubmissionInput } from '@/middleware/validation'
import { ApiError } from '@/middleware/apiClient'
import { canSubmitMilestone } from '@/lib/domain/rules'
import { MILESTONES, MILESTONE_TITLE, RULES } from '@/lib/domain/constants'
import { PageHeader } from '@/components/common/PageHeader'
import { AsyncView, EmptyState } from '@/components/common/states'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FieldError, Label, Select, Textarea } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/misc'
import { cn, daysUntil, formatDate } from '@/lib/utils'
import type { MilestoneKey, ProjectView } from '@/types'

export default function SubmitMilestonePage() {
  const { user } = useAuth()
  const q = useQuery({ queryKey: ['project', user?.projectId], queryFn: () => endpoints.project(user!.projectId!), enabled: !!user?.projectId })
  if (!user?.projectId) return <EmptyState title="No project registered" />
  return (
    <>
      <PageHeader eyebrow="Student group" title="Submit milestone deliverable" description="Upload the deliverable for your current milestone. Your supervisor is notified to review and sign off." />
      <AsyncView query={q} loading={<Skeleton className="h-96 max-w-3xl" />}>{(p) => <SubmitForm project={p} />}</AsyncView>
    </>
  )
}

function SubmitForm({ project }: { project: ProjectView }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [serverError, setServerError] = React.useState<string | null>(null)
  const [drag, setDrag] = React.useState(false)
  const options = MILESTONES.map((m) => ({ ...m, check: canSubmitMilestone(project, m.key) }))
  const firstOpen = options.find((o) => o.check.ok)?.key

  const { register, handleSubmit, control, watch, setError, formState: { errors } } = useForm<SubmissionInput>({
    resolver: zodResolver(submissionSchema),
    mode: 'onTouched',
    defaultValues: { milestoneKey: firstOpen, notes: '', declaration: false as unknown as true },
  })
  const notes = watch('notes') ?? ''
  const selected = watch('milestoneKey') as MilestoneKey | undefined
  const ms = project.milestones.find((m) => m.key === selected)

  const mutation = useMutation({
    mutationFn: (v: SubmissionInput) => {
      const previewUrl = v.file.type === 'application/pdf' || v.file.name.toLowerCase().endsWith('.pdf') ? URL.createObjectURL(v.file) : undefined
      return endpoints.submitMilestone(project.id, v.milestoneKey, { fileName: v.file.name, fileSize: v.file.size, mimeType: v.file.type || 'application/octet-stream', notes: v.notes, previewUrl })
    },
    onSuccess: (s) => {
      toast.success('Milestone submitted', { description: `${MILESTONE_TITLE[s.milestoneKey]} v${s.version} sent to ${project.supervisorName}${s.late ? ' (marked late)' : ''}` })
      qc.invalidateQueries()
      navigate(`/projects/${project.id}`)
    },
    onError: (e) => {
      if (e instanceof ApiError && e.details) Object.entries(e.details).forEach(([k, msg]) => setError(k as keyof SubmissionInput, { message: msg }))
      setServerError((e as Error).message)
    },
  })

  if (!firstOpen) {
    const pending = ['submitted', 'under_review'].includes(project.current.status)
    return <EmptyState icon={Lock} title={project.stage === 'verified' ? 'All milestones verified' : pending ? 'Waiting for supervisor review' : 'No milestone open for submission'}
      description={pending ? `Your ${MILESTONE_TITLE[project.current.key]} submission is with ${project.supervisorName}.` : canSubmitMilestone(project, project.current.key).ok ? undefined : (canSubmitMilestone(project, project.current.key) as { reason: string }).reason}
      action={<Button asChild variant="outline"><Link to={`/projects/${project.id}`}>View timeline</Link></Button>} />
  }

  return (
    <form onSubmit={handleSubmit((v) => { setServerError(null); mutation.mutate(v) })} noValidate className="grid max-w-5xl gap-4 lg:grid-cols-[1fr_300px]" data-testid="submit-form">
      <Card>
        <CardHeader><div><CardTitle>Deliverable</CardTitle><CardDescription>{project.code} · {project.title}</CardDescription></div></CardHeader>
        <CardContent className="space-y-5">
          {serverError && <div role="alert" className="flex gap-2 rounded-lg bg-bad-soft p-3 text-sm text-bad"><AlertCircle className="size-4 shrink-0 mt-0.5" />{serverError}</div>}
          <div>
            <Label htmlFor="milestoneKey">Milestone</Label>
            <Select id="milestoneKey" className="mt-1.5" aria-invalid={!!errors.milestoneKey} {...register('milestoneKey')}>
              {options.map((o) => <option key={o.key} value={o.key} disabled={!o.check.ok}>{o.title}{!o.check.ok ? ` - ${o.check.reason}` : ''}</option>)}
            </Select>
            <FieldError message={errors.milestoneKey?.message} />
          </div>

          <Controller control={control} name="file" render={({ field }) => (
            <div>
              <Label htmlFor="file">File</Label>
              <label htmlFor="file"
                onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) field.onChange(f) }}
                className={cn('mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors', drag ? 'border-navy-500 bg-navy-50' : errors.file ? 'border-bad/50 bg-bad-soft/40' : 'border-line hover:border-navy-300 hover:bg-canvas')}>
                {field.value ? (
                  <span className="flex items-center gap-2 text-sm font-medium text-ink"><FileText className="size-5 text-navy-600" />{field.value.name}<span className="text-muted">({(field.value.size / 1024 / 1024).toFixed(2)} MB)</span>
                    <button type="button" aria-label="Remove file" onClick={(e) => { e.preventDefault(); field.onChange(undefined) }} className="rounded p-0.5 hover:bg-line cursor-pointer"><X className="size-4" /></button></span>
                ) : (
                  <><UploadCloud className="size-8 text-navy-500" /><span className="mt-2 text-sm font-medium text-ink">Drop file here or <span className="text-navy-700 underline">browse</span></span>
                    <span className="mt-1 text-xs text-muted">PDF, DOCX or ZIP · max {RULES.maxFileBytes / 1024 / 1024} MB</span></>
                )}
              </label>
              <input id="file" type="file" accept={RULES.allowedExt.join(',')} className="sr-only" data-testid="file-input"
                onChange={(e) => { field.onChange(e.target.files?.[0]); field.onBlur(); e.target.value = '' }} />
              <FieldError message={errors.file?.message as string | undefined} />
            </div>
          )} />

          <div>
            <div className="flex items-center justify-between"><Label htmlFor="notes">Submission notes</Label><span className={cn('text-xs tabular', notes.length > 1000 ? 'text-bad' : 'text-muted')}>{notes.length}/1000</span></div>
            <Textarea id="notes" className="mt-1.5" rows={5} placeholder="What does this deliverable contain? What changed since the last version?" aria-invalid={!!errors.notes} {...register('notes')} />
            <FieldError message={errors.notes?.message} />
          </div>

          <div>
            <label className="flex items-start gap-2.5 text-sm text-ink">
              <input type="checkbox" className="mt-0.5 size-4 accent-navy-800" {...register('declaration')} />
              I confirm this is my group's original work and plagiarism is within the limit set by HEC.
            </label>
            <FieldError message={errors.declaration?.message} />
          </div>

          <Button type="submit" size="lg" loading={mutation.isPending} className="w-full sm:w-auto" data-testid="submit-btn"><UploadCloud /> Submit for review</Button>
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader><div><CardTitle>Submission rules</CardTitle></div></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {ms && <div className="rounded-lg bg-navy-50 p-3"><p className="font-semibold">{MILESTONE_TITLE[ms.key]}</p><p className={cn('text-xs', daysUntil(ms.dueDate) < 0 ? 'text-bad font-semibold' : 'text-muted')}>Due {formatDate(ms.dueDate)}{daysUntil(ms.dueDate) < 0 ? ' · will be marked LATE' : ''}</p><p className="text-xs text-muted">Revisions used: {ms.revisions}/{RULES.maxRevisionsPerMilestone}</p></div>}
          <ul className="list-disc space-y-1.5 pl-4 text-muted">
            <li>Milestones must be completed in order.</li>
            <li>A new submission is a new <b>version</b>; earlier versions are kept.</li>
            <li>Late submissions are accepted but flagged for the coordinator.</li>
            <li>Supervisors can request up to {RULES.maxRevisionsPerMilestone} revisions per milestone.</li>
          </ul>
        </CardContent>
      </Card>
    </form>
  )
}
