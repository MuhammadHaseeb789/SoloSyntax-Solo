import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Eye, EyeOff, GraduationCap, LockKeyhole, ShieldCheck, Network } from 'lucide-react'
import { loginSchema, type LoginInput } from '@/middleware/validation'
import { useAuth } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { FieldError, Input, Label } from '@/components/ui/input'
import { ApiError } from '@/middleware/apiClient'
import { API_MODE } from '@/services/api'
import type { Role } from '@/types'
import { ROLE_LABEL } from '@/types'
import { cn } from '@/lib/utils'

const DEMO: { role: Role; email: string; blurb: string }[] = [
  { role: 'coordinator', email: 'coordinator@lgu.edu.pk', blurb: 'Cohort compliance, OBE reports, ledger audit' },
  { role: 'supervisor', email: 'supervisor@lgu.edu.pk', blurb: 'Review deliverables, rubric scoring, sign-off' },
  { role: 'student', email: 'student@lgu.edu.pk', blurb: 'Submit milestones, track feedback' },
]

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [showPw, setShowPw] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const reason = params.get('reason')

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  })

  React.useEffect(() => { document.title = 'Sign in · OBE & FYP Hub' }, [])

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null)
    try {
      await login(v.email, v.password)
      const next = params.get('next')
      navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard', { replace: true })
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Sign-in failed. Please try again.')
    }
  })

  const fillDemo = (email: string) => {
    setValue('email', email, { shouldValidate: true })
    setValue('password', 'Demo@1234', { shouldValidate: true })
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col">
        <div aria-hidden className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:44px_44px]" />
        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20"><GraduationCap className="size-5 text-emerald-300" /></span>
          <span className="text-lg font-bold">OBE &amp; FYP Verification Hub</span>
        </div>
        <div className="relative mt-auto max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Accreditation-ready, every day</p>
          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight">From weeks of spreadsheet compilation to a live, verifiable audit trail.</h1>
          <p className="mt-4 text-navy-200">FYP milestones, rubric-based CLO attainment and hash-chained supervisor sign-offs, in one place for HEC and PEC visits.</p>
          <ul className="mt-8 grid gap-3 text-sm">
            {['Sequential milestone gating with revision limits', 'Server-computed rubric & CLO / PLO attainment', 'Tamper-evident SHA-256 sign-off ledger'].map((t) => (
              <li key={t} className="flex items-center gap-2.5"><CheckCircle2 className="size-4 text-emerald-300" />{t}</li>
            ))}
          </ul>
        </div>
        <Link to="/architecture" className="relative mt-10 inline-flex items-center gap-2 text-sm text-navy-200 hover:text-white"><Network className="size-4" /> View system architecture</Link>
      </section>

      <section className="flex items-center justify-center bg-surface px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-xl bg-navy-900"><GraduationCap className="size-5 text-emerald-300" /></span>
            <span className="font-bold text-navy-900">OBE &amp; FYP Hub</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-muted">Use your university account. Access is scoped to your role.</p>

          {reason === 'expired' && (
            <div role="status" className="mt-5 flex items-start gap-2 rounded-lg bg-warn-soft p-3 text-sm text-warn"><LockKeyhole className="mt-0.5 size-4 shrink-0" /> Your session expired. Sign in again to continue.</div>
          )}
          {formError && (
            <div role="alert" data-testid="login-error" className="mt-5 flex items-start gap-2 rounded-lg bg-bad-soft p-3 text-sm text-bad"><AlertCircle className="mt-0.5 size-4 shrink-0" /> {formError}</div>
          )}

          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <Label htmlFor="email">University email</Label>
              <Input id="email" type="email" autoComplete="username" placeholder="name@lgu.edu.pk" className="mt-1.5" aria-invalid={!!errors.email} aria-describedby="email-err" {...register('email')} />
              <FieldError id="email-err" message={errors.email?.message} />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <div className="relative mt-1.5">
                <Input id="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" className="pr-10" aria-invalid={!!errors.password} aria-describedby="pw-err" {...register('password')} />
                <button type="button" onClick={() => setShowPw((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink cursor-pointer" aria-label={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <FieldError id="pw-err" message={errors.password?.message} />
            </div>
            <Button type="submit" className="w-full" size="lg" loading={isSubmitting} data-testid="login-submit">Sign in</Button>
          </form>

          {API_MODE === 'mock' && (
            <div className="mt-8">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted"><ShieldCheck className="size-3.5" /> Demo accounts · password Demo@1234</p>
              <div className="grid gap-2">
                {DEMO.map((d) => (
                  <button key={d.role} type="button" onClick={() => fillDemo(d.email)} data-testid={`demo-${d.role}`}
                    className={cn('flex items-center justify-between rounded-lg border border-line px-3 py-2.5 text-left transition-colors hover:border-navy-300 hover:bg-navy-50 cursor-pointer')}>
                    <span>
                      <span className="block text-sm font-semibold text-ink">{ROLE_LABEL[d.role]}</span>
                      <span className="block text-xs text-muted">{d.blurb}</span>
                    </span>
                    <span className="text-xs font-medium text-navy-600">Use</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
