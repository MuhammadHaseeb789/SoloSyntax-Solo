import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <div className="rounded-full bg-navy-50 p-4"><Compass className="size-8 text-navy-600" /></div>
      <h1 className="mt-4 text-xl font-bold">404 · Page not found</h1>
      <p className="mt-2 text-sm text-muted">The page you're looking for doesn't exist or you don't have access to it.</p>
      <Button asChild className="mt-6"><Link to="/dashboard">Back to dashboard</Link></Button>
    </div>
  )
}
