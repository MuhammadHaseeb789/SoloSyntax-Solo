import { Navigate } from 'react-router-dom'
import { useAuth } from '@/lib/auth'

export default function MyProjectPage() {
  const { user } = useAuth()
  return <Navigate to={user?.projectId ? `/projects/${user.projectId}` : '/dashboard'} replace />
}
