import type { AgreedTerms, Application, Site } from '@/types'

/** 지금 공고 내용에서 이 지원 등급의 조건을 떠 둔다 (확정 시점에 호출) */
export function snapshotTerms(site: Site, grade: Application['grade'], at: string): AgreedTerms {
  const pos = site.positions.find((p) => p.grade === grade)
  return {
    pay: pos?.pay ?? 0, pay_no_housing: pos?.pay_no_housing ?? null, benefits: site.benefits,
    pay_day: site.pay_day, work_pattern: site.work_pattern, start_date: site.start_date, end_date: site.end_date, at,
  }
}

/** 이 지원자에게 적용되는 조건: 확정자는 확정 당시 조건, 그 전에는 현재 공고 */
export function termsOf(app: Application, site: Site): AgreedTerms {
  return app.agreed ?? snapshotTerms(site, app.grade, app.updated_at)
}
