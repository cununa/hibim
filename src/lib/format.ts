import type { Benefits, Site, ProductKind } from '@/types'

export const today = () => new Date().toISOString().slice(0, 10)
export const nowIso = () => new Date().toISOString()

/** 만원 단위 월급 표기: 450 → '월 450만' */
export const pay = (manwon: number) => `월 ${manwon.toLocaleString('ko-KR')}만`
/** 계약·정산 금액 표기. 0 이면 사이트 밖에서 정한 것으로 본다 */
export const payOrTbd = (manwon: number) => (manwon > 0 ? pay(manwon) : '별도 합의')
export const won = (n: number) => n.toLocaleString('ko-KR') + '원'
export const ymd = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).replace(/-/g, '.') : '-')
export const ym = (iso: string | null | undefined) => (iso ? iso.slice(0, 7).replace('-', '.') : '-')

export function dday(date: string): string {
  const d = Math.ceil((new Date(date + 'T23:59:59').getTime() - Date.now()) / 86400000)
  return d < 0 ? '마감' : d === 0 ? '오늘 마감' : `D-${d}`
}
export function monthsSpan(start: string, end: string): number {
  const a = new Date(start), b = new Date(end)
  return Math.max(1, Math.round((b.getTime() - a.getTime()) / (86400000 * 30.4)))
}
export function timeAgo(iso: string): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return '방금'
  if (m < 60) return `${m}분 전`
  if (m < 1440) return `${Math.floor(m / 60)}시간 전`
  if (m < 43200) return `${Math.floor(m / 1440)}일 전`
  return ymd(iso)
}

/** 지원 조건을 카드에 붙일 짧은 표지 목록으로 */
export function benefitTags(b: Benefits): string[] {
  const t: string[] = []
  if (b.housing === 'single_room') t.push('숙소 1인 1실')
  else if (b.housing === 'hotel') t.push('호텔 숙소')
  else if (b.housing === 'shared') t.push('숙소 제공')
  if (b.meals === 'three') t.push('식사 3끼')
  else if (b.meals === 'one') t.push('중식 제공')
  else if (b.meals === 'allowance') t.push('식대 포함')
  if (b.car) t.push('차량')
  if (b.flight) t.push('항공')
  if (b.visa) t.push('비자 대행')
  if (b.pc) t.push('PC 지급')
  if (b.license) t.push('라이선스')
  if (b.insurance4) t.push('4대보험')
  if (b.pre_training) t.push('사전 교육')
  if (b.incentive) t.push('인센티브')
  return t
}

export function payRange(site: Site): string {
  if (site.pay_negotiable) return '급여 협의'
  const pays = site.positions.map((p) => p.pay).filter((n) => n > 0)
  if (!pays.length) return '급여 협의'
  const lo = Math.min(...pays), hi = Math.max(...pays)
  return lo === hi ? pay(lo) : `월 ${lo.toLocaleString('ko-KR')}–${hi.toLocaleString('ko-KR')}만`
}
export const totalHeadcount = (site: Site) => site.positions.reduce((s, p) => s + p.headcount, 0)

/** 지금 광고가 유효한가 */
export const adActive = (site: Site) => site.ad_tier !== 'none' && !!site.ad_until && site.ad_until >= today()

/** 유료 상품 정가 (원, VAT 별도). 관리자 화면과 기업 결제 화면이 같이 쓴다 */
export const PRODUCTS: Record<ProductKind, { label: string; desc: string; perDay?: number; flat?: number }> = {
  ad_badge: { label: '추천 배지', desc: '목록에서 "추천" 표지와 강조 테두리', perDay: 10000 },
  ad_top: { label: '상단 고정', desc: '조건에 맞는 검색 결과 맨 위에 고정', perDay: 30000 },
  ad_banner: { label: '메인 배너', desc: '첫 화면 맨 위 배너 영역에 노출', perDay: 70000 },
  talent_pass: { label: '인재풀 열람권', desc: '인재 검색과 먼저 제안하기 (30일)', flat: 300000 },
  success_fee: { label: '채용 성사 수수료', desc: '확정 1명당, 첫 달 급여의 일정 비율', flat: 0 },
}
export function productPrice(kind: ProductKind, days: number): number {
  const p = PRODUCTS[kind]
  return p.perDay ? p.perDay * days : p.flat ?? 0
}

/** 일할 계산: 월 급여 × 출근일 ÷ 근무일수 (만원, 소수 1자리) */
export const prorate = (monthly: number, workDays: number, totalDays: number) =>
  totalDays > 0 ? Math.round((monthly * workDays * 10) / totalDays) / 10 : 0

export const maskName = (name: string) => (name.length <= 1 ? name : name[0] + '○'.repeat(name.length - 1))
