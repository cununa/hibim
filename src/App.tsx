// 앱 틀: 라우터, 로그인 상태, 헤더·하단 탭. 각 영역(worker/company/admin)은 routes 와 nav 를 내보낸다.
import { useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Link, NavLink, Outlet, useLocation, useNavigate, useRoutes, type RouteObject } from 'react-router-dom'
import { api } from '@/api'
import { resetDemo } from '@/api/demo'
import { AuthProvider, RequireRole, useAuth } from '@/lib/auth'
import { ToastProvider } from '@/ui'
import markUrl from '@/assets/hibim_mark_white.svg'
import { workerRoutes, workerNav, publicNav } from '@/worker/routes'
import { companyRoutes, companyNav } from '@/company/routes'
import { adminRoutes, adminNav } from '@/admin/routes'

export interface NavItem { to: string; label: string; end?: boolean }

function useUnread(userId: string | undefined, pathname: string) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!userId) { setN(0); return }
    let alive = true
    api.db.list('notifications', { eq: { user_id: userId, read: false } }).then((r) => alive && setN(r.length)).catch(() => {})
    return () => { alive = false }
  }, [userId, pathname])
  return n
}

function Shell() {
  const { user } = useAuth()
  const loc = useLocation()
  const nav = useNavigate()
  // 공용 화면(/notifications)에서는 로그인한 역할의 메뉴를 유지한다
  const shared = loc.pathname.startsWith('/notifications')
  const area = loc.pathname.startsWith('/admin') || (shared && user?.role === 'admin') ? 'admin'
    : (loc.pathname.startsWith('/biz') && loc.pathname !== '/biz/start') || (shared && user?.role === 'company') ? 'company' : 'worker'
  const items: NavItem[] = area === 'admin' ? adminNav : area === 'company' ? companyNav : user?.role === 'worker' ? workerNav : publicNav
  const unread = useUnread(user?.id, loc.pathname)
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  return (
    <div className="app">
      {api.mode === 'demo' && (
        <div className="demo-bar">데모 모드입니다. 입력한 내용은 이 브라우저에만 저장됩니다.
          <button onClick={() => { resetDemo(); location.reload() }}>처음 상태로</button>
        </div>
      )}
      <header className="header">
        <div className="header-in">
          <Link to={area === 'admin' ? '/admin' : area === 'company' ? '/biz' : '/'} className="logo"><img src={markUrl} alt="" />하이빔{area !== 'worker' && <small>{area === 'admin' ? '관리자' : '기업'}</small>}</Link>
          <nav className="nav" aria-label="주 메뉴">{items.map((i) => <NavLink key={i.to} to={i.to} end={i.end}>{i.label}</NavLink>)}</nav>
          <div className="header-right">
            {user ? (
              <>
                <Link to="/notifications" className="bell" aria-label={`알림 ${unread}건`}>알림{unread > 0 && <b>{unread}</b>}</Link>
                <button onClick={async () => { await api.auth.signOut(); nav('/') }}>로그아웃</button>
              </>
            ) : (
              <>
                <Link to="/biz/start">기업 서비스</Link>
                <Link to="/login" className="cta">로그인</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="main"><Outlet /></main>
      <nav className="tabbar" aria-label="하단 메뉴">{items.slice(0, 5).map((i) => <NavLink key={i.to} to={i.to} end={i.end}>{i.label}</NavLink>)}</nav>
    </div>
  )
}

const wrap = (role: 'company' | 'admin', routes: RouteObject[]): RouteObject[] =>
  routes.map((r) => ({ ...r, element: <RequireRole role={role}>{r.element}</RequireRole> }))

function Routes() {
  return useRoutes([{
    element: <Shell />,
    children: [
      ...workerRoutes, // 공개 화면 포함. 로그인 필요한 화면은 영역 안에서 RequireRole 로 감싼다
      ...companyRoutes.filter((r) => r.path === '/biz/start'),
      ...wrap('company', companyRoutes.filter((r) => r.path !== '/biz/start')),
      ...wrap('admin', adminRoutes),
      { path: '*', element: <div className="page"><div className="empty"><b>페이지를 찾을 수 없습니다</b><Link className="link" to="/">처음으로</Link></div></div> },
    ],
  }])
}

export function App() {
  const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter
  return (
    <Router>
      <AuthProvider><ToastProvider><Routes /></ToastProvider></AuthProvider>
    </Router>
  )
}
