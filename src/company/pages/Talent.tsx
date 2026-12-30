// /biz/talent 인재풀: 열람권이 있으면 검색·제안, 없으면 구매 안내. 보낸 제안 목록.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { profileGrade } from '@/lib/grade'
import { maskName, PRODUCTS, productPrice, timeAgo, won, ymd } from '@/lib/format'
import { Button, Card, Check, Chip, ChipSelect, Empty, ErrorBox, Field, Input, Loading, Page, Pill, Section, Select, useToast } from '@/ui'
import { CLIENT_TAGS, GRADES, SECTORS, TOOLS, TRADES } from '@/types'
import type { Company, Grade, Sector, Trade, WorkerProfile } from '@/types'
import { availOf, byId, hasPass, nameOf, sendOffer } from '../lib'
import { CompanyGate } from '../parts/CompanyGate'
import { OfferModal } from '../parts/OfferModal'
import { TalentCard } from '../parts/TalentCard'

const OFFER: Record<string, [string, 'mute' | 'ok' | 'bad']> = { sent: ['답변 대기', 'mute'], accepted: ['수락', 'ok'], declined: ['거절', 'bad'] }

export function Talent() {
  return <CompanyGate>{(c) => <TalentIn company={c} />}</CompanyGate>
}

function TalentIn({ company }: { company: Company }) {
  const toast = useToast()
  const pass = hasPass(company)
  const [grade, setGrade] = useState<Grade | ''>('')
  const [trades, setTrades] = useState<Trade[]>([])
  const [sectors, setSectors] = useState<Sector[]>([])
  const [tools, setTools] = useState<string[]>([])
  const [overseas, setOverseas] = useState(false)
  const [availBy, setAvailBy] = useState('')
  const [client, setClient] = useState('')
  const [course, setCourse] = useState('')
  const [target, setTarget] = useState<WorkerProfile | null>(null)

  const q = useQuery(async () => {
    const [offers, sites] = await Promise.all([
      api.db.list('offers', { eq: { company_id: company.id }, order: { col: 'created_at', asc: false } }),
      api.db.list('sites', { eq: { company_id: company.id } }),
    ])
    // 열람권이 없으면 인재 목록을 읽지 않는다 (보낸 제안의 상대만 읽는다)
    const [profiles, courses, enrollments] = pass
      ? await Promise.all([api.db.list('worker_profiles', { eq: { open_to_offers: true } }), api.db.list('courses'), api.db.list('enrollments', { eq: { status: 'completed' } })])
      : [[], [], []] as [WorkerProfile[], never[], never[]]
    const ids = [...new Set([...profiles.map((p) => p.id), ...offers.map((o) => o.worker_id)])]
    const users = ids.length ? await api.db.list('users', { in: { col: 'id', values: ids } }) : []
    return { offers, sites, profiles, courses, enrollments, users: byId(users) }
  }, [company.id, pass])

  const results = useMemo(() => {
    if (!q.data) return []
    const done = new Set(q.data.enrollments.filter((e) => e.course_id === course).map((e) => e.worker_id))
    return q.data.profiles.filter((p) => {
      if (q.data!.users.get(p.id)?.status === 'blocked') return false
      if (grade && profileGrade(p) !== grade) return false
      if (trades.length && !trades.some((t) => p.trades.includes(t))) return false
      if (sectors.length && !sectors.some((s) => p.sectors.includes(s) || p.careers.some((c) => c.sector === s))) return false
      if (tools.length && !tools.every((t) => p.tools.some((x) => x.name === t))) return false
      if (overseas && !p.overseas_ok) return false
      if (availBy) { const a = availOf(p); if (a && a > availBy) return false }
      if (client && !p.careers.some((c) => c.client === client)) return false
      if (course && !done.has(p.id)) return false
      return true
    }).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
  }, [q.data, grade, trades, sectors, tools, overseas, availBy, client, course])

  if (q.loading && !q.data) return <Page title="인재풀"><Loading /></Page>
  if (q.error || !q.data) return <Page title="인재풀"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /></Page>
  const { offers, sites, users, courses } = q.data
  const openSites = sites.filter((s) => s.status === 'open')
  const siteMap = byId(sites)
  const active = !!(grade || trades.length || sectors.length || tools.length || overseas || availBy || client || course)
  const reset = () => { setGrade(''); setTrades([]); setSectors([]); setTools([]); setOverseas(false); setAvailBy(''); setClient(''); setCourse('') }

  return (
    <Page title="인재풀" sub={pass ? `열람권 ${ymd(company.talent_pass_until)} 까지 · 제안 받기를 켠 인력 ${q.data.profiles.length}명` : '검증된 BIM 인력을 검색하고 먼저 제안합니다.'}>
      {!pass ? (
        <Card className="stack" >
          <div id="pass-notice">
            <h2>인재풀 열람권이 필요합니다</h2>
            <p className="sub" style={{ marginTop: 6 }}>열람권이 있으면 등급·공종·툴·발주처 경험으로 인력을 검색하고, 지원을 기다리지 않고 먼저 현장을 제안할 수 있습니다.</p>
          </div>
          <ul className="stack-sm small sub" style={{ paddingLeft: 18 }}>
            <li>경력 증빙·교육 수료가 확인된 인력 우선 표시</li>
            <li>현장별 적합도 순 추천 (지원자 보드의 추천 인재 탭)</li>
            <li>이름과 연락처는 인력이 지원하고 픽한 뒤에 공개</li>
          </ul>
          <div className="row-between wrap">
            <span className="strong">{PRODUCTS.talent_pass.label} 30일 · {won(productPrice('talent_pass', 30))} <span className="muted small">VAT 별도</span></span>
            <Link to="/biz/billing?product=talent_pass" className="btn btn-primary btn-md">인재풀 열람권 구매</Link>
          </div>
        </Card>
      ) : (
        <>
          <Card className="b-filter">
            <div className="field"><span className="field-label">등급</span>
              <div className="chips"><Chip on={!grade} onClick={() => setGrade('')}>전체</Chip>{GRADES.map((g) => <Chip key={g} on={grade === g} onClick={() => setGrade(g)}>{g}</Chip>)}</div>
            </div>
            <div className="field"><span className="field-label">공종</span><ChipSelect options={TRADES} value={trades} onChange={setTrades} /></div>
            <div className="field"><span className="field-label">분야</span><ChipSelect options={SECTORS} value={sectors} onChange={setSectors} /></div>
            <div className="field"><span className="field-label">툴 (모두 사용 가능)</span><ChipSelect options={TOOLS as readonly string[]} value={tools} onChange={setTools} /></div>
            <div className="grid4">
              <Field label="발주처 경험"><Select id="tf-client" value={client} onChange={(e) => setClient(e.target.value)} options={[{ value: '', label: '전체' }, ...CLIENT_TAGS.map((c) => ({ value: c, label: (c.endsWith('현장') ? c : c + ' 현장') + ' 경험' }))]} /></Field>
              <Field label="수료 교육"><Select id="tf-course" value={course} onChange={(e) => setCourse(e.target.value)} options={[{ value: '', label: '전체' }, ...courses.map((c) => ({ value: c.id, label: c.title }))]} /></Field>
              <Field label="이 날짜까지 투입 가능"><Input id="tf-avail" type="date" value={availBy} onChange={(e) => setAvailBy(e.target.value)} /></Field>
              <div className="row" style={{ alignItems: 'flex-end', paddingBottom: 10 }}><Check label="해외 근무 가능" checked={overseas} onChange={setOverseas} /></div>
            </div>
          </Card>

          <Section title={`검색 결과 ${results.length}명`} right={active ? <Button variant="text" size="sm" onClick={reset}>조건 지우기</Button> : undefined}>
            {results.length === 0 ? <Empty title="조건에 맞는 인력이 없습니다">조건을 줄여 보세요. 툴은 고른 것을 모두 쓰는 사람만 나옵니다.</Empty> : (
              <div className="b-talent-grid">
                {results.slice(0, 60).map((p) => {
                  const sent = offers.filter((o) => o.worker_id === p.id)
                  return (
                    <TalentCard key={p.id} profile={p} name={nameOf(users, p.id)}
                      action={<>
                        {sent.length > 0 && <span className="muted small">제안 {sent.length}건 보냄</span>}
                        <Button size="sm" onClick={() => setTarget(p)}>제안 보내기</Button>
                      </>} />
                  )
                })}
              </div>
            )}
          </Section>
        </>
      )}

      <Section title="보낸 제안" right={<span className="muted small">{offers.length}건</span>}>
        {offers.length === 0 ? <Empty title="보낸 제안이 없습니다">{pass ? '검색 결과에서 제안을 보내 보세요.' : '열람권을 구매하면 제안을 보낼 수 있습니다.'}</Empty> : (
          <Card pad={false}>
            {offers.map((o) => (
              <div key={o.id} className="b-list-row">
                <span className="grow"><b>{maskName(nameOf(users, o.worker_id))}</b> <span className="muted small">· {siteMap.get(o.site_id)?.title ?? '삭제된 현장'}</span></span>
                <span className="row"><Pill tone={OFFER[o.status][1]}>{OFFER[o.status][0]}</Pill><span className="muted small">{timeAgo(o.created_at)}</span></span>
              </div>
            ))}
          </Card>
        )}
      </Section>

      <OfferModal open={!!target} who={target ? maskName(nameOf(users, target.id)) : ''} sites={openSites} onClose={() => setTarget(null)}
        onSend={async (site, msg) => {
          if (!target) return
          if (offers.some((o) => o.worker_id === target.id && o.site_id === site.id)) { toast('이 인력에게 같은 현장을 이미 제안했습니다. 다른 현장을 골라 주세요.', 'bad'); return }
          try { await sendOffer(company, site, target.id, msg); toast('제안을 보냈습니다.'); setTarget(null); q.reload() }
          catch (e) { toast((e as Error).message || '제안을 보내지 못했습니다. 다시 시도해 주세요.', 'bad') }
        }} />
    </Page>
  )
}
