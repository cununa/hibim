// 받은 제안
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { Offer } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { computeFit } from '@/lib/fit'
import { bestPosition, careerYears } from '@/lib/grade'
import { monthsSpan, nowIso, payRange, timeAgo } from '@/lib/format'
import { BenefitTags, Button, Card, Empty, ErrorBox, Loading, Page, Pill, useToast } from '@/ui'
import { companyLabel, ensureProfile, errMsg, notifyCompany } from '../parts/data'

export function Offers() {
  const { user } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const q = useQuery(async () => {
    const offers = await api.db.list('offers', { eq: { worker_id: user!.id }, order: { col: 'created_at', asc: false } })
    const [sites, companies] = await Promise.all([api.db.list('sites'), api.db.list('companies')])
    return { offers, sites: new Map(sites.map((s) => [s.id, s])), companies: new Map(companies.map((c) => [c.id, c])) }
  }, [user?.id])

  async function accept(o: Offer) {
    if (!user) return
    setBusy(o.id)
    try {
      const site = q.data?.sites.get(o.site_id)
      if (!site) throw new Error('현장을 찾을 수 없습니다. 이미 마감되었을 수 있습니다.')
      const [profile, mine, enrollments, courses] = await Promise.all([
        ensureProfile(user.id), api.db.list('applications', { eq: { worker_id: user.id, site_id: o.site_id } }),
        api.db.list('enrollments', { eq: { worker_id: user.id } }), api.db.list('courses'),
      ])
      const y = careerYears(profile.careers)
      const grade = (bestPosition(y, site.positions) ?? [...site.positions].sort((a, b) => a.min_total_years - b.min_total_years)[0])?.grade ?? '초급'
      const fit = computeFit(profile, site, { enrollments, courses }).score
      const at = nowIso()
      const prev = mine[0]
      if (!prev) await api.db.insert('applications', { site_id: site.id, company_id: o.company_id, worker_id: user.id, grade, stage: 'reviewing', fit, message: '제안 수락', team_id: null, history: [{ stage: 'reviewing', at }] })
      else if (prev.stage === 'withdrawn' || prev.stage === 'applied') await api.db.update('applications', prev.id, { stage: 'reviewing', fit, history: [...prev.history, { stage: 'reviewing', at }] })
      await api.db.update('offers', o.id, { status: 'accepted' })
      await notifyCompany(o.company_id, '제안을 수락했습니다', `${user.name} 님이 ${site.title} 제안을 수락했습니다. 지원자 보드에서 확인하세요.`, `/biz/sites/${site.id}`)
      toast('제안을 수락했습니다. 지원 현황에 추가했습니다.'); q.reload()
    } catch (e) { toast(errMsg(e, '수락하지 못했습니다. 다시 시도해 주세요.'), 'bad') } finally { setBusy(null) }
  }
  async function decline(o: Offer) {
    if (!user) return
    setBusy(o.id)
    try {
      await api.db.update('offers', o.id, { status: 'declined' })
      const site = q.data?.sites.get(o.site_id)
      await notifyCompany(o.company_id, '제안이 거절되었습니다', `${site?.title ?? '현장'} 제안을 받은 인력이 거절했습니다.`, `/biz/sites/${o.site_id}`)
      toast('제안을 거절했습니다.'); q.reload()
    } catch (e) { toast(errMsg(e, '처리하지 못했습니다. 다시 시도해 주세요.'), 'bad') } finally { setBusy(null) }
  }

  return (
    <Page narrow title="받은 제안" sub="기업이 프로필을 보고 먼저 보낸 제안입니다.">
      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : q.data!.offers.length === 0 ? (
        <Empty title="아직 받은 제안이 없습니다">프로필에서 "제안 받기"를 켜 두면 기업이 먼저 연락합니다. <Link className="link" to="/me/profile">프로필 보기</Link></Empty>
      ) : (
        <div className="stack">
          {q.data!.offers.map((o) => {
            const site = q.data!.sites.get(o.site_id)
            return (
              <Card key={o.id}>
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div className="grow">
                    <div className="small sub">{companyLabel(q.data!.companies.get(o.company_id))} · {timeAgo(o.created_at)}</div>
                    <Link to={`/sites/${o.site_id}`} className="site-title">{site?.title ?? '삭제된 현장'}</Link>
                    {site && <div className="small muted">{site.region} · {monthsSpan(site.start_date, site.end_date)}개월 · {payRange(site)}</div>}
                  </div>
                  <Pill tone={o.status === 'sent' ? 'beam' : o.status === 'accepted' ? 'ok' : 'mute'}>{o.status === 'sent' ? '답변 대기' : o.status === 'accepted' ? '수락함' : '거절함'}</Pill>
                </div>
                {site && <div style={{ marginTop: 8 }}><BenefitTags benefits={site.benefits} max={5} /></div>}
                {o.message && <p className="box small" style={{ marginTop: 10 }}>{o.message}</p>}
                {o.status === 'sent' && (
                  <div className="row" style={{ marginTop: 12 }}>
                    <Button variant="ghost" disabled={busy === o.id} onClick={() => decline(o)}>거절</Button>
                    <Button className="grow" disabled={busy === o.id || !site} onClick={() => accept(o)}>수락하고 지원</Button>
                  </div>
                )}
                {o.status === 'accepted' && <div style={{ marginTop: 8 }}><Link className="link small" to="/me/applications">지원 현황에서 보기</Link></div>}
              </Card>
            )
          })}
        </div>
      )}
    </Page>
  )
}
