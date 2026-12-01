import { Link, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth'
import { ROLE_LABEL, type Role } from '@/types'

export default function ForbiddenPage() {
  const { user } = useAuth()
  const state = (useLocation().state ?? {}) as { from?: string; need?: Role[] }
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center" data-testid="forbidden">
      <div className="rounded-full bg-bad-soft p-4"><ShieldAlert className="size-8 text-bad" /></div>
      <h1 className="mt-4 text-xl font-bold">403 · Access denied</h1>
      <p className="mt-2 text-sm text-muted">
        {state.from ? <>The page <code className="font-mono text-ink">{state.from}</code> requires </> : 'This page requires '}
        {state.need?.map((r) => ROLE_LABEL[r]).join(' or ') ?? 'a different role'}. You are signed in as {user ? ROLE_LABEL[user.role] : 'guest'}.
      </p>
      <Button asChild className="mt-6"><Link to="/dashboard">Back to dashboard</Link></Button>
    </div>
  )
}
