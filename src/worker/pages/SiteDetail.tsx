// 현장 상세 (공개) + 바로 지원
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '@/api'
import { GRADES } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { computeFit } from '@/lib/fit'
import { careerYears, checkPosition } from '@/lib/grade'
import { adActive, dday, monthsSpan, pay, payRange, timeAgo, today, ymd } from '@/lib/format'
import { BenefitTags, Button, Card, Empty, ErrorBox, Field, KV, Loading, Modal, Pill, Progress, Section, StagePill, TextArea, useToast } from '@/ui'
import { ApplyModal } from '../parts/ApplyModal'
import { FitPill } from '../parts/SiteCard'
import { companyLabel, errMsg, notifyAdmins, profileReady, seatsLeft } from '../parts/data'

const viewed = new Set<string>() // 한 번 열 때 조회수 한 번만

export function SiteDetail() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const isWorker = user?.role === 'worker'
  const [applyOpen, setApplyOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reportBusy, setReportBusy] = useState(false)

  const q = useQuery(async () => {
    const site = await api.db.get('sites', id)
    if (!site) return null
    const [company, apps, reviews, courses] = await Promise.all([
      api.db.get('companies', site.company_id),
      api.db.list('applications', { eq: { site_id: id } }),
      api.db.list('site_reviews', { eq: { site_id: id }, order: { col: 'created_at', asc: false } }),
      api.db.list('courses'),
    ])
    let profile = null, enrollments: Awaited<ReturnType<typeof api.db.list<'enrollments'>>> = [], team = null
    if (isWorker && user) {
      ;[profile, enrollments] = await Promise.all([api.db.get('worker_profiles', user.id), api.db.list('enrollments', { eq: { worker_id: user.id } })])
      if (profile?.team_id) team = await api.db.get('teams', profile.team_id)
    }
    return { site, company, apps, reviews, courses, profile, enrollments, team }
  }, [id, user?.id])

  useEffect(() => {
    const s = q.data?.site
    if (!s || viewed.has(s.id)) return
    viewed.add(s.id)
    api.db.update('sites', s.id, { views: s.views + 1 }).catch(() => {})
  }, [q.data?.site])

  if (q.loading && !q.data) return <div className="page page-narrow"><Loading /></div>
  if (q.error) return <div className="page page-narrow"><ErrorBox message={q.error} onRetry={q.reload} /></div>
  const d = q.data
  if (!d || (d.site.status !== 'open' && d.site.status !== 'closed')) {
    return <div className="page page-narrow"><Empty title="현장을 찾을 수 없습니다">마감되었거나 주소가 바뀌었을 수 있습니다. <Link className="link" to="/">현장 찾기로</Link></Empty></div>
  }

  const { site, company, profile } = d
  const b = site.benefits
  const y = profile ? careerYears(profile.careers) : null
  const fit = profile ? computeFit(profile, site, { enrollments: d.enrollments, courses: d.courses }) : null
  const left = seatsLeft(site, d.apps)
  const mine = user ? d.apps.filter((a) => a.worker_id === user.id).sort((a, b2) => b2.created_at.localeCompare(a.created_at))[0] ?? null : null
  const closed = site.status !== 'open' || site.deadline < today()
  const positions = [...site.positions].sort((a, b2) => GRADES.indexOf(a.grade) - GRADES.indexOf(b2.grade))
  const avg = d.reviews.length ? Math.round((d.reviews.reduce((s, r) => s + r.rating, 0) / d.reviews.length) * 10) / 10 : null
  const here = `/sites/${site.id}`
  const myTeam = d.team && user && d.team.leader_id === user.id ? d.team : null

  async function sendReport() {
    if (!user) return
    if (reason.trim().length < 5) { toast('무엇이 문제인지 5자 이상 적어 주세요.', 'bad'); return }
    setReportBusy(true)
    try {
      await api.db.insert('reports', { reporter_id: user.id, target_type: 'site', target_id: site.id, reason: reason.trim(), status: 'open', resolution: '' })
      await notifyAdmins('현장 신고 접수', `${site.title}: ${reason.trim().slice(0, 60)}`, '/admin/reports')
      setReportOpen(false); setReason(''); toast('신고를 접수했습니다. 운영자가 확인합니다.')
    } catch (e) { toast(errMsg(e, '신고를 보내지 못했습니다. 다시 시도해 주세요.'), 'bad') } finally { setReportBusy(false) }
  }

  let cta: JSX.Element
  if (mine && mine.stage !== 'withdrawn') {
    cta = <><div className="w-cta-info"><span className="row">{mine.stage === 'applied' ? <Pill tone="blue">지원 완료</Pill> : <StagePill stage={mine.stage} />} {mine.grade}으로 지원함</span>{timeAgo(mine.created_at)} 지원</div><Button variant="dark" onClick={() => nav('/me/applications')}>지원 현황 보기</Button></>
  } else if (closed) {
    cta = <><div className="w-cta-info"><b>{payRange(site)}</b>모집이 끝난 현장입니다</div><Button disabled>마감</Button></>
  } else if (!user) {
    cta = <><div className="w-cta-info"><b>{payRange(site)}</b>{left}자리 남음 · {dday(site.deadline)}</div><Button size="lg" className="btn-apply" onClick={() => nav('/login?next=' + encodeURIComponent(here))}>바로 지원</Button></>
  } else if (!isWorker) {
    cta = <><div className="w-cta-info"><b>{payRange(site)}</b>지원은 인력 계정으로만 할 수 있습니다</div><Button disabled>바로 지원</Button></>
  } else if (!profileReady(profile)) {
    cta = <><div className="w-cta-info"><b>{payRange(site)}</b>경력이나 공종을 먼저 적어 주세요</div><Button size="lg" className="btn-apply" onClick={() => nav('/me/profile?next=' + encodeURIComponent(here))}>프로필 쓰고 지원</Button></>
  } else {
    cta = <><div className="w-cta-info"><b>{payRange(site)}</b>{left}자리 남음 · {dday(site.deadline)}</div><Button size="lg" className="btn-apply" onClick={() => setApplyOpen(true)}>바로 지원</Button></>
  }

  return (
    <div className="page page-narrow">
      <div className="site-cover w-cover-lg" data-sector={site.sector}>
        <div className="cover-l">
          <Pill tone="mute">{site.sector}</Pill>
          {site.overseas && <Pill tone="blue">해외 · {site.country}</Pill>}
          {adActive(site) && <span className="w-adtag">광고</span>}
        </div>
        {fit && <div className="cover-r"><FitPill score={fit.score} /></div>}
      </div>
      <div className="stack-sm" style={{ marginTop: 14 }}>
        <div className="small sub">{companyLabel(company)}</div>
        <h1>{site.title}</h1>
        <div className="sub">{site.region} · {monthsSpan(site.start_date, site.end_date)}개월 · {payRange(site)}</div>
        <BenefitTags benefits={b} max={5} />
      </div>

      <Section title="근무 조건">
        <Card><KV items={[
          ['지역', (site.overseas ? site.country + ' ' : '') + site.region],
          ['기간', `${ymd(site.start_date)} – ${ymd(site.end_date)} (${monthsSpan(site.start_date, site.end_date)}개월)`],
          ['근무 형태', site.work_pattern || '-'],
          ['공종', site.trades.join(', ') || '-'],
          ['사용 툴', site.tools.join(', ') || '-'],
          ...(site.client_tag ? [['현장 구분', `${site.client_tag} 현장`] as [string, string]] : []),
          ...(site.preferred_clients.length ? [['우대', site.preferred_clients.map((c) => (c.endsWith('현장') ? `${c} 경험` : `${c} 현장 경험`)).join(', ')] as [string, string]] : []),
          ['급여일', site.pay_day || '-'],
          ['지원 마감', `${ymd(site.deadline)} (${dday(site.deadline)})`],
          ['남은 자리', `${left}명`],
        ]} /></Card>
        {site.description && <p className="sub" style={{ marginTop: 12, whiteSpace: 'pre-wrap' }}>{site.description}</p>}
      </Section>

      <Section title="이 현장이 지원하는 것">
        <Card><div className="stack">
          <BenefitTags benefits={b} />
          {(b.housing !== 'none' && b.housing_note) || (b.meals !== 'none' && b.meal_note) ? (
            <KV items={[
              ...(b.housing !== 'none' && b.housing_note ? [['숙소', b.housing_note] as [string, string]] : []),
              ...(b.meals !== 'none' && b.meal_note ? [['식사', b.meal_note] as [string, string]] : []),
            ]} />
          ) : null}
        </div></Card>
      </Section>

      <Section title="등급별 포지션" right={<span className="small muted">{site.pay_negotiable ? '급여는 픽 이후 기업과 협의' : '참고 범위(세전) · 실제 금액은 픽 이후 협의'}</span>}>
        <div className="grid2">
          {positions.map((p) => {
            const c = y ? checkPosition(y, p) : null
            return (
              <div key={p.grade} className="w-pos">
                <div className="w-pos-head"><Pill tone="blue">{p.grade}</Pill><span className="small sub">{p.headcount}명 모집</span></div>
                <div className="w-pos-pay">{site.pay_negotiable || !p.pay ? '협의' : pay(p.pay)}</div>
                {!site.pay_negotiable && p.pay_no_housing != null && <div className="small sub">숙소 자체 마련 시 <b className="num">{pay(p.pay_no_housing)}</b></div>}
                <div className="small sub">총 경력 {p.min_total_years}년 · BIM {p.min_bim_years}년 이상</div>
                {c && (c.ok ? <div className="w-ok">충족</div> : <div className="w-lack">{[c.lackTotal > 0 && `총 경력 ${c.lackTotal}년`, c.lackBim > 0 && `BIM 경력 ${c.lackBim}년`].filter(Boolean).join(' · ')} 부족</div>)}
              </div>
            )
          })}
        </div>
      </Section>

      {fit && (
        <Section title="나와 맞는 정도" right={<b className="num">{fit.score}%</b>}>
          <Card><div className="stack">
            <Progress value={fit.score} />
            {fit.matched.length > 0 && <div className="tags">{fit.matched.map((m) => <span key={m} className="tag">{m}</span>)}</div>}
            {fit.missing.length > 0 && <div className="tags">{fit.missing.map((m) => <span key={m} className="tag tag-mute">{m}</span>)}</div>}
            {fit.suggestCourseIds.length > 0 && (
              <div className="box stack-sm">
                <b className="small">이 교육을 들으면 조건이 채워집니다</b>
                {fit.suggestCourseIds.map((cid) => { const c = d.courses.find((x) => x.id === cid); return c ? <Link key={cid} className="link small" to={`/courses/${cid}`}>{c.title} ({c.duration})</Link> : null })}
              </div>
            )}
          </div></Card>
        </Section>
      )}
      {isWorker && !profile && (
        <Section title="나와 맞는 정도"><div className="box box-beam small">프로필을 쓰면 이 현장과 얼마나 맞는지 바로 보여드립니다. <Link className="link" to={'/me/profile?next=' + encodeURIComponent(here)}>프로필 쓰기</Link></div></Section>
      )}

      {(site.required_docs.length > 0 || site.required_course_ids.length > 0) && (
        <Section title={site.overseas ? '필요 서류 (해외)' : '준비할 것'}>
          <Card><div className="stack-sm">
            {site.required_docs.map((x) => <div key={x} className="small">· {x}</div>)}
            {site.required_docs.length > 0 && <div className="small muted">서류는 확정된 뒤 '내 현장'에서 올립니다.</div>}
            {site.required_course_ids.map((cid) => { const c = d.courses.find((x) => x.id === cid); return c ? <div key={cid} className="small">· 교육 수료 시 조건 충족: <Link className="link" to={`/courses/${cid}`}>{c.title}</Link></div> : null })}
          </div></Card>
        </Section>
      )}

      <Section title="회사 소개">
        <Card><div className="stack-sm">
          <div className="row wrap"><b>{companyLabel(company)}</b>{company?.verified === 'approved' && <Pill tone="ok">사업자 확인</Pill>}{company && <Pill>{company.kind}</Pill>}</div>
          {company?.verified === 'approved' && company.intro && <p className="sub small">{company.intro}</p>}
        </div></Card>
      </Section>

      <Section title="현장 평가" right={avg != null ? <span className="small sub"><b className="num">{avg}</b> / 5 · {d.reviews.length}건</span> : undefined}>
        {d.reviews.length === 0 ? <Empty title="아직 평가가 없습니다">이 현장에서 일한 사람만 평가를 남길 수 있습니다.</Empty> : (
          <Card><div className="w-list">
            {d.reviews.slice(0, 5).map((r) => (
              <div key={r.id} className="w-item" style={{ display: 'block' }}>
                <div className="row-between small"><b>익명 · <span className="num">{r.rating}</span>점</b><span className="muted">{timeAgo(r.created_at)}</span></div>
                <p className="sub small">{r.text}</p>
              </div>
            ))}
          </div></Card>
        )}
      </Section>

      <div className="row-between small muted" style={{ margin: '20px 0' }}>
        <span>조회 {site.views + 1}</span>
        <button type="button" className="link" onClick={() => (user ? setReportOpen(true) : nav('/login?next=' + encodeURIComponent(here)))}>이 현장 신고하기</button>
      </div>

      <div className="sticky-cta">{cta}</div>

      {applyOpen && profile && user && fit && (
        <ApplyModal open onClose={() => setApplyOpen(false)} site={site} profile={profile} user={user} ownerId={company?.owner_id ?? null} fit={fit.score} team={myTeam}
          previous={mine && mine.stage === 'withdrawn' ? mine : null}
          onDone={() => { setApplyOpen(false); toast('지원했습니다. 결과는 알림으로 알려드립니다.'); q.reload() }} />
      )}
      <Modal open={reportOpen} title="이 현장 신고하기" onClose={() => setReportOpen(false)}
        footer={<><Button variant="ghost" onClick={() => setReportOpen(false)}>닫기</Button><Button variant="danger" disabled={reportBusy} onClick={sendReport}>신고 보내기</Button></>}>
        <Field label="무엇이 문제인가요?" hint="허위 조건, 급여 미지급, 연락 두절 등. 신고자 정보는 기업에 알리지 않습니다.">
          <TextArea id="report-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예: 공고의 숙소 조건이 실제와 다릅니다" />
        </Field>
      </Modal>
    </div>
  )
}
