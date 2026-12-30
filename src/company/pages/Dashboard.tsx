// /biz 대시보드: 심사 상태, 요약, 내 현장, 회신 늦은 지원, 최근 지원
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { adActive, dday, PRODUCTS, timeAgo, totalHeadcount, ymd } from '@/lib/format'
import { Card, Empty, ErrorBox, GradePill, Loading, Page, Pill, Section, StagePill, Stat } from '@/ui'
import type { Company } from '@/types'
import { byId, nameOf, revealed, SITE_STATUS } from '../lib'
import { CompanyGate, VerifyBanner } from '../parts/CompanyGate'
import { maskName } from '@/lib/format'

const AD_PRODUCT = { badge: 'ad_badge', top: 'ad_top', banner: 'ad_banner' } as const

export function Dashboard() {
  return <CompanyGate>{(c) => <DashboardIn company={c} />}</CompanyGate>
}

function DashboardIn({ company }: { company: Company }) {
  const q = useQuery(async () => {
    const [sites, apps] = await Promise.all([
      api.db.list('sites', { eq: { company_id: company.id }, order: { col: 'created_at', asc: false } }),
      api.db.list('applications', { eq: { company_id: company.id }, order: { col: 'created_at', asc: false } }),
    ])
    const ids = [...new Set(apps.slice(0, 8).map((a) => a.worker_id))]
    const users = ids.length ? await api.db.list('users', { in: { col: 'id', values: ids } }) : []
    return { sites, apps, users: byId(users) }
  }, [company.id])

  const approved = company.verified === 'approved'
  const newBtn = <Link to="/biz/sites/new" className="btn btn-primary btn-md">새 현장 공고</Link>

  if (q.loading && !q.data) return <Page title="내 현장"><Loading /></Page>
  if (q.error || !q.data) return <Page title="내 현장"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /></Page>
  const { sites, apps, users } = q.data

  const siteMap = byId(sites)
  const open = sites.filter((s) => s.status === 'open')
  const count = (stage: string) => apps.filter((a) => a.stage === stage).length
  const confirmedIn = (id: string) => apps.filter((a) => a.site_id === id && a.stage === 'confirmed').length
  const seatsLeft = open.reduce((n, s) => n + Math.max(0, totalHeadcount(s) - confirmedIn(s.id)), 0)
  const dayAgo = Date.now() - 86400000
  const late = apps.filter((a) => a.stage === 'applied' && new Date(a.created_at).getTime() < dayAgo)
  const lateBySite = new Map<string, number>()
  for (const a of late) lateBySite.set(a.site_id, (lateBySite.get(a.site_id) ?? 0) + 1)

  return (
    <Page title="내 현장" sub={company.name} actions={newBtn}>
      <VerifyBanner company={company} />

      <div className="b-stats">
        <Stat label="게시 중 현장" value={open.length} hint={`전체 ${sites.length}개`} />
        <Stat label="새 지원" value={count('applied')} hint="아직 회신 전" />
        <Stat label="픽" value={count('picked')} />
        <Stat label="확정" value={count('confirmed')} />
        <Stat label="남은 자리" value={seatsLeft} hint="게시 중 현장 기준" />
      </div>

      {late.length > 0 && (
        <div className="box b-banner" style={{ marginTop: 16, background: 'var(--warn-soft)', color: 'var(--warn)' }} role="alert">
          <span><b>회신이 늦은 지원 {late.length}건.</b> 지원 후 24시간이 지났습니다. 빨리 답할수록 확정률이 높습니다.</span>
          <span className="row wrap">
            {[...lateBySite.entries()].slice(0, 3).map(([sid, n]) => (
              <Link key={sid} className="link" to={`/biz/sites/${sid}`}>{siteMap.get(sid)?.title.slice(0, 14) ?? '현장'} {n}건</Link>
            ))}
          </span>
        </div>
      )}

      <Section title="현장 목록" right={<span className="muted small">{sites.length}개</span>}>
        {sites.length === 0 ? (
          <Empty title="등록한 현장이 없습니다">
            {approved ? '첫 공고를 3분 안에 만들어 보세요.' : '회사 심사 중에도 공고를 임시 저장해 둘 수 있습니다.'}
            <div style={{ marginTop: 10 }}>{newBtn}</div>
          </Empty>
        ) : (
          <Card pad={false}>
            {sites.map((s) => {
              const mine = apps.filter((a) => a.site_id === s.id)
              const fresh = mine.filter((a) => a.stage === 'applied').length
              const st = SITE_STATUS[s.status]
              return (
                <div key={s.id} className="b-site-row">
                  <div className="stack-sm">
                    <div className="row wrap">
                      <Pill tone={st.tone}>{st.label}</Pill>
                      {adActive(s) && s.ad_tier !== 'none' && <Pill tone="beam">{PRODUCTS[AD_PRODUCT[s.ad_tier]].label} ~{ymd(s.ad_until)}</Pill>}
                      <Link to={`/biz/sites/${s.id}`} className="strong">{s.title || '제목 없는 공고'}</Link>
                    </div>
                    <div className="small muted">
                      {s.region || '지역 미정'} · 지원 {mine.length}건{fresh > 0 && <b style={{ color: 'var(--blue)' }}> (새 지원 {fresh})</b>} · 확정 {confirmedIn(s.id)}/{totalHeadcount(s)}명
                      {s.deadline && <> · 마감 {ymd(s.deadline)}{s.status === 'open' && ` (${dday(s.deadline)})`}</>}
                    </div>
                    {s.status === 'rejected' && s.reject_reason && <div className="small" style={{ color: 'var(--bad)' }}>반려 사유: {s.reject_reason}</div>}
                  </div>
                  <div className="b-actions">
                    <Link to={`/biz/sites/${s.id}`} className="btn btn-dark btn-sm">지원자 보드</Link>
                    <Link to={`/biz/sites/${s.id}/edit`} className="btn btn-ghost btn-sm">수정</Link>
                    <Link to={`/biz/sites/new?copy=${s.id}`} className="btn btn-ghost btn-sm">복사</Link>
                  </div>
                </div>
              )
            })}
          </Card>
        )}
      </Section>

      <Section title="최근 지원">
        {apps.length === 0 ? <Empty title="아직 지원이 없습니다">공고가 게시되면 지원이 여기에 모입니다.</Empty> : (
          <Card pad={false}>
            {apps.slice(0, 8).map((a) => {
              const name = nameOf(users, a.worker_id)
              return (
                <Link key={a.id} to={`/biz/sites/${a.site_id}`} className="b-list-row">
                  <span className="row wrap grow">
                    <b>{revealed(a.stage) ? name : maskName(name)}</b>
                    <GradePill grade={a.grade} />
                    <span className="muted small">{siteMap.get(a.site_id)?.title ?? ''}</span>
                  </span>
                  <span className="row"><StagePill stage={a.stage} /><span className="muted small">{timeAgo(a.created_at)}</span></span>
                </Link>
              )
            })}
          </Card>
        )}
      </Section>
    </Page>
  )
}
