// 관리자 영역 경로와 메뉴. /admin/* 는 App 이 RequireRole role="admin" 으로 감싼다.
import type { RouteObject } from 'react-router-dom'
import type { NavItem } from '@/App'
import Dashboard from './pages/Dashboard'
import Companies from './pages/Companies'
import Sites from './pages/Sites'
import Verify from './pages/Verify'
import Users from './pages/Users'
import Orders from './pages/Orders'
import Courses from './pages/Courses'
import Matching from './pages/Matching'
import Market from './pages/Market'
import Reports from './pages/Reports'

export const adminNav: NavItem[] = [
  { to: '/admin', label: '대시보드', end: true },
  { to: '/admin/companies', label: '기업' },
  { to: '/admin/sites', label: '공고' },
  { to: '/admin/verify', label: '검증' },
  { to: '/admin/orders', label: '결제' },
  { to: '/admin/matching', label: '매칭' },
  { to: '/admin/courses', label: '교육' },
  { to: '/admin/market', label: '시세' },
  { to: '/admin/reports', label: '신고' },
  { to: '/admin/users', label: '회원' },
]

export const adminRoutes: RouteObject[] = [
  { path: '/admin', element: <Dashboard /> },
  { path: '/admin/companies', element: <Companies /> },
  { path: '/admin/sites', element: <Sites /> },
  { path: '/admin/verify', element: <Verify /> },
  { path: '/admin/users', element: <Users /> },
  { path: '/admin/orders', element: <Orders /> },
  { path: '/admin/courses', element: <Courses /> },
  { path: '/admin/matching', element: <Matching /> },
  { path: '/admin/market', element: <Market /> },
  { path: '/admin/reports', element: <Reports /> },
]
