// 기업 영역 경로. /biz/start 만 공개, 나머지는 App 이 RequireRole(company) 로 감싼다.
import type { RouteObject } from 'react-router-dom'
import type { NavItem } from '@/App'
import './company.css'
import { Start } from './pages/Start'
import { Dashboard } from './pages/Dashboard'
import { CompanyInfo } from './pages/CompanyInfo'
import { SiteForm } from './pages/SiteForm'
import { SiteBoard } from './pages/SiteBoard'
import { Talent } from './pages/Talent'
import { Billing } from './pages/Billing'

export const companyNav: NavItem[] = [
  { to: '/biz', label: '내 현장', end: true },
  { to: '/biz/talent', label: '인재풀' },
  { to: '/biz/billing', label: '광고·결제' },
  { to: '/biz/company', label: '회사 정보' },
]

export const companyRoutes: RouteObject[] = [
  { path: '/biz/start', element: <Start /> },
  { path: '/biz', element: <Dashboard /> },
  { path: '/biz/company', element: <CompanyInfo /> },
  { path: '/biz/sites/new', element: <SiteForm /> },
  { path: '/biz/sites/:id/edit', element: <SiteForm /> },
  { path: '/biz/sites/:id', element: <SiteBoard /> },
  { path: '/biz/talent', element: <Talent /> },
  { path: '/biz/billing', element: <Billing /> },
]
