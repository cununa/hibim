// 교육 (공개): 더널리 과정 목록 · 상세 · 신청
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '@/api'
import type { Course, Enrollment, Site } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { won, ymd } from '@/lib/format'
import { Button, Card, Empty, ErrorBox, KV, Loading, Page, Pill, Section, useToast } from '@/ui'
import { SiteCard } from '../parts/SiteCard'
import { companyLabel, errMsg, notifyAdmins } from '../parts/data'

const live = (e: Enrollment | undefined) => !!e && e.status !== 'cancelled'
const relatedSites = (c: Course, sites: Site[]) => sites.filter((s) => s.required_course_ids.includes(c.id) || s.tools.some((t) => c.skills.includes(t)))
const EnrollPill = ({ e }: { e: Enrollment }) => (e.status === 'completed' ? <Pill tone="ok">수료</Pill> : <Pill tone="blue">신청함</Pill>)

export function Courses() {
  const { user } = useAuth()
  const isWorker = user?.role === 'worker'
  const q = useQuery(async () => {
    const [courses, sites, mine] = await Promise.all([
      api.db.list('courses'), api.db.list('sites', { eq: { status: 'open' } }),
      isWorker && user ? api.db.list('enrollments', { eq: { worker_id: user.id } }) : Promise.resolve([] as Enrollment[]),
    ])
    return { courses, sites, mine }
  }, [user?.id])

  if (q.loading && !q.data) return <Page title="교육"><Loading /></Page>
  if (q.error || !q.data) return <Page title="교육"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /></Page>
  const d = q.data
  const myOf = (id: string) => d.mine.find((e) => e.course_id === id && e.status !== 'cancelled')
  const myCourses = d.courses.filter((c) => myOf(c.id))
  const open = d.courses.filter((c) => c.status === 'open').sort((a, b) => (a.next_date ?? '9').localeCompare(b.next_date ?? '9'))

  return (
    <Page title="교육" sub="조건 하나가 모자랄 때, 수료하면 표지가 붙고 지원할 수 있는 현장이 늘어납니다.">
      {myCourses.length > 0 && (
        <Section title="내 수강 현황">
          <Card><div className="w-list">
            {myCourses.map((c) => (
              <Link key={c.id} to={`/courses/${c.id}`} className="w-item">
                <div className="grow"><b className="small">{c.title}</b><div className="small muted">{c.next_date ? ymd(c.next_date) + ' · ' : ''}{c.format} · {c.duration}</div></div>
                <EnrollPill e={myOf(c.id)!} />
              </Link>
            ))}
          </div></Card>
        </Section>
      )}
      <Section title="신청할 수 있는 과정">
        {open.length === 0 ? <Empty title="지금 열린 과정이 없습니다">새 과정이 열리면 여기에 올라옵니다.</Empty> : (
          <div className="grid2">
            {open.map((c) => {
              const n = relatedSites(c, d.sites).length
              return (
                <Link key={c.id} to={`/courses/${c.id}`} className="card card-pad card-hover stack-sm">
                  <div className="row-between"><span className="small sub">{c.provider} · {c.format} · {c.duration}</span>{myOf(c.id) && <EnrollPill e={myOf(c.id)!} />}</div>
                  <div className="site-title">{c.title}</div>
                  <p className="small sub">{c.summary}</p>
                  <div className="tags">{c.skills.map((s) => <span key={s} className="tag">{s} 수료 표지</span>)}{n > 0 && <span className="tag tag-blue">관련 현장 {n}곳</span>}</div>
                  <div className="site-foot"><div className="site-pay">{c.price > 0 ? won(c.price) : '무료'}</div><div className="site-left">{c.next_date ? ymd(c.next_date) + ' 개강' : '일정 협의'}</div></div>
                </Link>
              )
            })}
          </div>
        )}
      </Section>
    </Page>
  )
}

export function CourseDetail() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const isWorker = user?.role === 'worker'
  const [busy, setBusy] = useState(false)
  const q = useQuery(async () => {
    const course = await api.db.get('courses', id)
    if (!course) return null
    const [sites, companies, all, confirmed] = await Promise.all([
      api.db.list('sites', { eq: { status: 'open' } }), api.db.list('companies'), api.db.list('enrollments', { eq: { course_id: id } }), api.db.list('applications', { eq: { stage: 'confirmed' } }),
    ])
    return { course, sites: relatedSites(course, sites), companies: new Map(companies.map((c) => [c.id, c])), all, confirmed }
  }, [id, user?.id])

  if (q.loading && !q.data) return <div className="page page-narrow"><Loading /></div>
  if (q.error) return <div className="page page-narrow"><ErrorBox message={q.error} onRetry={q.reload} /></div>
  const d = q.data
  if (!d) return <div className="page page-narrow"><Empty title="과정을 찾을 수 없습니다"><Link className="link" to="/courses">교육 목록으로</Link></Empty></div>
  const c = d.course
  const mine = user ? d.all.filter((e) => e.worker_id === user.id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] : undefined
  const taken = d.all.filter((e) => e.status !== 'cancelled').length
  const seats = Math.max(0, c.seats - taken)
  const here = `/courses/${c.id}`

  async function enroll() {
    if (!user) return nav('/login?next=' + encodeURIComponent(here))
    setBusy(true)
    try {
      if (mine) await api.db.update('enrollments', mine.id, { status: 'enrolled', completed_at: null })
      else await api.db.insert('enrollments', { course_id: c.id, worker_id: user.id, status: 'enrolled', completed_at: null })
      await notifyAdmins('교육 신청', `${user.name} 님이 "${c.title}" 과정을 신청했습니다.`, '/admin/courses')
      toast('신청했습니다. 결제와 일정은 더널리에서 안내합니다.'); q.reload()
    } catch (e) { toast(errMsg(e, '신청하지 못했습니다. 다시 시도해 주세요.'), 'bad') } finally { setBusy(false) }
  }
  async function cancel() {
    if (!mine) return
    setBusy(true)
    try { await api.db.update('enrollments', mine.id, { status: 'cancelled' }); toast('신청을 취소했습니다.'); q.reload() }
    catch (e) { toast(errMsg(e, '취소하지 못했습니다. 다시 시도해 주세요.'), 'bad') } finally { setBusy(false) }
  }

  let cta: JSX.Element
  if (mine?.status === 'completed') cta = <><div className="w-cta-info"><b>수료했습니다</b>{mine.completed_at ? ymd(mine.completed_at) + ' · ' : ''}프로필에 표지가 붙습니다</div><Button variant="dark" onClick={() => nav('/')}>현장 찾기</Button></>
  else if (live(mine)) cta = <><div className="w-cta-info"><b>신청했습니다</b>결제와 일정은 더널리에서 안내합니다</div><Button variant="ghost" disabled={busy} onClick={cancel}>신청 취소</Button></>
  else if (c.status !== 'open') cta = <><div className="w-cta-info"><b>{c.price > 0 ? won(c.price) : '무료'}</b>신청이 마감된 과정입니다</div><Button disabled>마감</Button></>
  else if (user && !isWorker) cta = <><div className="w-cta-info"><b>{c.price > 0 ? won(c.price) : '무료'}</b>교육 신청은 인력 계정으로만 할 수 있습니다</div><Button disabled>신청</Button></>
  else if (seats === 0) cta = <><div className="w-cta-info"><b>{c.price > 0 ? won(c.price) : '무료'}</b>자리가 모두 찼습니다</div><Button disabled>마감</Button></>
  else cta = <><div className="w-cta-info"><b>{c.price > 0 ? won(c.price) : '무료'}</b>{seats}자리 남음 · 결제는 신청 후 안내</div><Button size="lg" disabled={busy} onClick={enroll}>교육 신청</Button></>

  return (
    <div className="page page-narrow">
      <div className="stack-sm">
        <div className="small sub">{c.provider} 교육</div>
        <h1>{c.title}</h1>
        <p className="sub" style={{ whiteSpace: 'pre-wrap' }}>{c.summary}</p>
      </div>
      <Section title="과정 정보">
        <Card><KV items={[
          ['방식', c.format], ['기간', c.duration], ['다음 일정', c.next_date ? ymd(c.next_date) : '협의'], ['정원', `${c.seats}명 (남은 자리 ${seats})`], ['수강료', c.price > 0 ? won(c.price) : '무료'],
        ]} />
          <div className="divider" />
          <p className="small muted">하이빔에서는 결제하지 않습니다. 신청하면 더널리에서 결제와 일정을 안내합니다.</p>
          {c.external_url && <a className="link small" href={c.external_url} target="_blank" rel="noopener noreferrer">더널리에서 과정 자세히 보기 (새 창)</a>}
        </Card>
      </Section>
      <Section title="수료하면 붙는 표지">
        <Card><div className="stack-sm">
          <div className="tags">{c.skills.map((s) => <span key={s} className="tag">{s} 수료</span>)}</div>
          <p className="small sub">운영자가 수료를 확인하면 프로필에 표지가 붙고, 해당 툴 조건이 충족된 것으로 계산됩니다.</p>
        </div></Card>
      </Section>
      <Section title="이 교육이 조건인 현장" right={<span className="small muted">{d.sites.length}곳</span>}>
        {d.sites.length === 0 ? <Empty title="지금 모집 중인 관련 현장이 없습니다" /> : (
          <div className="grid2">{d.sites.slice(0, 6).map((s) => <SiteCard key={s.id} site={s} company={companyLabel(d.companies.get(s.company_id))} left={Math.max(0, s.positions.reduce((n, p) => n + p.headcount, 0) - d.confirmed.filter((a) => a.site_id === s.id).length)} />)}</div>
        )}
      </Section>
      <div style={{ height: 16 }} />
      <div className="sticky-cta">{cta}</div>
    </div>
  )
}
