// 현장 찾기 (공개 첫 화면)
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { CLIENT_TAGS, GRADES, SECTORS, TRADES, type Grade, type Sector, type Trade, type Site } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { computeFit } from '@/lib/fit'
import { adActive, monthsSpan, payRange } from '@/lib/format'
import emptyArt from '@/assets/empty-v8.webp'
import { Button, Chip, ChipSelect, Empty, ErrorBox, Input, Loading, Modal, Pill, Section, Select } from '@/ui'
import { SiteCard } from '../parts/SiteCard'
import { companyLabel, seatsLeft } from '../parts/data'
import { UPCOMING } from '../parts/upcoming'

type Sort = 'fit' | 'new' | 'pay' | 'deadline'
interface Filters { q: string; sectors: Sector[]; trades: Trade[]; domestic: boolean; overseas: boolean; housing: boolean; grades: Grade[]; clients: string[]; sort: Sort }
const INIT: Filters = { q: '', sectors: [], trades: [], domestic: false, overseas: false, housing: false, grades: [], clients: [], sort: 'fit' }
let saved: Filters = INIT // 상세에서 돌아왔을 때 고른 조건을 유지

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
const maxPay = (s: Site) => Math.max(0, ...s.positions.map((p) => p.pay))

export function Home() {
  const { user } = useAuth()
  const isWorker = user?.role === 'worker'
  const [f, setF0] = useState<Filters>(saved)
  const setF = (patch: Partial<Filters>) => setF0((x) => (saved = { ...x, ...patch }))
  const [sheet, setSheet] = useState(false)

  const q = useQuery(async () => {
    const [sites, companies, confirmed, courses] = await Promise.all([
      api.db.list('sites', { eq: { status: 'open' } }),
      api.db.list('companies'),
      api.db.list('applications', { eq: { stage: 'confirmed' } }),
      api.db.list('courses'),
    ])
    const [profile, enrollments] = isWorker && user
      ? await Promise.all([api.db.get('worker_profiles', user.id), api.db.list('enrollments', { eq: { worker_id: user.id } })])
      : [null, []]
    return { sites, companies, confirmed, courses, profile, enrollments }
  }, [user?.id])

  const d = q.data
  const fits = useMemo(() => {
    const m = new Map<string, number>()
    if (d?.profile) for (const s of d.sites) m.set(s.id, computeFit(d.profile, s, { enrollments: d.enrollments, courses: d.courses }).score)
    return m
  }, [d])
  const coName = useMemo(() => new Map((d?.companies ?? []).map((c) => [c.id, companyLabel(c)])), [d])

  const list = useMemo(() => {
    if (!d) return []
    const kw = f.q.trim().toLowerCase()
    const rows = d.sites.filter((s) => {
      if (kw && ![s.title, s.region, s.country, s.sector, s.client_tag, coName.get(s.company_id) ?? '', ...s.tools, ...s.trades].join(' ').toLowerCase().includes(kw)) return false
      if (f.sectors.length && !f.sectors.includes(s.sector)) return false
      if (f.trades.length && !s.trades.some((t) => f.trades.includes(t))) return false
      if (f.domestic !== f.overseas && s.overseas !== f.overseas) return false
      if (f.housing && s.benefits.housing === 'none') return false
      if (f.grades.length && !s.positions.some((p) => f.grades.includes(p.grade))) return false
      if (f.clients.length && !f.clients.some((c) => s.preferred_clients.includes(c) || s.client_tag === c)) return false
      return true
    })
    const by: Record<Sort, (a: Site, b: Site) => number> = {
      fit: (a, b) => (fits.size ? (fits.get(b.id) ?? 0) - (fits.get(a.id) ?? 0) : b.views - a.views) || b.created_at.localeCompare(a.created_at),
      new: (a, b) => b.created_at.localeCompare(a.created_at),
      pay: (a, b) => maxPay(b) - maxPay(a),
      deadline: (a, b) => a.deadline.localeCompare(b.deadline),
    }
    rows.sort(by[f.sort])
    const pinned = (s: Site) => adActive(s) && s.ad_tier === 'top'
    return [...rows.filter(pinned), ...rows.filter((s) => !pinned(s))]
  }, [d, f, fits, coName])

  // 준비 중 현장: 검색어·국내/해외·분야·Scan to BIM 공종 조건만 따른다 (급여·등급 정보가 아직 없다)
  const soon = useMemo(() => {
    const kw = f.q.trim().toLowerCase()
    const scanOnly = f.trades.length > 0 && f.trades.every((t) => t === 'Scan to BIM')
    if (f.housing || f.grades.length || f.clients.length || (f.trades.length && !scanOnly)) return []
    return UPCOMING.filter((u) => {
      if (kw && ![u.title, u.region, u.country, u.sector, u.scan ? 'scan to bim 스캔' : ''].join(' ').toLowerCase().includes(kw)) return false
      if (f.sectors.length && !f.sectors.includes(u.sector)) return false
      if (f.domestic !== f.overseas && u.overseas !== f.overseas) return false
      if (scanOnly && !u.scan) return false
      return true
    })
  }, [f])

  const banners = (d?.sites ?? []).filter((s) => adActive(s) && s.ad_tier === 'banner').slice(0, 2)
  const moreCount = f.trades.length + f.grades.length + f.clients.filter((c) => c !== '삼성' && c !== 'SK').length
  const anyFilter = !!(f.q || f.sectors.length || f.trades.length || f.domestic || f.overseas || f.housing || f.grades.length || f.clients.length)

  return (
    <div className="page">
      <p className="w-hello">
        {isWorker && user ? <>하이, {user.name} 님. <em>다음 현장</em> 고르러 오셨죠?</> : <>하이, 빔! 방 고르듯 <em>현장</em>을 고르세요.</>}
      </p>
      <div className="w-search">
        <Input id="site-search" type="search" placeholder="지역, 툴, 공종으로 찾기 (예: 청주 Revit)" value={f.q} onChange={(e) => setF({ q: e.target.value })} aria-label="현장 검색" />
      </div>
      <div className="chips chips-scroll" aria-label="필터">
        <Chip on={moreCount > 0} onClick={() => setSheet(true)}>필터{moreCount > 0 ? ` ${moreCount}` : ' +'}</Chip>
        <Chip on={f.domestic} onClick={() => setF({ domestic: !f.domestic })}>국내</Chip>
        <Chip on={f.overseas} onClick={() => setF({ overseas: !f.overseas })}>해외</Chip>
        <Chip on={f.housing} onClick={() => setF({ housing: !f.housing })}>숙소 제공</Chip>
        <span className="w-chipsep" />
        {SECTORS.map((s) => <Chip key={s} on={f.sectors.includes(s)} onClick={() => setF({ sectors: toggle(f.sectors, s) })}>{s}</Chip>)}
        <span className="w-chipsep" />
        {['삼성', 'SK'].map((c) => <Chip key={c} on={f.clients.includes(c)} onClick={() => setF({ clients: toggle(f.clients, c) })}>{c} 현장 경험 우대</Chip>)}
      </div>

      {q.loading && !d ? <Loading /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : (
        <>
          <div className="w-toolbar">
            <div className="small sub"><b className="num">{list.length}</b>개 현장{anyFilter && <> · <button type="button" className="link" onClick={() => setF({ ...INIT, sort: f.sort })}>조건 지우기</button></>}</div>
            <Select id="site-sort" aria-label="정렬" value={f.sort} onChange={(e) => setF({ sort: e.target.value as Sort })}
              options={[{ value: 'fit', label: fits.size ? '추천순 (적합도)' : '추천순' }, { value: 'new', label: '최신순' }, { value: 'pay', label: '급여순' }, { value: 'deadline', label: '마감순' }]} />
          </div>

          {banners.length > 0 && !anyFilter && (
            <div className={'w-banners' + (banners.length === 1 ? ' one' : '')}>
              {banners.map((s) => (
                <Link key={s.id} to={`/sites/${s.id}`} className="w-banner">
                  <span className="w-adtag">광고</span>
                  <div className="w-banner-title">{s.title}</div>
                  <div className="w-banner-meta">{coName.get(s.company_id)} · {s.region} · {monthsSpan(s.start_date, s.end_date)}개월 · <span className="w-banner-pay">{payRange(s)}</span></div>
                </Link>
              ))}
            </div>
          )}

          {!anyFilter && (
            <Link to="/scan" className="w-scanlink card-hover">
              <span><b>Scan to BIM</b><span className="small sub">오래된 공장 개선, 공장 디지털 전환, 주기 스캔 공정 기록</span></span>
              <span className="link small" style={{ flexShrink: 0 }}>서비스 보기</span>
            </Link>
          )}

          {isWorker && d && !d.profile && (
            <div className="box box-beam row-between" style={{ marginBottom: 14 }}>
              <span className="small">프로필을 채우면 나와 맞는 현장을 먼저 보여드립니다.</span>
              <Link to="/me/profile" className="link small" style={{ flexShrink: 0 }}>3분이면 끝</Link>
            </div>
          )}

          {list.length === 0 ? (
            <Empty art={emptyArt} title="조건에 맞는 현장이 없습니다">{anyFilter ? <Button variant="text" onClick={() => setF({ ...INIT, sort: f.sort })}>조건 지우고 전체 보기</Button> : '새 현장이 올라오면 여기에 보입니다.'}</Empty>
          ) : (
            <div className="site-grid">
              {list.map((s) => <SiteCard key={s.id} site={s} company={coName.get(s.company_id) ?? '확인 중인 기업'} left={seatsLeft(s, d!.confirmed)} fit={fits.get(s.id) ?? null} />)}
            </div>
          )}

          {soon.length > 0 && (
            <Section title={<>준비 중인 현장 <span className="small muted num">{soon.length}</span></>}
              right={<span className="small muted">아직 지원을 받지 않습니다</span>}>
              <div className="site-grid">
                {soon.map((u) => (
                  <div key={u.id} className="w-soon">
                    <div className="w-soon-top">
                      <Pill tone="warn">준비 중</Pill>
                      <Pill tone="mute">{u.sector}</Pill>
                      {u.overseas && <Pill tone="blue">해외 · {u.country}</Pill>}
                      {u.scan && <Pill tone="beam">Scan to BIM</Pill>}
                    </div>
                    <div className="w-soon-title">{u.title}</div>
                    <div className="site-meta">{u.overseas ? `${u.country} ${u.region}` : u.region} · 모집 조건은 열릴 때 공개</div>
                  </div>
                ))}
              </div>
              <p className="small muted" style={{ marginTop: 10 }}>
                {isWorker ? <>프로필을 채워 두면 현장이 열릴 때 조건이 맞는 분께 먼저 알립니다. <Link to="/me/profile" className="link">프로필 채우기</Link></>
                  : <>가입하고 프로필을 올려 두면 현장이 열릴 때 먼저 알립니다. <Link to="/signup" className="link">30초 가입</Link></>}
              </p>
            </Section>
          )}
        </>
      )}

      <Modal open={sheet} title="필터" onClose={() => setSheet(false)}
        footer={<><Button variant="ghost" onClick={() => setF({ trades: [], grades: [], clients: [] })}>초기화</Button><Button onClick={() => setSheet(false)}>{list.length}개 현장 보기</Button></>}>
        <div className="stack-lg">
          <div className="stack-sm"><b className="small">공종</b><ChipSelect options={TRADES} value={f.trades} onChange={(v) => setF({ trades: v })} /></div>
          <div className="stack-sm"><b className="small">모집 등급</b><ChipSelect options={GRADES} value={f.grades} onChange={(v) => setF({ grades: v })} /></div>
          <div className="stack-sm"><b className="small">현장 경험 우대</b><ChipSelect options={CLIENT_TAGS} value={f.clients as (typeof CLIENT_TAGS)[number][]} onChange={(v) => setF({ clients: v })} /><span className="small muted">해당 발주처 현장 경험자를 우대하는 현장만 봅니다.</span></div>
        </div>
      </Modal>
    </div>
  )
}
