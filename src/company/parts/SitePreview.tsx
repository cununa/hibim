// 인력 화면에 보일 현장 카드 미리보기. app.css 의 .site-card 클래스로 직접 그린다.
import { adActive, dday, monthsSpan, payRange, totalHeadcount, ym } from '@/lib/format'
import { BenefitTags, Pill } from '@/ui'
import type { Site } from '@/types'

export function SitePreview({ site, companyName }: { site: Site; companyName: string }) {
  const period = site.start_date && site.end_date && site.end_date >= site.start_date
    ? `${ym(site.start_date)}–${ym(site.end_date)} (${monthsSpan(site.start_date, site.end_date)}개월)`
    : '기간 미정'
  const seats = totalHeadcount(site)
  return (
    <div className={'site-card' + (adActive(site) ? ' ad' : '')} aria-label="공고 카드 미리보기">
      <div className="site-cover" data-sector={site.sector}>
        <div className="cover-l">
          <Pill tone="blue">{site.sector}</Pill>
          {site.overseas && <Pill tone="mute">해외 · {site.country || '국가 미정'}</Pill>}
        </div>
        {site.deadline && <div className="cover-r"><Pill tone="warn">{dday(site.deadline)}</Pill></div>}
      </div>
      <div className="site-body">
        <div className="site-title">{site.title || '공고 제목을 입력하세요'}</div>
        <div className="site-meta">{companyName} · {site.region || '지역 미정'} · {period}</div>
        <div className="site-meta">{site.trades.length ? site.trades.join(' · ') : '공종 미정'}{site.positions.length > 0 && ' · ' + site.positions.map((p) => p.grade).join('/')}</div>
        <BenefitTags benefits={site.benefits} max={6} />
        <div className="site-foot">
          <div className="site-pay num">{payRange({ ...site, positions: site.positions.filter((p) => p.pay > 0) })}{!site.pay_negotiable && <small>참고 범위</small>}</div>
          <div className="site-left">{seats > 0 ? `${seats}자리 남음` : '인원 미정'}</div>
        </div>
      </div>
    </div>
  )
}
