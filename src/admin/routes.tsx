// 자리표시: 관리자 화면 담당이 교체한다.
import type { RouteObject } from 'react-router-dom'
import type { NavItem } from '@/App'
export const adminNav: NavItem[] = [{ to: '/admin', label: '대시보드', end: true }]
export const adminRoutes: RouteObject[] = [{ path: '/admin', element: <div className="page">준비 중</div> }]
