// 자리표시: 기업 화면 담당이 교체한다.
import type { RouteObject } from 'react-router-dom'
import type { NavItem } from '@/App'
export const companyNav: NavItem[] = [{ to: '/biz', label: '내 현장', end: true }]
export const companyRoutes: RouteObject[] = [{ path: '/biz', element: <div className="page">준비 중</div> }, { path: '/biz/start', element: <div className="page">준비 중</div> }]
