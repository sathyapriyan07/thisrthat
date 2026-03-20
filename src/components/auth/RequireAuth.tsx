import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import { FullscreenLoader } from '../ui/FullscreenLoader'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  if (loading) return <FullscreenLoader label="Loading RankFlix…" />
  if (!user) return <Navigate to="/auth" replace />
  return <>{children}</>
}

