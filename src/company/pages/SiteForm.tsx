// /biz/sites/new, /biz/sites/:id/edit 현장 공고 작성 — 한 화면, 실시간 미리보기
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { DEFAULT_RULES } from '@/lib/grade'
import { pay, today } from '@/lib/format'
import { Button, Card, Check, Chip, ChipSelect, ErrorBox, Field, Input, Loading, Page, Pill, Select, TextArea, useToast } from '@/ui'
import { CLIENT_TAGS, GRADES, SECTORS, TOOLS, TRADES } from '@/types'
import type { Benefits, Company, Grade, Position, Sector, Site } from '@/types'
import { median, notifyAdmins, SITE_STATUS } from '../lib'
import { CompanyGate, VerifyBanner } from '../parts/CompanyGate'
import { SitePreview } from '../parts/SitePreview'

type Draft = Omit<Site, 'id' | 'created_at'>

const HOUSING: [Benefits['housing'], string][] = [['none', '없음'], ['single_room', '1인 1실'], ['shared', '공동 숙소'], ['hotel', '호텔']]
const MEALS: [Benefits['meals'], string][] = [['none', '없음'], ['allowance', '식대 지급'], ['one', '중식 제공'], ['three', '3끼 제공']]
const FLAGS: [keyof Benefits, string][] = [['car', '출퇴근 차량'], ['flight', '항공권'], ['pc', 'PC 지급'], ['license', 'SW 라이선스'], ['insurance4', '4대보험'], ['visa', '비자·노동허가 대행'], ['pre_training', '투입 전 교육'], ['incentive', '완주 인센티브']]
const DOCS_HOME = ['이력서', '경력증명서', '자격증 사본', '통장 사본', '기초안전보건교육 이수증']
const DOCS_ABROAD = ['여권 전체 페이지', '여권용 사진', '영문 이력서', '영문 경력증명서', '졸업증명서', '건강검진 결과서', '범죄경력회보서']
const PAY_DAYS = ['익월 10일', '익월 15일', '익월 말일', '당월 말일']
const PATTERNS = ['주 5일 · 08–17시 · 상주', '주 6일 · 07–17시 · 상주', '주 5일 · 09–18시 · 본사 근무']
const COUNTRIES = ['베트남', '미국', '헝가리', '폴란드', '말레이시아', '인도네시아', '사우디아라비아', '중국']

const newPosition = (grade: Grade): Position => ({ grade, headcount: 1, pay: 0, pay_no_housing: null, min_total_years: DEFAULT_RULES[grade].total, min_bim_years: DEFAULT_RULES[grade].bim })

const blank = (companyId: string): Draft => ({
  company_id: companyId, title: '', sector: '반도체', trades: [], tools: ['Revit'], client_tag: '', preferred_clients: [],
  country: '대한민국', region: '', overseas: false, start_date: '', end_date: '', work_pattern: PATTERNS[0],
  positions: [newPosition('중급')],
  benefits: { housing: 'none', housing_note: '', meals: 'none', meal_note: '', car: false, flight: false, pc: true, license: true, insurance4: true, visa: false, pre_training: false, incentive: false },
  pay_day: '익월 15일', description: '', required_docs: [], required_course_ids: [], deadline: '',
  status: 'draft', reject_reason: null, ad_tier: 'none', ad_until: null, views: 0,
})

const num = (v: string) => (v === '' ? 0 : Math.max(0, Number(v)))

export function SiteForm() {
  return <CompanyGate>{(c) => <SiteFormIn company={c} />}</CompanyGate>
}

function SiteFormIn({ company }: { company: Company }) {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const copyId = sp.get('copy')
  const nav = useNavigate()
  const toast = useToast()
  const approved = company.verified === 'approved'

  const q = useQuery(async () => {
    const [courses, openSites, src] = await Promise.all([
      api.db.list('courses', { eq: { status: 'open' } }),
      api.db.list('sites', { eq: { status: 'open' } }),
      id || copyId ? api.db.get('sites', (id ?? copyId)!) : Promise.resolve(null),
    ])
    if ((id || copyId) && (!src || src.company_id !== company.id)) throw new Error('공고를 찾을 수 없습니다. 목록에서 다시 열어 주세요.')
    return { courses, openSites, src }
  }, [id, copyId, company.id])

  const [d, setD] = useState<Draft>(() => blank(company.id))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [attempted, setAttempted] = useState(false)
  const [docInput, setDocInput] = useState('')

  useEffect(() => {
    const src = q.data?.src
    if (!src) { if (!id && !copyId) setD(blank(company.id)); return }
    const { id: _i, created_at: _c, ...rest } = src
    if (id) setD(rest)
    else setD({ ...rest, title: rest.title + ' (복사)', status: 'draft', reject_reason: null, ad_tier: 'none', ad_until: null, views: 0, start_date: '', end_date: '', deadline: '' })
  }, [q.data?.src?.id, id, copyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const setB = <K extends keyof Benefits>(k: K, v: Benefits[K]) => setD((x) => ({ ...x, benefits: { ...x.benefits, [k]: v } }))
  const setPos = (i: number, patch: Partial<Position>) => setD((x) => ({ ...x, positions: x.positions.map((p, j) => (j === i ? { ...p, ...patch } : p)) }))

  /** 같은 분야·등급의 게시 중 현장 급여 중앙값 */
  const market = useMemo(() => {
    const m = new Map<Grade, { med: number; n: number }>()
    for (const g of GRADES) {
      const pays = (q.data?.openSites ?? []).filter((s) => s.sector === d.sector && s.id !== id).flatMap((s) => s.positions.filter((p) => p.grade === g).map((p) => p.pay))
      const med = median(pays)
      if (med != null) m.set(g, { med, n: pays.length })
    }
    return m
  }, [q.data?.openSites, d.sector, id])

  if (q.loading && !q.data) return <Page title="현장 공고"><Loading /></Page>
  if (q.error || !q.data) return <Page title="현장 공고"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /><p style={{ marginTop: 12 }}><Link className="link" to="/biz">내 현장으로</Link></p></Page>

  const isEdit = !!id
  const status = isEdit ? d.status : 'draft'
  const usedGrades = d.positions.map((p) => p.grade)
  const freeGrades = GRADES.filter((g) => !usedGrades.includes(g))

  function setOverseas(v: boolean) {
    setD((x) => ({
      ...x, overseas: v, country: v ? (x.country === '대한민국' ? '' : x.country) : '대한민국',
      // 해외로 바꾸면 기본 서류를 제안한다 (이미 고른 것이 있으면 그대로 둔다)
      required_docs: v && x.required_docs.length === 0 ? [...DOCS_ABROAD] : x.required_docs,
      benefits: v ? { ...x.benefits, flight: true, visa: true } : x.benefits,
    }))
  }
  const toggleDoc = (name: string) => set('required_docs', d.required_docs.includes(name) ? d.required_docs.filter((x) => x !== name) : [...d.required_docs, name])
  const addDoc = () => { const n = docInput.trim(); if (n && !d.required_docs.includes(n)) set('required_docs', [...d.required_docs, n]); setDocInput('') }
  const docOptions = [...new Set([...(d.overseas ? DOCS_ABROAD : DOCS_HOME), ...d.required_docs])]

  function check(): string[] {
    const p: string[] = []
    if (d.title.trim().length < 4) p.push('제목을 4자 이상 입력해 주세요.')
    if (!d.trades.length) p.push('공종을 하나 이상 골라 주세요.')
    if (d.overseas && !d.country.trim()) p.push('해외 현장은 국가를 입력해 주세요.')
    if (!d.region.trim()) p.push('지역을 입력해 주세요.')
    if (!d.start_date || !d.end_date) p.push('시작일과 종료일을 입력해 주세요.')
    else if (d.end_date <= d.start_date) p.push('종료일은 시작일보다 뒤여야 합니다.')
    if (!d.deadline) p.push('지원 마감일을 입력해 주세요.')
    else if (d.deadline < today()) p.push('마감일이 이미 지났습니다. 오늘 이후로 정해 주세요.')
    else if (d.start_date && d.deadline > d.start_date) p.push('마감일은 시작일보다 앞이어야 합니다.')
    if (!d.positions.length) p.push('포지션을 하나 이상 추가해 주세요.')
    d.positions.forEach((x) => {
      if (x.headcount < 1) p.push(`${x.grade} 인원을 1명 이상으로 입력해 주세요.`)
      if (x.pay < 100) p.push(`${x.grade} 급여를 만원 단위 월급으로 입력해 주세요. (예: 450)`)
    })
    return p
  }

  async function save(next: 'draft' | 'review' | 'keep') {
    setErr(null)
    if (next === 'draft' && !d.title.trim()) { setProblems(['임시 저장하려면 제목을 입력해 주세요.']); return }
    if (next !== 'draft') {
      setAttempted(true)
      const p = check()
      setProblems(p)
      if (p.length) { window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    } else setProblems([])
    setBusy(true)
    try {
      const body: Draft = { ...d, title: d.title.trim(), region: d.region.trim(), company_id: company.id, status: next === 'keep' ? d.status : next, reject_reason: next === 'review' ? null : d.reject_reason }
      const saved = isEdit ? await api.db.update('sites', id!, body) : await api.db.insert('sites', body)
      if (next === 'review') {
        await notifyAdmins('공고 심사 요청', `${company.name} · ${saved.title}`, '/admin/sites')
        toast('심사를 요청했습니다. 승인되면 바로 게시됩니다.')
      } else toast(next === 'draft' ? '임시 저장했습니다.' : '저장했습니다.')
      nav('/biz')
    } catch (e) {
      setErr((e as Error).message || '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally { setBusy(false) }
  }
  async function closeSite() {
    if (!window.confirm('공고를 마감할까요? 마감하면 새 지원을 받지 않습니다.')) return
    setBusy(true)
    try { await api.db.update('sites', id!, { status: 'closed' }); toast('공고를 마감했습니다.'); nav('/biz') }
    catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  // 한 번 심사 요청을 눌렀으면 고치는 대로 남은 문제만 보여준다
  const shownProblems = attempted ? check() : problems
  const preview = { ...d, id: id ?? 'preview', created_at: '' } as Site
  const st = SITE_STATUS[status]

  return (
    <Page
      title={isEdit ? '공고 수정' : copyId ? '공고 복사' : '새 현장 공고'}
      sub="고르기만 하면 됩니다. 오른쪽 카드가 인력에게 보이는 모습입니다."
      actions={isEdit ? <><Pill tone={st.tone}>{st.label}</Pill><Link to={`/biz/sites/new?copy=${id}`} className="btn btn-ghost btn-sm">복사해서 새로 만들기</Link></> : undefined}
    >
      <VerifyBanner company={company} />
      {status === 'rejected' && <div className="errorbox b-banner" role="alert"><span><b>공고가 반려되었습니다.</b> {d.reject_reason ? `사유: ${d.reject_reason}` : ''} 고친 뒤 다시 심사를 요청해 주세요.</span></div>}
      {status === 'open' && <div className="box b-banner">게시 중인 공고입니다. 급여 범위와 조건을 고치면 새 지원자부터 적용됩니다. 이미 확정된 사람의 조건은 확정 당시 그대로 유지됩니다.</div>}
      {status === 'review' && <div className="box box-beam b-banner">심사 중인 공고입니다. 수정해서 저장하면 수정된 내용으로 심사합니다.</div>}
      {shownProblems.length > 0 && (
        <div className="errorbox b-banner" role="alert" id="site-problems"><ul style={{ paddingLeft: 18 }}>{shownProblems.map((p) => <li key={p}>{p}</li>)}</ul></div>
      )}

      <div className="b-form-grid">
        <div className="stack-lg">
          <Card className="form">
            <h2>기본</h2>
            <Field label="공고 제목" hint="현장과 하는 일이 한 줄로 보이게. 예: 반도체 FAB · MEP BIM 모델러">
              <Input id="site-title" value={d.title} maxLength={60} onChange={(e) => set('title', e.target.value)} />
            </Field>
            <div className="field"><span className="field-label">분야</span>
              <div className="b-radio" role="radiogroup" aria-label="분야">{SECTORS.map((s) => <Chip key={s} on={d.sector === s} onClick={() => set('sector', s as Sector)}>{s}</Chip>)}</div>
            </div>
            <div className="field"><span className="field-label">공종 (여러 개 선택)</span><ChipSelect options={TRADES} value={d.trades} onChange={(v) => set('trades', v)} /></div>
            <div className="field"><span className="field-label">사용 툴</span><ChipSelect options={TOOLS as readonly string[]} value={d.tools} onChange={(v) => set('tools', v)} /></div>
            <div className="form-row">
              <Field label="발주처 키워드 (선택)" hint="공고에 '○○ 현장'으로만 표시됩니다.">
                <Select id="site-client" value={d.client_tag} onChange={(e) => set('client_tag', e.target.value)} options={[{ value: '', label: '표시 안 함' }, ...CLIENT_TAGS.map((c) => ({ value: c, label: c }))]} />
              </Field>
              <div className="field"><span className="field-label">우대 경험</span>
                <ChipSelect options={CLIENT_TAGS as readonly string[]} value={d.preferred_clients} onChange={(v) => set('preferred_clients', v)} />
                <span className="field-hint">해당 현장 경험이 있는 인력의 적합도가 올라갑니다.</span>
              </div>
            </div>
          </Card>

          <Card className="form">
            <h2>위치·기간</h2>
            <div className="b-radio" role="radiogroup" aria-label="국내·해외">
              <Chip on={!d.overseas} onClick={() => setOverseas(false)}>국내</Chip>
              <Chip on={d.overseas} onClick={() => setOverseas(true)}>해외</Chip>
            </div>
            <div className="form-row">
              {d.overseas && (
                <Field label="국가">
                  <Input id="site-country" list="site-country-list" value={d.country} onChange={(e) => set('country', e.target.value)} placeholder="예: 베트남" />
                  <datalist id="site-country-list">{COUNTRIES.map((c) => <option key={c} value={c} />)}</datalist>
                </Field>
              )}
              <Field label="지역"><Input id="site-region" value={d.region} onChange={(e) => set('region', e.target.value)} placeholder={d.overseas ? '예: 박닌' : '예: 충북 청주'} /></Field>
            </div>
            <div className="form-row">
              <Field label="시작일"><Input id="site-start" type="date" value={d.start_date} onChange={(e) => set('start_date', e.target.value)} /></Field>
              <Field label="종료일"><Input id="site-end" type="date" value={d.end_date} min={d.start_date || undefined} onChange={(e) => set('end_date', e.target.value)} /></Field>
            </div>
            <Field label="근무 형태">
              <Input id="site-pattern" list="site-pattern-list" value={d.work_pattern} onChange={(e) => set('work_pattern', e.target.value)} />
              <datalist id="site-pattern-list">{PATTERNS.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <div className="form-row">
              <Field label="급여일"><Select id="site-payday" options={[...new Set([...PAY_DAYS, d.pay_day])]} value={d.pay_day} onChange={(e) => set('pay_day', e.target.value)} /></Field>
              <Field label="지원 마감일"><Input id="site-deadline" type="date" value={d.deadline} min={today()} onChange={(e) => set('deadline', e.target.value)} /></Field>
            </div>
          </Card>

          <Card className="form">
            <div className="row-between"><h2>포지션</h2><span className="muted small">급여는 참고 범위(만원/월, 세전)</span></div>
            <Check label="금액을 공개하지 않고 '급여 협의'로 표시" checked={!!d.pay_negotiable} onChange={(v) => set('pay_negotiable', v)} />
            <p className="small muted">여기 적는 급여는 지원자가 참고하는 범위입니다. 실제 금액은 픽 이후 지원자와 직접 정합니다.</p>
            {d.positions.map((p, i) => {
              const m = market.get(p.grade)
              const low = !!m && p.pay > 0 && p.pay < m.med
              return (
                <div key={i} className="stack-sm">
                  <div className="b-pos">
                    <Field label="등급">
                      <Select id={`pos-grade-${i}`} value={p.grade} options={GRADES.filter((g) => g === p.grade || !usedGrades.includes(g))}
                        onChange={(e) => { const g = e.target.value as Grade; setPos(i, { grade: g, min_total_years: DEFAULT_RULES[g].total, min_bim_years: DEFAULT_RULES[g].bim }) }} />
                    </Field>
                    <Field label="인원"><Input id={`pos-head-${i}`} type="number" min={1} inputMode="numeric" value={p.headcount || ''} onChange={(e) => setPos(i, { headcount: Math.round(num(e.target.value)) })} /></Field>
                    <Field label="급여(만원)"><Input id={`pos-pay-${i}`} type="number" min={0} step={10} inputMode="numeric" value={p.pay || ''} placeholder={m ? String(m.med) : '450'} onChange={(e) => setPos(i, { pay: num(e.target.value) })} /></Field>
                    <Field label="숙소 자체 마련 시"><Input id={`pos-pay2-${i}`} type="number" min={0} step={10} inputMode="numeric" value={p.pay_no_housing ?? ''} placeholder="선택" onChange={(e) => setPos(i, { pay_no_housing: e.target.value === '' ? null : num(e.target.value) })} /></Field>
                    <Field label="최소 총 경력(년)"><Input id={`pos-total-${i}`} type="number" min={0} step={0.5} value={p.min_total_years} onChange={(e) => setPos(i, { min_total_years: num(e.target.value) })} /></Field>
                    <Field label="최소 BIM 경력(년)"><Input id={`pos-bim-${i}`} type="number" min={0} step={0.5} value={p.min_bim_years} onChange={(e) => setPos(i, { min_bim_years: num(e.target.value) })} /></Field>
                    <Button className="b-pos-del" variant="text" size="sm" disabled={d.positions.length <= 1} onClick={() => set('positions', d.positions.filter((_, j) => j !== i))} aria-label={`${p.grade} 포지션 삭제`}>삭제</Button>
                  </div>
                  <div className={'b-hint' + (low ? ' warn' : '')} data-market={p.grade}>
                    {m ? <>이 등급 시세 {pay(m.med)} ({d.sector} 게시 중 {m.n}건의 중앙값).{low && ' 입력한 급여가 시세보다 낮습니다.'}{!!p.pay && p.pay >= m.med && ' 시세 이상입니다.'}</>
                      : `${d.sector} 분야에 게시 중인 ${p.grade} 공고가 아직 없어 시세를 보여 드릴 수 없습니다.`}
                  </div>
                </div>
              )
            })}
            {freeGrades.length > 0 && <div><Button variant="ghost" size="sm" id="pos-add" onClick={() => set('positions', [...d.positions, newPosition(freeGrades[0])])}>등급 추가</Button></div>}
          </Card>

          <Card className="form">
            <h2>지원 조건</h2>
            <div className="form-row">
              <div className="stack-sm">
                <span className="field-label">숙소</span>
                <div className="b-radio" role="radiogroup" aria-label="숙소">{HOUSING.map(([v, l]) => <Chip key={v} on={d.benefits.housing === v} onClick={() => setB('housing', v)}>{l}</Chip>)}</div>
                {d.benefits.housing !== 'none' && <Input id="ben-housing-note" value={d.benefits.housing_note} onChange={(e) => setB('housing_note', e.target.value)} placeholder="메모 · 예: 현장 15분, 3룸 아파트" />}
              </div>
              <div className="stack-sm">
                <span className="field-label">식사</span>
                <div className="b-radio" role="radiogroup" aria-label="식사">{MEALS.map(([v, l]) => <Chip key={v} on={d.benefits.meals === v} onClick={() => setB('meals', v)}>{l}</Chip>)}</div>
                {d.benefits.meals !== 'none' && <Input id="ben-meal-note" value={d.benefits.meal_note} onChange={(e) => setB('meal_note', e.target.value)} placeholder="메모 · 예: 식대 월 20만" />}
              </div>
            </div>
            <div className="b-checks">{FLAGS.map(([k, l]) => <Check key={k} label={l} checked={d.benefits[k] as boolean} onChange={(v) => setB(k, v as never)} />)}</div>
          </Card>

          <Card className="form">
            <h2>필요 서류</h2>
            <p className="b-hint">{d.overseas ? '해외 현장에 흔히 필요한 서류를 먼저 골라 두었습니다. 필요 없는 것은 빼세요.' : '확정 후 인력에게 요청할 서류입니다. 주민등록번호가 적힌 서류는 받지 않습니다.'}</p>
            <div className="chips">{docOptions.map((n) => <Chip key={n} on={d.required_docs.includes(n)} onClick={() => toggleDoc(n)}>{n}</Chip>)}</div>
            <div className="row">
              <Input id="doc-add" value={docInput} onChange={(e) => setDocInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDoc() } }} placeholder="다른 서류 이름" />
              <Button variant="ghost" onClick={addDoc}>추가</Button>
            </div>
          </Card>

          <Card className="form">
            <h2>조건 충족 교육</h2>
            <p className="b-hint">고른 교육을 수료한 인력은 해당 툴 경험이 없어도 조건을 충족한 것으로 봅니다.</p>
            {q.data.courses.length === 0 ? <p className="muted small">열려 있는 교육이 없습니다.</p> : (
              <div className="stack-sm">
                {q.data.courses.map((c) => (
                  <Check key={c.id} checked={d.required_course_ids.includes(c.id)}
                    onChange={(v) => set('required_course_ids', v ? [...d.required_course_ids, c.id] : d.required_course_ids.filter((x) => x !== c.id))}
                    label={<>{c.title} <span className="muted small">· {c.provider} · {c.duration}</span></>} />
                ))}
              </div>
            )}
          </Card>

          <Card className="form">
            <h2>설명</h2>
            <Field label="하는 일과 현장 소개" hint="주요 업무, 팀 구성, 현장 분위기를 3–5줄로.">
              <TextArea id="site-desc" rows={6} value={d.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
          </Card>
        </div>

        <aside className="b-preview">
          <div className="row-between"><h3>미리보기</h3><span className="muted small">인력 화면의 카드</span></div>
          <SitePreview site={preview} companyName={company.name} />
          <p className="b-hint">급여와 지원 조건 표지가 카드에서 가장 먼저 보입니다. 숙소·식사를 고르면 표지가 붙습니다.</p>
        </aside>
      </div>

      <div style={{ marginTop: 16 }} className="stack">
        {err && <ErrorBox message={err} />}
        <div className="b-savebar">
          {!approved && status !== 'open' && <span className="small muted grow">회사 심사가 끝나야 심사 요청을 할 수 있습니다.</span>}
          {status === 'open' ? (
            <>
              <Button variant="danger" disabled={busy} onClick={closeSite} id="site-close">마감하기</Button>
              <Button disabled={busy} onClick={() => save('keep')} id="site-save">수정 저장</Button>
            </>
          ) : status === 'closed' ? (
            <>
              <span className="small muted grow">마감한 공고입니다. 다시 모집하려면 수정해서 심사를 요청하세요.</span>
              <Button variant="ghost" disabled={busy} onClick={() => save('keep')}>내용만 저장</Button>
              <Button disabled={busy || !approved} onClick={() => save('review')} id="site-review">다시 심사 요청</Button>
            </>
          ) : (
            <>
              <Button variant="ghost" disabled={busy} onClick={() => save('draft')} id="site-draft">임시 저장</Button>
              <Button disabled={busy || !approved} onClick={() => save('review')} id="site-review">{status === 'review' ? '수정해서 심사 요청' : '심사 요청'}</Button>
            </>
          )}
        </div>
      </div>
    </Page>
  )
}
