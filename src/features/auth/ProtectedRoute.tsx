import { Navigate, useLocation } from 'react-router-dom'
import type { ReactElement } from 'react'
import { useAuth } from './AuthContext'

interface ProtectedRouteProps {
  children: ReactElement
  requiredRole?: 'buyer' | 'admin'
}

/**
 * Wraps a route element with auth/role protection.
 * - Not authenticated → redirect to /login (saves current path in state).
 * - Authenticated but wrong role → redirect to /.
 * - Loading → renders nothing while session is resolving.
 */
export default function ProtectedRoute({
  children,
  requiredRole,
}: ProtectedRouteProps) {
  const { user, role, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <span className="text-gray-500 text-sm">Loading…</span>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (requiredRole && role !== requiredRole) {
    return <Navigate to="/" replace />
  }

  return children
}
