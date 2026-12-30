// 내 홈 (인력)
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { computeFit } from '@/lib/fit'
import { careerYears, profileGrade } from '@/lib/grade'
import { ymd } from '@/lib/format'
import { Card, Empty, ErrorBox, GradePill, Loading, Page, Pill, Progress, Section, Stat } from '@/ui'
import { SiteCard } from '../parts/SiteCard'
import { companyLabel, completeness, seatsLeft } from '../parts/data'

export function Me() {
  const { user } = useAuth()
  const q = useQuery(async () => {
    const uid = user!.id
    const [profile, apps, offers, sites, companies, confirmed, enrollments, courses] = await Promise.all([
      api.db.get('worker_profiles', uid), api.db.list('applications', { eq: { worker_id: uid } }), api.db.list('offers', { eq: { worker_id: uid, status: 'sent' } }),
      api.db.list('sites', { eq: { status: 'open' } }), api.db.list('companies'), api.db.list('applications', { eq: { stage: 'confirmed' } }),
      api.db.list('enrollments', { eq: { worker_id: uid } }), api.db.list('courses'),
    ])
    return { profile, apps, offers, sites, companies, confirmed, enrollments, courses }
  }, [user?.id])

  if (!user) return null
  if (q.loading && !q.data) return <Page narrow title="내 정보"><Loading /></Page>
  if (q.error || !q.data) return <Page narrow title="내 정보"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /></Page>
  const d = q.data
  const p = d.profile
  const comp = completeness(p)
  const y = p ? careerYears(p.careers) : null
  const count = (...st: string[]) => d.apps.filter((a) => st.includes(a.stage)).length
  const appliedIds = new Set(d.apps.filter((a) => a.stage !== 'withdrawn').map((a) => a.site_id))
  const recs = p ? d.sites.filter((s) => !appliedIds.has(s.id)).map((s) => ({ s, fit: computeFit(p, s, { enrollments: d.enrollments, courses: d.courses }).score })).sort((a, b) => b.fit - a.fit).slice(0, 3) : []
  const coName = new Map(d.companies.map((c) => [c.id, companyLabel(c)]))
  const avail = p ? (p.current_site_ends && (!p.available_from || p.current_site_ends > p.available_from) ? p.current_site_ends : p.available_from) : null

  return (
    <Page narrow title={`${user.name} 님`} sub={p?.headline || '프로필을 채우면 맞는 현장을 먼저 보여드립니다.'}>
      <Card>
        <div className="row-between wrap">
          <div className="row wrap">
            <GradePill grade={p ? profileGrade(p) : null} />
            {y && <span className="small sub num">총 {y.total}년 · BIM {y.bim}년</span>}
            {p && <Pill tone={p.verify_status === 'verified' ? 'ok' : p.verify_status === 'requested' ? 'warn' : 'mute'}>{p.verify_status === 'verified' ? '검증 완료' : p.verify_status === 'requested' ? '검증 확인 중' : '미검증'}</Pill>}
          </div>
          <Link to="/me/profile" className="link small">프로필 고치기</Link>
        </div>
        {p && p.badges.filter((b) => b.status === 'verified').length > 0 && <div className="tags" style={{ marginTop: 10 }}>{p.badges.filter((b) => b.status === 'verified').map((b) => <span key={b.label} className="tag">{b.label}</span>)}</div>}
        <div className="divider" />
        <div className="row-between small"><b>프로필 완성도</b><b className="num">{comp.pct}%</b></div>
        <div style={{ margin: '6px 0' }}><Progress value={comp.pct} /></div>
        {comp.todo.length > 0 ? <div className="small sub">남은 항목: {comp.todo.slice(0, 4).join(', ')}{comp.todo.length > 4 ? ` 외 ${comp.todo.length - 4}개` : ''}</div> : <div className="small sub">다 채웠습니다. 이제 지원만 하면 됩니다.</div>}
      </Card>

      <Section title="지원 현황" right={<Link to="/me/applications" className="link small">전체 보기</Link>}>
        <div className="grid4">
          <Stat label="검토 중" value={count('applied', 'reviewing')} />
          <Stat label="픽" value={count('picked')} hint={count('picked') > 0 ? <Link className="link" to="/me/work">계약 확인</Link> : undefined} />
          <Stat label="확정" value={count('confirmed')} hint={count('confirmed') > 0 ? <Link className="link" to="/me/work">내 현장</Link> : undefined} />
          <Stat label="받은 제안" value={d.offers.length} hint={d.offers.length > 0 ? <Link className="link" to="/me/offers">답하기</Link> : undefined} />
        </div>
      </Section>

      <Section title="가능 시기" right={<Link to="/me/profile" className="link small">바꾸기</Link>}>
        <Card><div className="kv">
          <div><dt>투입 가능</dt><dd>{avail ? ymd(avail) + '부터' : '정하지 않음'}</dd></div>
          {p?.current_site_ends && <div><dt>현재 현장 종료</dt><dd>{ymd(p.current_site_ends)}</dd></div>}
          <div><dt>제안 받기</dt><dd>{p?.open_to_offers ? '받는 중' : '받지 않음'}</dd></div>
        </div></Card>
      </Section>

      <Section title="추천 현장" right={<Link to="/" className="link small">더 찾기</Link>}>
        {!p ? <Empty title="프로필을 먼저 써 주세요"><Link className="link" to="/me/profile">프로필 쓰기</Link></Empty>
          : recs.length === 0 ? <Empty title="지금 추천할 현장이 없습니다">새 현장이 올라오면 알려드립니다.</Empty>
          : <div className="stack">{recs.map(({ s, fit }) => <SiteCard key={s.id} site={s} company={coName.get(s.company_id) ?? '확인 중인 기업'} left={seatsLeft(s, d.confirmed)} fit={fit} />)}</div>}
      </Section>

      <Section title="더 보기">
        <Card><div className="w-list">
          {[['/me/offers', '받은 제안'], ['/me/team', '팀'], ['/courses', '교육'], ['/notifications', '알림']].map(([to, label]) => (
            <Link key={to} to={to} className="w-item"><b className="small">{label}</b><span className="muted">›</span></Link>
          ))}
        </div></Card>
      </Section>
    </Page>
  )
}
