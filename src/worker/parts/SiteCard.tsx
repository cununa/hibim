import { Link } from 'react-router-dom'
import type { Site } from '@/types'
import { BenefitTags, Pill } from '@/ui'
import { adActive, dday, monthsSpan, payRange } from '@/lib/format'

/** 적합도 표지. 광고의 "추천" 표지와 헷갈리지 않게 "적합"으로 쓴다 */
export function FitPill({ score }: { score: number }) {
  return <span className="w-fitpill">적합 <b>{score}%</b></span>
}

/** 현장 카드: 숙박 앱의 방 카드처럼 조건이 한눈에 보인다 */
export function SiteCard({ site, company, left, fit }: { site: Site; company: string; left?: number; fit?: number | null }) {
  const ad = adActive(site)
  const d = dday(site.deadline)
  return (
    <Link to={`/sites/${site.id}`} className={'site-card card-hover' + (ad ? ' ad' : '')}>
      <div className="site-cover" data-sector={site.sector}>
        <div className="cover-l">
          <Pill tone="mute">{site.sector}</Pill>
          {site.overseas && <Pill tone="blue">해외 · {site.country}</Pill>}
          {ad && site.ad_tier === 'badge' && <Pill tone="beam">추천</Pill>}
          {ad && <span className="w-adtag">광고</span>}
        </div>
        {fit != null && <div className="cover-r"><FitPill score={fit} /></div>}
      </div>
      <div className="site-body">
        <div className="site-meta">{company}</div>
        <div className="site-title">{site.title}</div>
        <div className="site-meta">{site.region} · {monthsSpan(site.start_date, site.end_date)}개월{site.tools.length ? ' · ' + site.tools.slice(0, 3).join(', ') : ''}</div>
        <BenefitTags benefits={site.benefits} max={5} />
        <div className="site-foot">
          <div className="site-pay">{payRange(site)}{!site.pay_negotiable && <small>참고 범위</small>}</div>
          <div className="site-left">{left != null ? (left > 0 ? `${left}자리 남음 · ` : '자리 마감 · ') : ''}{d}</div>
        </div>
      </div>
    </Link>
  )
}
