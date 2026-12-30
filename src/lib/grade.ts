import type { Career, Grade, Position, WorkerProfile } from '@/types'
import { GRADES } from '@/types'

/** YYYY-MM 두 시점 사이 개월 수 (양끝 포함). to 가 null 이면 오늘까지 */
export function monthsBetween(from: string, to: string | null): number {
  if (!from) return 0
  const [fy, fm] = from.split('-').map(Number)
  const t = to ? to.split('-').map(Number) : [new Date().getFullYear(), new Date().getMonth() + 1]
  return Math.max(0, (t[0] - fy) * 12 + (t[1] - fm) + 1)
}

/** 겹치는 기간은 한 번만 세어 연수로 환산 */
function yearsOf(careers: Career[], pick: (c: Career) => boolean): number {
  const months = new Set<string>()
  for (const c of careers) {
    if (!pick(c) || !c.from) continue
    let [y, m] = c.from.split('-').map(Number)
    const end = c.to ? c.to.split('-').map(Number) : [new Date().getFullYear(), new Date().getMonth() + 1]
    while (y < end[0] || (y === end[0] && m <= end[1])) {
      months.add(y + '-' + m)
      m++; if (m > 12) { m = 1; y++ }
    }
  }
  return Math.round((months.size / 12) * 10) / 10
}

export interface Years { total: number; bim: number; all: number }
/** total = 건설 산입 경력, bim = BIM 산입 경력, all = 전체 경력 */
export function careerYears(careers: Career[]): Years {
  return {
    total: yearsOf(careers, (c) => c.counts_construction),
    bim: yearsOf(careers, (c) => c.counts_bim),
    all: yearsOf(careers, () => true),
  }
}

/** 하이빔 기본 등급 기준 (현장이 따로 정하지 않았을 때) */
export const DEFAULT_RULES: Record<Grade, { total: number; bim: number }> = {
  초급: { total: 1, bim: 0.5 },
  중급: { total: 4, bim: 2 },
  고급: { total: 10, bim: 4 },
  특급: { total: 15, bim: 6 },
}

export function defaultGrade(y: Years): Grade | null {
  let g: Grade | null = null
  for (const k of GRADES) if (y.total >= DEFAULT_RULES[k].total && y.bim >= DEFAULT_RULES[k].bim) g = k
  return g
}

/** 프로필의 표시 등급: 운영자 확정값이 있으면 그것, 없으면 기본 기준 계산값 */
export function profileGrade(p: Pick<WorkerProfile, 'careers' | 'admin_grade'>): Grade | null {
  return p.admin_grade ?? defaultGrade(careerYears(p.careers))
}

export interface PositionCheck {
  ok: boolean
  lackTotal: number // 부족한 총 경력(년)
  lackBim: number
}
/** 현장이 정한 등급 기준을 이 사람이 충족하는지 */
export function checkPosition(y: Years, pos: Position): PositionCheck {
  const lackTotal = Math.max(0, Math.round((pos.min_total_years - y.total) * 10) / 10)
  const lackBim = Math.max(0, Math.round((pos.min_bim_years - y.bim) * 10) / 10)
  return { ok: lackTotal === 0 && lackBim === 0, lackTotal, lackBim }
}

/** 이 사람이 지원할 수 있는 가장 높은 포지션 (없으면 null) */
export function bestPosition(y: Years, positions: Position[]): Position | null {
  const sorted = [...positions].sort((a, b) => GRADES.indexOf(b.grade) - GRADES.indexOf(a.grade))
  return sorted.find((p) => checkPosition(y, p).ok) ?? null
}
