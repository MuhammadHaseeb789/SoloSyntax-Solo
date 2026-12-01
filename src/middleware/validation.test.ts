import { describe, expect, it } from 'vitest'
import { loginSchema, reviewSchema, rubricLevelsSchema, sanitizeText, signOffSchema, submissionSchema, validateEvidenceFile } from './validation'

const file = (name: string, size: number, type: string) => new File([new Uint8Array(size)], name, { type })

describe('client-side validation middleware', () => {
  it('login requires a valid university email and 8+ char password', () => {
    expect(loginSchema.safeParse({ email: 'x@gmail.com', password: 'Demo@1234' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'not-an-email', password: 'Demo@1234' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'a@lgu.edu.pk', password: 'short' }).success).toBe(false)
    const ok = loginSchema.safeParse({ email: '  Coordinator@LGU.edu.pk ', password: 'Demo@1234' })
    expect(ok.success && ok.data.email).toBe('coordinator@lgu.edu.pk')
  })
  it('evidence files: only PDF/DOCX/ZIP up to 10 MB', () => {
    expect(validateEvidenceFile(file('a.pdf', 1000, 'application/pdf'))).toBeNull()
    expect(validateEvidenceFile(file('a.exe', 1000, 'application/x-msdownload'))).toMatch(/Only PDF/)
    expect(validateEvidenceFile(file('a.pdf', 0, 'application/pdf'))).toMatch(/empty/)
    expect(validateEvidenceFile(file('a.pdf', 11 * 1024 * 1024, 'application/pdf'))).toMatch(/10 MB/)
    expect(validateEvidenceFile(null)).toMatch(/Attach/)
  })
  it('submission requires notes, file and declaration', () => {
    const r = submissionSchema.safeParse({ milestoneKey: 'proposal', notes: 'short', file: undefined, declaration: false })
    expect(r.success).toBe(false)
    const paths = r.success ? [] : r.error.issues.map((i) => i.path[0])
    expect(paths).toEqual(expect.arrayContaining(['notes', 'file', 'declaration']))
    expect(submissionSchema.safeParse({ milestoneKey: 'proposal', notes: 'Proposal document v1 with Gantt chart', file: file('p.pdf', 10, 'application/pdf'), declaration: true }).success).toBe(true)
  })
  it('review comments must explain the decision (>= 20 chars after sanitising)', () => {
    expect(reviewSchema.safeParse({ decision: 'revise', comment: '<b>too short</b>' }).success).toBe(false)
    expect(reviewSchema.safeParse({ decision: 'reject', comment: 'Literature review is missing key baselines.' }).success).toBe(true)
  })
  it('rubric must be fully scored before sign-off', () => {
    expect(rubricLevelsSchema('proposal').safeParse({ p1: 3 }).success).toBe(false)
    expect(rubricLevelsSchema('proposal').safeParse({ p1: 3, p2: 3, p3: 3, p4: 3, p5: 3 }).success).toBe(true)
  })
  it('sign-off needs the exact signer name and the declaration', () => {
    const s = signOffSchema('Dr. Ahmed Raza')
    expect(s.safeParse({ typedName: 'Ahmed', declaration: true }).success).toBe(false)
    expect(s.safeParse({ typedName: 'dr. ahmed raza', declaration: false }).success).toBe(false)
    expect(s.safeParse({ typedName: 'dr. ahmed raza', declaration: true }).success).toBe(true)
  })
  it('sanitises markup and control characters', () => {
    expect(sanitizeText('<script>alert(1)</script>Hello\u0000  world ')).toBe('alert(1)Hello world')
  })
})
