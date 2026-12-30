// 지원자 보드와 그 탭들이 같이 쓰는 데이터 묶음
import { api } from '@/api'
import type { Application, Course, Enrollment, Site, Team, User, WorkerProfile } from '@/types'
import { byId, overlaps } from '../lib'

export interface BoardData {
  site: Site
  apps: Application[]
  profiles: Map<string, WorkerProfile>
  users: Map<string, User>
  teams: Map<string, Team>
  courses: Course[]
  enrollments: Enrollment[]
  /** 인력 id → 기간이 겹치는 다른 확정 현장 이름 */
  conflicts: Map<string, string>
}

export async function loadBoard(siteId: string, companyId: string): Promise<BoardData> {
  const site = await api.db.get('sites', siteId)
  if (!site || site.company_id !== companyId) throw new Error('현장을 찾을 수 없습니다. 내 현장 목록에서 다시 열어 주세요.')
  const [apps, courses] = await Promise.all([
    api.db.list('applications', { eq: { site_id: siteId }, order: { col: 'created_at', asc: false } }),
    api.db.list('courses'),
  ])
  const ids = [...new Set(apps.map((a) => a.worker_id))]
  const teamIds = [...new Set(apps.map((a) => a.team_id).filter((x): x is string => !!x))]
  const none = Promise.resolve([])
  const [profiles, users, enrollments, others, teams] = await Promise.all([
    ids.length ? api.db.list('worker_profiles', { in: { col: 'id', values: ids } }) : none as Promise<WorkerProfile[]>,
    ids.length ? api.db.list('users', { in: { col: 'id', values: ids } }) : none as Promise<User[]>,
    ids.length ? api.db.list('enrollments', { in: { col: 'worker_id', values: ids } }) : none as Promise<Enrollment[]>,
    ids.length ? api.db.list('applications', { in: { col: 'worker_id', values: ids } }) : none as Promise<Application[]>,
    teamIds.length ? api.db.list('teams', { in: { col: 'id', values: teamIds } }) : none as Promise<Team[]>,
  ])
  const elsewhere = others.filter((a) => a.stage === 'confirmed' && a.site_id !== siteId)
  const otherSiteIds = [...new Set(elsewhere.map((a) => a.site_id))]
  const otherSites = byId(otherSiteIds.length ? await api.db.list('sites', { in: { col: 'id', values: otherSiteIds } }) : [])
  const conflicts = new Map<string, string>()
  for (const a of elsewhere) {
    const s = otherSites.get(a.site_id)
    if (s && site.start_date && site.end_date && overlaps(site.start_date, site.end_date, s.start_date, s.end_date)) conflicts.set(a.worker_id, s.title)
  }
  return { site, apps, profiles: byId(profiles), users: byId(users), teams: byId(teams), courses, enrollments, conflicts }
}
