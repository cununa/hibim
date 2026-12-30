// 인력 화면이 같이 쓰는 데이터 도우미
import { api } from '@/api'
import type { Application, AppStage, Company, Site, WorkerProfile } from '@/types'
import { notify } from '@/lib/notify'
import { nowIso, totalHeadcount } from '@/lib/format'

export const emptyProfile = (id: string): WorkerProfile => ({
  id, headline: '', birth_year: null, region: '', trades: [], sectors: [], tools: [], careers: [], education: '', certs: [],
  available_from: null, current_site_ends: null, overseas_ok: false, want_housing: false, desired_pay: null, intro: '',
  resume_file: null, portfolio_url: null, badges: [], verify_status: 'none', admin_grade: null, open_to_offers: true, team_id: null, updated_at: nowIso(),
})

/** 프로필 행이 없으면 기본값으로 만든다 */
export async function ensureProfile(userId: string): Promise<WorkerProfile> {
  const p = await api.db.get('worker_profiles', userId)
  return p ?? api.db.insert('worker_profiles', emptyProfile(userId))
}

/** 지원하려면 최소한 경력이나 공종이 있어야 한다 */
export const profileReady = (p: WorkerProfile | null | undefined) => !!p && (p.careers.length > 0 || p.trades.length > 0)

export function completeness(p: WorkerProfile | null | undefined): { pct: number; todo: string[] } {
  if (!p) return { pct: 0, todo: ['프로필 작성'] }
  const checks: [boolean, string][] = [
    [!!p.headline, '한 줄 소개'], [!!p.region, '거주 지역'], [p.trades.length > 0, '공종'], [p.sectors.length > 0, '분야'],
    [p.tools.length > 0, '툴'], [p.careers.length > 0, '경력'], [!!p.education, '학력'],
    [!!p.available_from || !!p.current_site_ends, '가능 시기'], [p.desired_pay != null, '희망 급여'], [!!p.resume_file || !!p.intro, '이력서 또는 자기소개'],
  ]
  const done = checks.filter(([ok]) => ok).length
  return { pct: Math.round((done / checks.length) * 100), todo: checks.filter(([ok]) => !ok).map(([, l]) => l) }
}

export const seatsLeft = (site: Site, confirmed: Application[]) =>
  Math.max(0, totalHeadcount(site) - confirmed.filter((a) => a.site_id === site.id && a.stage === 'confirmed').length)

/** 승인된 회사만 이름을 보여준다 */
export const companyLabel = (c: Company | null | undefined) => (c && c.verified === 'approved' ? c.name : '확인 중인 기업')

export async function notifyAdmins(title: string, body: string, link: string) {
  try {
    const admins = await api.db.list('users', { eq: { role: 'admin' } })
    await Promise.all(admins.map((a) => notify(a.id, title, body, link)))
  } catch { /* 알림 실패는 무시 */ }
}
export async function notifyCompany(companyId: string, title: string, body: string, link: string) {
  try {
    const c = await api.db.get('companies', companyId)
    if (c) await notify(c.owner_id, title, body, link)
  } catch { /* 알림 실패는 무시 */ }
}

export const LIVE_STAGES: AppStage[] = ['applied', 'reviewing', 'picked', 'confirmed']
export const errMsg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)
export const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : null)
