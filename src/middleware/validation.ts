import { z } from 'zod'
import { RULES, RUBRICS } from '@/lib/domain/constants'
import type { MilestoneKey } from '@/types'

/**
 * Client-side validation middleware. Gives instant feedback and stops bad payloads
 * from ever hitting the network. The server re-validates with the same rules (defence in depth).
 */

/** Strip tags / control chars from free text before it is sent anywhere. */
export function sanitizeText(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

const cleanText = (min: number, max: number, label: string) =>
  z.string().transform(sanitizeText).pipe(z.string().min(min, `${label} must be at least ${min} characters`).max(max, `${label} must be under ${max} characters`))

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address')
    .refine((v) => v.endsWith('.edu.pk'), 'Use your university email (.edu.pk)'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password is too long'),
})
export type LoginInput = z.infer<typeof loginSchema>

export function validateEvidenceFile(file: File | null | undefined): string | null {
  if (!file) return 'Attach the milestone deliverable'
  const name = file.name.toLowerCase()
  const extOk = RULES.allowedExt.some((e) => name.endsWith(e))
  const mimeOk = !file.type || (RULES.allowedMime as readonly string[]).includes(file.type)
  if (!extOk || !mimeOk) return 'Only PDF, DOCX or ZIP files are accepted'
  if (file.size === 0) return 'The file is empty'
  if (file.size > RULES.maxFileBytes) return `File must be ${RULES.maxFileBytes / 1024 / 1024} MB or smaller`
  if (/[<>:"|?*]/.test(file.name)) return 'File name contains invalid characters'
  return null
}

export const submissionSchema = z.object({
  milestoneKey: z.enum(['proposal', 'design', 'implementation', 'testing', 'final'], { message: 'Select a milestone' }),
  notes: cleanText(10, 1000, 'Submission notes'),
  file: z.custom<File>((v) => typeof File !== 'undefined' && v instanceof File, { message: 'Attach the milestone deliverable' })
    .superRefine((f, ctx) => {
      const msg = validateEvidenceFile(f)
      if (msg) ctx.addIssue({ code: 'custom', message: msg })
    }),
  declaration: z.literal(true, { message: 'Confirm the work is your group’s own' }),
})
export type SubmissionInput = z.infer<typeof submissionSchema>

export const reviewSchema = z
  .object({
    decision: z.enum(['revise', 'reject']),
    comment: z.string().transform(sanitizeText),
  })
  .superRefine((v, ctx) => {
    if (v.comment.length < RULES.minReviewCommentLength) {
      ctx.addIssue({ code: 'custom', path: ['comment'], message: `Explain the decision in at least ${RULES.minReviewCommentLength} characters` })
    }
    if (v.comment.length > 2000) ctx.addIssue({ code: 'custom', path: ['comment'], message: 'Comment is too long' })
  })
export type ReviewInput = z.infer<typeof reviewSchema>

export function rubricLevelsSchema(milestoneKey: MilestoneKey) {
  const ids = RUBRICS[milestoneKey].criteria.map((c) => c.id)
  return z.record(z.string(), z.number().int().min(1).max(4)).superRefine((levels, ctx) => {
    const missing = ids.filter((id) => !(id in levels))
    if (missing.length) ctx.addIssue({ code: 'custom', message: `Score all ${ids.length} rubric criteria before signing off (${missing.length} missing)` })
  })
}

export function signOffSchema(expectedName: string) {
  return z.object({
    typedName: z.string().trim().refine((v) => v.toLowerCase() === expectedName.trim().toLowerCase(), 'Type your full name exactly as shown to sign'),
    declaration: z.literal(true, { message: 'You must confirm the declaration' }),
    comment: z.string().transform(sanitizeText).pipe(z.string().max(1000)).optional(),
  })
}
export type SignOffInput = z.infer<ReturnType<typeof signOffSchema>>

/** Flatten zod errors to { field: message } for forms and API 422 payloads. */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of err.issues) {
    const key = issue.path.join('.') || '_form'
    out[key] ??= issue.message
  }
  return out
}
