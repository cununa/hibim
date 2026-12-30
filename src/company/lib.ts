// 기업 화면 공용 도우미 (계산은 lib/grade, lib/fit, lib/format 을 그대로 쓴다)
import { snapshotTerms } from '@/lib/terms'
import { api } from '@/api'
import { notify } from '@/lib/notify'
import { nowIso, today } from '@/lib/format'
import type { Tone } from '@/ui'
import type { Application, AppStage, Company, Offer, Site, SiteStatus, User, WorkerProfile } from '@/types'

/** 관리자 전원에게 알림 */
export async function notifyAdmins(title: string, body: string, link: string) {
  try {
    const admins = await api.db.list('users', { eq: { role: 'admin' } })
    await Promise.all(admins.map((a) => notify(a.id, title, body, link)))
  } catch { /* 알림 실패가 본 동작을 막지 않게 */ }
}

export const hasPass = (c: Company | null) => !!c?.talent_pass_until && c.talent_pass_until >= today()

/** 두 기간(YYYY-MM-DD)이 겹치는가 */
export const overlaps = (a1: string, a2: string, b1: string, b2: string) => a1 <= b2 && b1 <= a2

export function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}

export const SITE_STATUS: Record<SiteStatus, { label: string; tone: Tone }> = {
  draft: { label: '임시 저장', tone: 'mute' },
  review: { label: '심사 중', tone: 'warn' },
  open: { label: '게시 중', tone: 'ok' },
  closed: { label: '마감', tone: 'mute' },
  rejected: { label: '반려', tone: 'bad' },
}

export const REJECT_REASONS = ['경력 기준이 맞지 않음', '공종·툴이 맞지 않음', '투입 시기가 맞지 않음', '모집 인원이 찼음', '기타 사유']

/** 픽 이후에만 실명 */
export const revealed = (stage: AppStage) => stage === 'picked' || stage === 'confirmed'

/** 실제 투입 가능일: 현재 현장 종료일과 가능일 중 늦은 쪽 (lib/fit 과 같은 기준) */
export function availOf(p: Pick<WorkerProfile, 'available_from' | 'current_site_ends'>): string | null {
  return p.current_site_ends && (!p.available_from || p.current_site_ends > p.available_from) ? p.current_site_ends : p.available_from
}

export const confirmedCount = (apps: Application[], siteId: string) => apps.filter((a) => a.site_id === siteId && a.stage === 'confirmed').length

const STAGE_NOTICE: Record<AppStage, (site: Site, reason?: string) => [string, string] | null> = {
  applied: () => null,
  reviewing: (s) => ['지원서를 검토 중입니다', `${s.title} 담당자가 지원서를 보고 있습니다.`],
  picked: (s) => ['픽되었습니다', `${s.title} 담당자가 곧 연락합니다. 연락처가 기업에 공개되었습니다.`],
  confirmed: (s) => ['투입이 확정되었습니다', `${s.title} · 계약과 서류 안내를 확인해 주세요.`],
  rejected: (s, r) => ['이번 현장은 함께하지 못합니다', `${s.title}${r ? ' · 사유: ' + r : ''}`],
  withdrawn: () => null,
}

/** 지원 단계 변경: applications 갱신(history 추가) + 인력에게 알림 */
export async function moveStage(app: Application, stage: AppStage, site: Site, reason?: string): Promise<Application> {
  const patch: Partial<Application> = { stage, history: [...(app.history ?? []), { stage, at: nowIso() }] }
  // 확정하는 순간의 급여·지원 조건을 굳힌다. 이후 공고를 고쳐도 확정자 조건은 그대로다
  if (stage === 'confirmed' && !app.agreed) patch.agreed = snapshotTerms(site, app.grade, nowIso())
  const next = await api.db.update('applications', app.id, patch)
  const n = STAGE_NOTICE[stage](site, reason)
  if (n) await notify(app.worker_id, n[0], n[1], '/me/applications')
  return next
}

/** 제안 보내기: offers 추가 + 인력에게 알림 */
export async function sendOffer(company: Company, site: Site, workerId: string, message: string): Promise<Offer> {
  const o = await api.db.insert('offers', { site_id: site.id, company_id: company.id, worker_id: workerId, message, status: 'sent' })
  await notify(workerId, '현장 제안이 도착했습니다', `${company.name} · ${site.title}`, '/me/offers')
  return o
}

export const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]))
export const nameOf = (users: Map<string, User>, id: string) => users.get(id)?.name ?? '이름 없음'

/** 그 달의 평일 수 (근무일수 기본값) */
export function weekdaysIn(month: string): number {
  const [y, m] = month.split('-').map(Number)
  if (!y || !m) return 0
  const last = new Date(y, m, 0).getDate()
  let n = 0
  for (let d = 1; d <= last; d++) { const w = new Date(y, m - 1, d).getDay(); if (w !== 0 && w !== 6) n++ }
  return n
}
