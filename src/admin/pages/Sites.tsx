// /admin/sites 공고 심사
import { useEffect, useState } from 'react'
import { api } from '@/api'
import type { AdTier, Company, Site, SiteStatus } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { adActive, dday, pay, payRange, today, totalHeadcount, ymd } from '@/lib/format'
import { BenefitTags, Button, Empty, Field, Input, KV, Modal, Page, Pill, Select, Table, Tabs, type Tone } from '@/ui'
import { QueryState, ReasonModal, addDays, byId, median, useAct, useIdParam, useTabParam } from '../parts/common'

const TABS = ['review', 'open', 'closed', 'rejected', 'draft'] as const
const LABEL: Record<SiteStatus, string> = { review: '심사 대기', open: '게시 중', closed: '마감', rejected: '반려', draft: '임시' }
const TONE: Record<SiteStatus, Tone> = { review: 'warn', open: 'ok', closed: 'mute', rejected: 'bad', draft: 'mute' }
export const AD_LABEL: Record<AdTier, string> = { none: '광고 없음', badge: '추천 배지', top: '상단 고정', banner: '메인 배너' }

/** 심사 점검: 사람이 확인해야 할 점을 문장으로 돌려준다 */
export function checkSite(site: Site, all: Site[]): string[] {
  const out: string[] = []
  const miss: string[] = []
  if (!site.title.trim()) miss.push('제목')
  if (!site.region.trim()) miss.push('지역')
  if (!site.start_date || !site.end_date) miss.push('근무 기간')
  if (!site.work_pattern.trim()) miss.push('근무 형태')
  if (!site.trades.length) miss.push('공종')
  if (!site.positions.length) miss.push('포지션')
  if (site.positions.some((p) => !p.pay || !p.headcount)) miss.push('포지션의 급여·인원')
  if (!site.pay_day.trim()) miss.push('급여일')
  if (!site.description.trim()) miss.push('설명')
  if (!site.deadline) miss.push('마감일')
  if (miss.length) out.push('필수 값 누락: ' + miss.join(', '))
  if (site.start_date && site.end_date && site.end_date < site.start_date) out.push('종료일이 시작일보다 빠릅니다')
  if (site.deadline && site.deadline < today()) out.push(`마감일(${ymd(site.deadline)})이 이미 지났습니다`)
  if ([site.title, site.description, site.work_pattern, site.benefits.housing_note].some((t) => t.includes('파견'))) out.push('금지 표현 "파견"이 들어 있습니다 — "기술용역" 또는 "근로계약"으로 고치게 하세요')
  const peers = all.filter((s) => s.status === 'open' && s.id !== site.id && s.sector === site.sector)
  for (const p of site.positions) {
    const m = median(peers.flatMap((s) => s.positions.filter((x) => x.grade === p.grade).map((x) => x.pay)))
    if (m && p.pay && p.pay < m * 0.8) out.push(`${p.grade} 급여 ${pay(p.pay)}이 ${site.sector} ${p.grade} 시세 중앙값(${pay(m)})보다 ${Math.round((1 - p.pay / m) * 100)}% 낮습니다`)
  }
  return out
}

async function load() {
  const [sites, companies, apps] = await Promise.all([api.db.list('sites', { order: { col: 'created_at', asc: false } }), api.db.list('companies'), api.db.list('applications')])
  return { sites, companies, apps }
}

export default function Sites() {
  const q = useQuery(load)
  const [tab, setTab] = useTabParam(TABS, 'review')
  const [openId, setOpenId] = useIdParam()
  const { busy, act } = useAct()
  const [rejecting, setRejecting] = useState<Site | null>(null)
  const d = q.data
  const current = d?.sites.find((s) => s.id === openId) ?? null
  const coMap = byId(d?.companies ?? [])
  const ownerOf = (s: Site) => coMap.get(s.company_id)?.owner_id

  const tell = async (s: Site, title: string, body: string) => { const o = ownerOf(s); if (o) await notify(o, title, body, `/biz/sites/${s.id}`) }
  const approve = (s: Site) => act(async () => {
    await api.db.update('sites', s.id, { status: 'open', reject_reason: null })
    await tell(s, '공고가 게시되었습니다', `"${s.title}" 심사를 통과해 인력에게 보입니다.`)
    setOpenId(null); q.reload()
  }, '승인했습니다. 지금부터 인력에게 보입니다')
  const reject = (s: Site, reason: string) => act(async () => {
    await api.db.update('sites', s.id, { status: 'rejected', reject_reason: reason })
    await tell(s, '공고가 반려되었습니다', `"${s.title}" — 사유: ${reason}. 고친 뒤 다시 심사를 요청해 주세요.`)
    setRejecting(null); setOpenId(null); q.reload()
  }, '반려했습니다')
  const close = (s: Site) => act(async () => {
    await api.db.update('sites', s.id, { status: 'closed' })
    await tell(s, '공고가 운영자에 의해 마감되었습니다', `"${s.title}" 은 더 이상 지원을 받지 않습니다. 문의는 고객센터로 주세요.`)
    q.reload()
  }, '마감했습니다')
  const saveAd = (s: Site, tier: AdTier, until: string | null) => act(async () => {
    await api.db.update('sites', s.id, { ad_tier: tier, ad_until: tier === 'none' ? null : until })
    q.reload()
  }, tier === 'none' ? '광고를 내렸습니다' : `${AD_LABEL[tier]} · ${ymd(until)}까지로 설정했습니다`)

  let body = null
  if (d) {
    const rows = d.sites.filter((s) => s.status === tab)
    body = (
      <>
        <Tabs tabs={TABS.map((k) => ({ key: k, label: LABEL[k], count: d.sites.filter((s) => s.status === k).length }))} value={tab} onChange={setTab} />
        {rows.length === 0 ? <Empty title={tab === 'review' ? '심사를 기다리는 공고가 없습니다' : `${LABEL[tab]} 공고가 없습니다`} /> : (
          <Table head={['현장', '기업', '분야 · 지역', '급여', '인원', '마감', tab === 'review' ? '점검' : '지원', '광고', '']}>
            {rows.map((s) => {
              const checks = checkSite(s, d.sites)
              const co = coMap.get(s.company_id)
              return (
                <tr key={s.id}>
                  <td><button type="button" className="a-title" onClick={() => setOpenId(s.id)}>{s.title || '(제목 없음)'}</button>{s.status === 'rejected' && s.reject_reason && <div className="a-sub">반려: {s.reject_reason}</div>}</td>
                  <td>{co?.name ?? '-'}{co && co.verified !== 'approved' && <> <Pill tone="warn">미승인 기업</Pill></>}</td>
                  <td className="a-nowrap">{s.sector} · {s.region || '-'}</td>
                  <td className="num a-nowrap">{payRange(s)}</td>
                  <td className="num">{totalHeadcount(s)}</td>
                  <td className="num a-nowrap">{s.deadline ? dday(s.deadline) : '-'}</td>
                  <td>{tab === 'review' ? (checks.length ? <Pill tone="warn">확인 {checks.length}</Pill> : <Pill tone="ok">이상 없음</Pill>) : <span className="num">{d.apps.filter((a) => a.site_id === s.id).length}</span>}</td>
                  <td className="a-nowrap">{adActive(s) ? <Pill tone="beam">{AD_LABEL[s.ad_tier]}</Pill> : <span className="muted">-</span>}</td>
                  <td><div className="a-acts">
                    {s.status === 'review' && <Button size="sm" disabled={busy} onClick={() => approve(s)}>승인</Button>}
                    {s.status === 'review' && <Button size="sm" variant="danger" disabled={busy} onClick={() => setRejecting(s)}>반려</Button>}
                    {s.status === 'open' && <Button size="sm" variant="danger" disabled={busy} onClick={() => { if (confirm(`"${s.title}" 을 지금 마감할까요? 기업에 알림이 갑니다.`)) void close(s) }}>강제 마감</Button>}
                    <Button size="sm" variant="ghost" onClick={() => setOpenId(s.id)}>상세</Button>
                  </div></td>
                </tr>
              )
            })}
          </Table>
        )}
        {current && <Detail s={current} company={coMap.get(current.company_id) ?? null} checks={checkSite(current, d.sites)} busy={busy}
          onClose={() => setOpenId(null)} onApprove={() => approve(current)} onReject={() => setRejecting(current)}
          onCloseSite={() => { if (confirm('지금 마감할까요? 기업에 알림이 갑니다.')) void close(current) }} onAd={(t, u) => saveAd(current, t, u)} />}
        <ReasonModal open={!!rejecting} title="공고 반려" label="반려 사유" confirmLabel="반려하고 알리기" placeholder="예: 급여 조건이 포지션마다 빠져 있습니다."
          onClose={() => setRejecting(null)} onSubmit={(r) => reject(rejecting!, r)} />
      </>
    )
  }
  return <Page title="공고 심사" sub="점검 표시를 확인하고 승인하면 바로 인력 화면에 게시됩니다."><QueryState q={q}>{body}</QueryState></Page>
}

const HOUSING = { none: '없음', single_room: '1인 1실', shared: '공동 숙소', hotel: '호텔' } as const
const MEALS = { none: '없음', allowance: '식대 지급', one: '중식 제공', three: '3끼 제공' } as const

function Detail({ s, company, checks, busy, onClose, onApprove, onReject, onCloseSite, onAd }: {
  s: Site; company: Company | null; checks: string[]; busy: boolean
  onClose: () => void; onApprove: () => void; onReject: () => void; onCloseSite: () => void; onAd: (tier: AdTier, until: string | null) => void
}) {
  const [tier, setTier] = useState<AdTier>(s.ad_tier)
  const [until, setUntil] = useState(s.ad_until ?? '')
  useEffect(() => { setTier(s.ad_tier); setUntil(s.ad_until ?? '') }, [s.id, s.ad_tier, s.ad_until])
  const dirty = tier !== s.ad_tier || (tier !== 'none' && until !== (s.ad_until ?? ''))
  return (
    <Modal open wide title={<>{s.title || '(제목 없음)'} <Pill tone={TONE[s.status]}>{LABEL[s.status]}</Pill></>} onClose={onClose} footer={
      <>
        <Button variant="ghost" onClick={onClose}>닫기</Button>
        {s.status === 'open' && <Button variant="danger" disabled={busy} onClick={onCloseSite}>강제 마감</Button>}
        {(s.status === 'review' || s.status === 'open') && <Button variant="danger" disabled={busy} onClick={onReject}>반려</Button>}
        {(s.status === 'review' || s.status === 'rejected' || s.status === 'closed') && <Button disabled={busy} onClick={onApprove}>{s.status === 'review' ? '승인하고 게시' : '다시 게시'}</Button>}
      </>
    }>
      <div className="a-detail">
        <div>
          <h4>점검</h4>
          {checks.length ? <ul className="a-warnlist">{checks.map((c) => <li key={c}>{c}</li>)}</ul> : <div className="a-oklist">자동 점검에서 걸린 항목이 없습니다.</div>}
          {s.reject_reason && <div className="errorbox" style={{ marginTop: 6 }}>반려 사유: {s.reject_reason}</div>}
        </div>
        <KV items={[
          ['기업', <>{company?.name ?? '-'} {company && company.verified !== 'approved' && <Pill tone="warn">미승인</Pill>}</>],
          ['분야 · 공종', `${s.sector} · ${s.trades.join(', ') || '-'}`],
          ['사용 툴', s.tools.join(', ') || '-'],
          ['위치', `${s.country} ${s.region}${s.overseas ? ' (해외)' : ''}`],
          ['기간', `${ymd(s.start_date)} – ${ymd(s.end_date)}`],
          ['근무 형태', s.work_pattern || '-'],
          ['급여일', s.pay_day || '-'],
          ['발주처 키워드 · 우대', `${s.client_tag || '-'} · ${s.preferred_clients.join(', ') || '없음'}`],
          ['지원 마감', s.deadline ? `${ymd(s.deadline)} (${dday(s.deadline)})` : '-'],
          ['조회', s.views + '회'],
        ]} />
        <div>
          <h4>포지션</h4>
          <div className="a-table-sm">
            <Table head={['등급', '인원', '급여(숙소 제공)', '숙소 자체 마련', '총 경력', 'BIM 경력']}>
              {s.positions.map((p, i) => (
                <tr key={i}><td className="strong">{p.grade}</td><td className="num">{p.headcount}명</td><td className="num">{pay(p.pay)}</td><td className="num">{p.pay_no_housing ? pay(p.pay_no_housing) : '-'}</td><td className="num">{p.min_total_years}년 이상</td><td className="num">{p.min_bim_years}년 이상</td></tr>
              ))}
              {s.positions.length === 0 && <tr><td colSpan={6} className="muted">포지션이 없습니다</td></tr>}
            </Table>
          </div>
        </div>
        <div>
          <h4>지원 조건</h4>
          <BenefitTags benefits={s.benefits} />
          <p className="small sub" style={{ marginTop: 6 }}>숙소: {HOUSING[s.benefits.housing]}{s.benefits.housing_note && ` (${s.benefits.housing_note})`} · 식사: {MEALS[s.benefits.meals]}{s.benefits.meal_note && ` (${s.benefits.meal_note})`}</p>
          {s.required_docs.length > 0 && <p className="small sub">필요 서류: {s.required_docs.join(', ')}</p>}
        </div>
        <div><h4>설명</h4><p className="a-desc">{s.description || '설명이 없습니다.'}</p></div>
        <div>
          <h4>광고 수동 설정 {adActive(s) && <Pill tone="beam">노출 중</Pill>}</h4>
          <div className="a-inline">
            <Field label="광고 종류"><Select id="a-ad-tier" value={tier} onChange={(e) => { const t = e.target.value as AdTier; setTier(t); if (t !== 'none' && !until) setUntil(addDays(today(), 7)) }} options={(Object.keys(AD_LABEL) as AdTier[]).map((k) => ({ value: k, label: AD_LABEL[k] }))} /></Field>
            <Field label="노출 종료일"><Input id="a-ad-until" type="date" value={tier === 'none' ? '' : until} disabled={tier === 'none'} onChange={(e) => setUntil(e.target.value)} /></Field>
            <Button variant="dark" disabled={busy || !dirty || (tier !== 'none' && !until)} onClick={() => onAd(tier, until || null)}>광고 저장</Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
