// 자리표시: 인력·공개 화면 담당이 교체한다.
import type { RouteObject } from 'react-router-dom'
import type { NavItem } from '@/App'
export const publicNav: NavItem[] = [{ to: '/', label: '현장 찾기', end: true }, { to: '/courses', label: '교육' }]
export const workerNav: NavItem[] = [{ to: '/', label: '현장 찾기', end: true }]
export const workerRoutes: RouteObject[] = [{ path: '/', element: <div className="page">준비 중</div> }]
