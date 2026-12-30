// 인력·공개 화면 라우트. 로그인 필요한 화면은 여기서 RequireRole 로 감싼다.
import type { ReactNode } from 'react'
import type { RouteObject } from 'react-router-dom'
import type { NavItem } from '@/App'
import { RequireRole } from '@/lib/auth'
import './worker.css'
import { Home } from './pages/Home'
import { SiteDetail } from './pages/SiteDetail'
import { Login, Signup } from './pages/Auth'
import { Me } from './pages/Me'
import { Profile } from './pages/Profile'
import { Applications } from './pages/Applications'
import { Offers } from './pages/Offers'
import { Work } from './pages/Work'
import { Courses, CourseDetail } from './pages/Courses'
import { Team } from './pages/Team'
import { Notifications } from './pages/Notifications'
import { Scan } from './pages/Scan'

export const publicNav: NavItem[] = [
  { to: '/', label: '현장 찾기', end: true },
  { to: '/scan', label: 'Scan to BIM' },
  { to: '/courses', label: '교육' },
]
export const workerNav: NavItem[] = [
  { to: '/', label: '현장 찾기', end: true },
  { to: '/me/applications', label: '지원 현황' },
  { to: '/courses', label: '교육' },
  { to: '/me/work', label: '내 현장' },
  { to: '/me', label: '내 정보', end: true },
]

const me = (el: ReactNode) => <RequireRole role="worker">{el}</RequireRole>

export const workerRoutes: RouteObject[] = [
  { path: '/', element: <Home /> },
  { path: '/sites/:id', element: <SiteDetail /> },
  { path: '/login', element: <Login /> },
  { path: '/signup', element: <Signup /> },
  { path: '/scan', element: <Scan /> },
  { path: '/courses', element: <Courses /> },
  { path: '/courses/:id', element: <CourseDetail /> },
  { path: '/notifications', element: <RequireRole role={['worker', 'company', 'admin']}><Notifications /></RequireRole> },
  { path: '/me', element: me(<Me />) },
  { path: '/me/profile', element: me(<Profile />) },
  { path: '/me/applications', element: me(<Applications />) },
  { path: '/me/offers', element: me(<Offers />) },
  { path: '/me/work', element: me(<Work />) },
  { path: '/me/team', element: me(<Team />) },
]
