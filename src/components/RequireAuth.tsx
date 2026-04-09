import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { status, account, init } = useAuthStore()

  useEffect(() => {
    if (status === 'idle') void init()
  }, [status, init])

  if (status !== 'ready') {
    return <div className="min-h-screen bg-zinc-50" />
  }

  if (!account) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}
