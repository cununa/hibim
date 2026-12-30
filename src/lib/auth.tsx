import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api } from '@/api'
import type { Role, SessionUser } from '@/types'

interface AuthState { user: SessionUser | null; loading: boolean }
const Ctx = createContext<AuthState>({ user: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, loading: true })
  useEffect(() => {
    let alive = true
    api.auth.current().then((u) => alive && setState({ user: u, loading: false })).catch(() => alive && setState({ user: null, loading: false }))
    const off = api.auth.onChange((u) => setState({ user: u, loading: false }))
    return () => { alive = false; off() }
  }, [])
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

/** 역할별 첫 화면 */
export const homeOf = (role: Role) => (role === 'company' ? '/biz' : role === 'admin' ? '/admin' : '/')

/** 로그인과 역할을 요구하는 화면을 감싼다 */
export function RequireRole({ role, children }: { role: Role | Role[]; children: ReactNode }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="page"><div className="spinner" aria-label="불러오는 중" /></div>
  if (!user) return <Navigate to={'/login?next=' + encodeURIComponent(loc.pathname)} replace />
  const roles = Array.isArray(role) ? role : [role]
  if (!roles.includes(user.role)) return <Navigate to={homeOf(user.role)} replace />
  return <>{children}</>
}
