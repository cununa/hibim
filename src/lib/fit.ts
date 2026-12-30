import type { Enrollment, Site, WorkerProfile, Course } from '@/types'
import { bestPosition, careerYears } from './grade'

export interface FitResult {
  score: number // 0–100
  matched: string[] // 일치한 점
  missing: string[] // 부족한 점
  /** 들으면 점수가 오르는 교육 */
  suggestCourseIds: string[]
}

/** 프로필과 현장의 맞는 정도. 가중치: 등급 30 · 공종 25 · 툴 20 · 분야/발주처 경험 15 · 시기/조건 10 */
export function computeFit(p: WorkerProfile, site: Site, opts: { enrollments?: Enrollment[]; courses?: Course[] } = {}): FitResult {
  const matched: string[] = []
  const missing: string[] = []
  const suggest: string[] = []
  let score = 0

  const y = careerYears(p.careers)
  const pos = bestPosition(y, site.positions)
  if (pos) { score += 30; matched.push(`${pos.grade} 기준 충족`) }
  else {
    const lowest = [...site.positions].sort((a, b) => a.min_total_years - b.min_total_years)[0]
    if (lowest) {
      const ratio = Math.min(1, y.total / Math.max(0.1, lowest.min_total_years)) * Math.min(1, y.bim / Math.max(0.1, lowest.min_bim_years))
      score += Math.round(15 * ratio)
      missing.push(`${lowest.grade} 기준에 경력 부족`)
    }
  }

  const tradeHit = site.trades.filter((t) => p.trades.includes(t))
  if (site.trades.length) {
    score += Math.round(25 * (tradeHit.length / site.trades.length))
    if (tradeHit.length) matched.push(tradeHit.join('·') + ' 공종 일치')
    else missing.push(site.trades.join('·') + ' 공종 경험 없음')
  } else score += 25

  const done = new Set((opts.enrollments ?? []).filter((e) => e.worker_id === p.id && e.status === 'completed').map((e) => e.course_id))
  const courseSkills = new Set((opts.courses ?? []).filter((c) => done.has(c.id)).flatMap((c) => c.skills))
  const myTools = new Set([...p.tools.map((t) => t.name), ...courseSkills])
  const toolHit = site.tools.filter((t) => myTools.has(t))
  const toolMiss = site.tools.filter((t) => !myTools.has(t))
  if (site.tools.length) {
    score += Math.round(20 * (toolHit.length / site.tools.length))
    if (toolHit.length) matched.push(toolHit.join('·') + ' 사용 가능')
    for (const t of toolMiss) {
      missing.push(t + ' 경험 없음')
      const c = (opts.courses ?? []).find((c) => c.status === 'open' && c.skills.includes(t))
      if (c && !suggest.includes(c.id)) suggest.push(c.id)
    }
  } else score += 20

  const sectorHit = p.careers.some((c) => c.sector === site.sector) || p.sectors.includes(site.sector)
  const clients = new Set(p.careers.map((c) => c.client).filter(Boolean))
  const clientHit = site.preferred_clients.filter((c) => clients.has(c))
  let exp = 0
  if (sectorHit) { exp += 8; matched.push(site.sector + ' 현장 경험') } else missing.push(site.sector + ' 현장 경험 없음')
  if (site.preferred_clients.length === 0) exp += 7
  else if (clientHit.length) { exp += 7; matched.push(clientHit.join('·') + ' 현장 경험') }
  score += exp

  let cond = 0
  const start = site.start_date
  const avail = p.current_site_ends && (!p.available_from || p.current_site_ends > p.available_from) ? p.current_site_ends : p.available_from
  if (!avail || avail <= start) { cond += 6; matched.push('투입 시기 가능') } else missing.push('투입 가능 시기가 현장 시작보다 늦음')
  if (!site.overseas || p.overseas_ok) cond += 4
  else missing.push('해외 근무 불가로 설정됨')
  score += cond

  return { score: Math.max(0, Math.min(100, score)), matched, missing, suggestCourseIds: suggest }
}
