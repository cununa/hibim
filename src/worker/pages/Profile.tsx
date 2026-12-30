// 프로필 편집 — 인력 화면의 핵심
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import { CLIENT_TAGS, GRADES, SECTORS, TOOLS, TRADES, type Career, type Cert, type Sector, type ToolLevel, type WorkerProfile } from '@/types'
import { useAuth } from '@/lib/auth'
import { careerYears, DEFAULT_RULES, defaultGrade, monthsBetween } from '@/lib/grade'
import { ym } from '@/lib/format'
import { Button, Card, Check, ChipSelect, Empty, ErrorBox, Field, GradePill, Input, Loading, Modal, Page, Pill, Section, Select, TextArea, useToast } from '@/ui'
import { emptyProfile, errMsg, notifyAdmins, safeNext } from '../parts/data'
import { parseResume, type ParsedResume } from '../parts/resumeParse'

const TOOL_NAMES = TOOLS as readonly string[]
const LEVELS: ToolLevel[] = ['상', '중', '하']
const newCareer = (): Career => ({ id: 'c' + Date.now().toString(36), company: '', project: '', client: '', sector: '반도체', role: '', from: '', to: null, counts_construction: true, counts_bim: true })
const YM = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/

export function Profile() {
  const { user } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const [sp] = useSearchParams()
  const next = safeNext(sp.get('next'))
  const [p, setP] = useState<WorkerProfile | null>(null)
  const [exists, setExists] = useState(false)
  const [phone, setPhone] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Career | null>(null)
  const [careerError, setCareerError] = useState<string | null>(null)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [uploading, setUploading] = useState(false)

  const load = () => {
    if (!user) return
    setLoadError(null)
    api.db.get('worker_profiles', user.id).then(
      (row) => { setP(row ?? emptyProfile(user.id)); setExists(!!row); setPhone(user.phone); setDirty(false) },
      (e) => setLoadError(errMsg(e, '프로필을 불러오지 못했습니다.')),
    )
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [user?.id])

  if (!user) return null
  if (loadError) return <Page narrow title="내 프로필"><ErrorBox message={loadError} onRetry={load} /></Page>
  if (!p) return <Page narrow title="내 프로필"><Loading /></Page>

  const set = (patch: Partial<WorkerProfile>) => { setP((x) => (x ? { ...x, ...patch } : x)); setDirty(true) }
  const y = careerYears(p.careers)
  const calc = defaultGrade(y)
  const nextGrade = GRADES[calc ? GRADES.indexOf(calc) + 1 : 0]
  const lack = nextGrade ? { total: Math.max(0, Math.round((DEFAULT_RULES[nextGrade].total - y.total) * 10) / 10), bim: Math.max(0, Math.round((DEFAULT_RULES[nextGrade].bim - y.bim) * 10) / 10) } : null

  async function save(): Promise<boolean> {
    if (!p || !user) return false
    const digits = phone.replace(/[^0-9]/g, '')
    if (digits.length < 10 || digits.length > 11) { setError('휴대폰 번호를 숫자 10~11자리로 입력해 주세요.'); return false }
    if (p.portfolio_url && !/^https?:\/\//.test(p.portfolio_url)) { setError('포트폴리오 주소는 http:// 또는 https:// 로 시작해야 합니다.'); return false }
    setBusy(true); setError(null)
    try {
      const row = { ...p, certs: p.certs.filter((c) => c.name.trim()) }
      const saved = exists ? await api.db.update('worker_profiles', user.id, row) : await api.db.insert('worker_profiles', row)
      if (phone !== user.phone) await api.contact.setMine({ phone })
      setP(saved); setExists(true); setDirty(false)
      return true
    } catch (e) { setError(errMsg(e, '저장하지 못했습니다. 잠시 뒤 다시 눌러 주세요.')); return false } finally { setBusy(false) }
  }
  async function onSave() {
    if (await save()) { toast('프로필을 저장했습니다.'); if (next) nav(next) }
  }
  async function requestVerify() {
    if (!user) return
    if (!(await save())) return
    try {
      const saved = await api.db.update('worker_profiles', user.id, { verify_status: 'requested' })
      setP(saved)
      await notifyAdmins('프로필 검증 요청', `${user.name} 님이 경력 검증을 요청했습니다.`, '/admin/verify')
      toast('검증을 요청했습니다. 결과는 알림으로 알려드립니다.')
    } catch (e) { toast(errMsg(e, '검증 요청을 보내지 못했습니다.'), 'bad') }
  }
  async function onFile(file: File | undefined) {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { toast('10MB 이하 파일만 올릴 수 있습니다.', 'bad'); return }
    setUploading(true)
    try { const r = await api.files.upload(file, 'resumes/' + user!.id); set({ resume_file: r.name }); toast('이력서를 올렸습니다. 저장을 눌러 반영하세요.') }
    catch (e) { toast(errMsg(e, '파일을 올리지 못했습니다. 다시 시도해 주세요.'), 'bad') } finally { setUploading(false) }
  }

  function saveCareer() {
    if (!editing || !p) return
    const c = { ...editing, company: editing.company.trim(), project: editing.project.trim(), role: editing.role.trim() }
    if (!c.company && !c.project) return setCareerError('회사나 프로젝트 이름 중 하나는 적어 주세요.')
    if (!YM.test(c.from)) return setCareerError('시작 시기를 YYYY-MM 형식으로 입력해 주세요. 예: 2019-03')
    if (c.to !== null && !YM.test(c.to)) return setCareerError('종료 시기를 YYYY-MM 형식으로 입력하거나 "재직 중"을 체크해 주세요.')
    if (c.to && c.to < c.from) return setCareerError('종료 시기가 시작 시기보다 빠릅니다.')
    const has = p.careers.some((x) => x.id === c.id)
    const careers = (has ? p.careers.map((x) => (x.id === c.id ? c : x)) : [...p.careers, c]).sort((a, b) => b.from.localeCompare(a.from))
    set({ careers }); setEditing(null); setCareerError(null)
  }
  function applyParsed(r: ParsedResume) {
    if (!p) return
    const names = new Set(p.tools.map((t) => t.name))
    set({
      careers: [...p.careers, ...r.careers].sort((a, b) => b.from.localeCompare(a.from)),
      tools: [...p.tools, ...r.tools.filter((t) => !names.has(t)).map((name) => ({ name, level: '중' as ToolLevel }))],
      trades: [...new Set([...p.trades, ...r.trades])],
    })
    setPasteOpen(false)
    toast('반영했습니다. 내용을 확인하고 저장을 눌러 주세요.')
  }
  const setCert = (i: number, patch: Partial<Cert>) => set({ certs: p.certs.map((c, j) => (j === i ? { ...c, ...patch } : c)) })

  return (
    <Page narrow title="내 프로필" sub="한 번 써 두면 지원은 한 번에 끝납니다."
      actions={<Button variant="ghost" size="sm" onClick={() => setPasteOpen(true)}>이력서 붙여넣어 자동 채우기</Button>}>

      <Card>
        <div className="row-between wrap">
          <div>
            <div className="w-years" id="pf-years">총 {y.total}년 / BIM {y.bim}년 → {calc ?? '등급 전'}</div>
            <div className="small sub" id="pf-next">
              {!nextGrade ? '가장 높은 등급입니다.' : lack && (lack.total > 0 || lack.bim > 0)
                ? `${nextGrade}까지 ${[lack.total > 0 && `총 경력 ${lack.total}년`, lack.bim > 0 && `BIM 경력 ${lack.bim}년`].filter(Boolean).join(', ')} 부족`
                : ''}
            </div>
          </div>
          <div className="row wrap">
            {p.admin_grade && <><span className="small muted">운영자 확정</span><GradePill grade={p.admin_grade} /></>}
            <Pill tone={p.verify_status === 'verified' ? 'ok' : p.verify_status === 'requested' ? 'warn' : 'mute'}>{p.verify_status === 'verified' ? '검증 완료' : p.verify_status === 'requested' ? '검증 확인 중' : '미검증'}</Pill>
          </div>
        </div>
        {p.badges.length > 0 && <div className="tags" style={{ marginTop: 10 }}>{p.badges.map((b) => <span key={b.kind + b.label} className={'tag' + (b.status === 'verified' ? '' : ' tag-mute')}>{b.label}{b.status === 'pending' ? ' (확인 중)' : b.status === 'rejected' ? ' (반려)' : ''}</span>)}</div>}
        <div className="divider" />
        <div className="row-between wrap">
          <span className="small muted">등급 확정과 표지는 운영자가 서류를 확인한 뒤 붙입니다.</span>
          {p.verify_status === 'none' && <Button variant="dark" size="sm" disabled={busy || p.careers.length === 0} onClick={requestVerify}>검증 요청</Button>}
        </div>
      </Card>

      <Section title="경력" right={<Button size="sm" variant="ghost" onClick={() => { setCareerError(null); setEditing(newCareer()) }}>경력 추가</Button>}>
        {p.careers.length === 0 ? <Empty title="경력을 추가해 주세요">기간을 넣으면 등급이 자동으로 계산됩니다.</Empty> : (
          <Card><div className="w-list">
            {p.careers.map((c) => (
              <div key={c.id} className="w-item">
                <div className="grow">
                  <b>{c.project || c.company}</b>
                  <div className="small sub">{[c.project ? c.company : '', c.role, c.sector].filter(Boolean).join(' · ')}</div>
                  <div className="small muted num">{ym(c.from)} – {c.to ? ym(c.to) : '재직 중'} ({Math.round((monthsBetween(c.from, c.to) / 12) * 10) / 10}년)</div>
                  <div className="tags" style={{ marginTop: 4 }}>
                    {c.client && <span className="tag tag-blue">{c.client === '해외 현장' ? c.client : c.client + ' 현장'} 경험</span>}
                    <span className={'tag' + (c.counts_construction ? '' : ' tag-mute')}>건설 경력 {c.counts_construction ? '산입' : '제외'}</span>
                    <span className={'tag' + (c.counts_bim ? '' : ' tag-mute')}>BIM 경력 {c.counts_bim ? '산입' : '제외'}</span>
                  </div>
                </div>
                <div className="stack-sm" style={{ flexShrink: 0 }}>
                  <Button size="sm" variant="ghost" onClick={() => { setCareerError(null); setEditing({ ...c }) }}>수정</Button>
                  <Button size="sm" variant="text" onClick={() => set({ careers: p.careers.filter((x) => x.id !== c.id) })}>삭제</Button>
                </div>
              </div>
            ))}
          </div></Card>
        )}
      </Section>

      <Section title="공종 · 분야">
        <Card><div className="stack">
          <div className="stack-sm"><span className="field-label">공종 (여러 개 선택)</span><ChipSelect options={TRADES} value={p.trades} onChange={(v) => set({ trades: v })} /></div>
          <div className="stack-sm"><span className="field-label">경험한 분야</span><ChipSelect options={SECTORS} value={p.sectors} onChange={(v) => set({ sectors: v })} /></div>
        </div></Card>
      </Section>

      <Section title="툴과 숙련도">
        <Card><div className="stack">
          <ChipSelect options={TOOL_NAMES} value={p.tools.map((t) => t.name)} onChange={(names) => set({ tools: names.map((n) => p.tools.find((t) => t.name === n) ?? { name: n, level: '중' }) })} />
          {p.tools.length > 0 && (
            <div className="w-list">
              {p.tools.map((t) => (
                <div key={t.name} className="w-item">
                  <b className="small">{t.name}</b>
                  <div className="w-seg" role="radiogroup" aria-label={t.name + ' 숙련도'}>
                    {LEVELS.map((l) => <button key={l} type="button" role="radio" aria-checked={t.level === l} className={t.level === l ? 'on' : ''} onClick={() => set({ tools: p.tools.map((x) => (x.name === t.name ? { ...x, level: l } : x)) })}>{l}</button>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div></Card>
      </Section>

      <Section title="기본 정보">
        <Card><div className="form">
          <Field label="한 줄 소개"><Input id="pf-headline" maxLength={40} placeholder="예: MEP 배관 · 간섭검토 7년" value={p.headline} onChange={(e) => set({ headline: e.target.value })} /></Field>
          <div className="form-row">
            <Field label="거주 지역"><Input id="pf-region" placeholder="예: 경기 화성" value={p.region} onChange={(e) => set({ region: e.target.value })} /></Field>
            <Field label="출생연도"><Input id="pf-birth" type="number" inputMode="numeric" min={1950} max={2010} placeholder="예: 1992" value={p.birth_year ?? ''} onChange={(e) => set({ birth_year: e.target.value ? Number(e.target.value) : null })} /></Field>
          </div>
          <div className="form-row">
            <Field label="투입 가능 시기"><Input id="pf-available" type="date" value={p.available_from ?? ''} onChange={(e) => set({ available_from: e.target.value || null })} /></Field>
            <Field label="현재 현장 종료일" hint="일하는 중이면 적어 주세요. 끝나기 전에 다음 현장을 추천합니다."><Input id="pf-ends" type="date" value={p.current_site_ends ?? ''} onChange={(e) => set({ current_site_ends: e.target.value || null })} /></Field>
          </div>
          <div className="form-row">
            <Field label="희망 급여 (만원/월, 세전)"><Input id="pf-pay" type="number" inputMode="numeric" min={0} step={10} placeholder="예: 500" value={p.desired_pay ?? ''} onChange={(e) => set({ desired_pay: e.target.value ? Number(e.target.value) : null })} /></Field>
            <Field label="휴대폰" hint="기업에는 픽된 뒤에만 공개됩니다."><Input id="pf-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setDirty(true) }} /></Field>
          </div>
          <div className="stack-sm">
            <Check label="해외 현장도 갈 수 있어요" checked={p.overseas_ok} onChange={(v) => set({ overseas_ok: v })} />
            <Check label="숙소 제공을 원해요" checked={p.want_housing} onChange={(v) => set({ want_housing: v })} />
            <Check label="기업의 제안을 받을게요 (인재풀 공개)" checked={p.open_to_offers} onChange={(v) => set({ open_to_offers: v })} />
          </div>
        </div></Card>
      </Section>

      <Section title="학력 · 자격증">
        <Card><div className="form">
          <Field label="최종 학력"><Input id="pf-education" placeholder="예: 건축설비공학 학사" value={p.education} onChange={(e) => set({ education: e.target.value })} /></Field>
          <div className="stack-sm">
            <div className="row-between"><span className="field-label">자격증</span><Button size="sm" variant="text" onClick={() => set({ certs: [...p.certs, { name: '', issuer: '', date: '' }] })}>자격증 추가</Button></div>
            {p.certs.map((c, i) => (
              <div key={i} className="box stack-sm">
                <Input id={`pf-cert-name-${i}`} aria-label="자격증 이름" placeholder="자격증 이름 (예: 건축기사)" value={c.name} onChange={(e) => setCert(i, { name: e.target.value })} />
                <Input id={`pf-cert-issuer-${i}`} aria-label="발급 기관" placeholder="발급 기관" value={c.issuer} onChange={(e) => setCert(i, { issuer: e.target.value })} />
                <div className="row">
                  <Input id={`pf-cert-date-${i}`} aria-label="취득 시기" type="month" placeholder="YYYY-MM" value={c.date} onChange={(e) => setCert(i, { date: e.target.value })} />
                  <Button size="sm" variant="text" onClick={() => set({ certs: p.certs.filter((_, j) => j !== i) })}>삭제</Button>
                </div>
              </div>
            ))}
          </div>
        </div></Card>
      </Section>

      <Section title="이력서 · 포트폴리오 · 자기소개">
        <Card><div className="form">
          <Field label="이력서 파일" hint={p.resume_file ? `올린 파일: ${p.resume_file}` : 'PDF, 한글, 워드 · 10MB 이하'}>
            <Input id="pf-resume" type="file" accept=".pdf,.hwp,.hwpx,.doc,.docx" disabled={uploading} onChange={(e) => onFile(e.target.files?.[0])} />
          </Field>
          <Field label="포트폴리오 URL"><Input id="pf-portfolio" type="url" inputMode="url" placeholder="https://" value={p.portfolio_url ?? ''} onChange={(e) => set({ portfolio_url: e.target.value.trim() || null })} /></Field>
          <Field label="자기소개"><TextArea id="pf-intro" rows={5} placeholder="맡았던 일, 잘하는 일을 짧게 적어 주세요." value={p.intro} onChange={(e) => set({ intro: e.target.value })} /></Field>
        </div></Card>
      </Section>

      <div style={{ height: 16 }} />
      {error && <div style={{ marginBottom: 10 }}><ErrorBox message={error} /></div>}
      <div className="sticky-cta">
        <div className="w-cta-info">{dirty ? '저장하지 않은 변경이 있습니다' : exists ? '저장됨' : '아직 저장 전입니다'}{next && <><br /><Link className="link" to={next}>보던 현장으로 돌아가기</Link></>}</div>
        <Button size="lg" disabled={busy || (!dirty && exists)} onClick={onSave}>{busy ? '저장하는 중' : next ? '저장하고 돌아가기' : '저장'}</Button>
      </div>

      <Modal open={!!editing} title={editing && p.careers.some((c) => c.id === editing.id) ? '경력 수정' : '경력 추가'} onClose={() => setEditing(null)}
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>닫기</Button><Button onClick={saveCareer}>경력 반영</Button></>}>
        {editing && <CareerForm c={editing} onChange={setEditing} error={careerError} />}
      </Modal>
      {pasteOpen && <PasteModal onClose={() => setPasteOpen(false)} onApply={applyParsed} />}
    </Page>
  )
}

function CareerForm({ c, onChange, error }: { c: Career; onChange: (c: Career) => void; error: string | null }) {
  const set = (patch: Partial<Career>) => onChange({ ...c, ...patch })
  return (
    <div className="form">
      <Field label="회사"><Input id="cr-company" placeholder="예: 예시엔지니어링" value={c.company} onChange={(e) => set({ company: e.target.value })} /></Field>
      <Field label="프로젝트"><Input id="cr-project" placeholder="예: 평택 FAB 배관 BIM" value={c.project} onChange={(e) => set({ project: e.target.value })} /></Field>
      <div className="form-row">
        <Field label="분야"><Select id="cr-sector" options={SECTORS} value={c.sector} onChange={(e) => set({ sector: e.target.value as Sector })} /></Field>
        <Field label="발주처 현장 경험" hint="경력 사실로만 표시됩니다."><Select id="cr-client" options={[{ value: '', label: '해당 없음' }, ...CLIENT_TAGS.map((t) => ({ value: t, label: t }))]} value={c.client} onChange={(e) => set({ client: e.target.value })} /></Field>
      </div>
      <Field label="역할"><Input id="cr-role" placeholder="예: MEP 모델러" value={c.role} onChange={(e) => set({ role: e.target.value })} /></Field>
      <div className="form-row">
        <Field label="시작 (YYYY-MM)"><Input id="cr-from" type="month" placeholder="2019-03" value={c.from} onChange={(e) => set({ from: e.target.value })} /></Field>
        <Field label="종료 (YYYY-MM)"><Input id="cr-to" type="month" placeholder="2022-12" disabled={c.to === null} value={c.to ?? ''} onChange={(e) => set({ to: e.target.value })} /></Field>
      </div>
      <Check label="지금도 재직 중" checked={c.to === null} onChange={(v) => set({ to: v ? null : '' })} />
      <div className="box stack-sm">
        <Check label="건설 경력 산입" checked={c.counts_construction} onChange={(v) => set({ counts_construction: v })} />
        <Check label="BIM 경력 산입" checked={c.counts_bim} onChange={(v) => set({ counts_bim: v })} />
        <span className="small muted">등급은 건설 경력과 BIM 경력을 따로 셉니다. 겹치는 기간은 한 번만 계산합니다.</span>
      </div>
      {error && <ErrorBox message={error} />}
    </div>
  )
}

function PasteModal({ onClose, onApply }: { onClose: () => void; onApply: (r: ParsedResume) => void }) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<ParsedResume | null>(null)
  const [pick, setPick] = useState<{ careers: Set<string>; tools: Set<string>; trades: Set<string> }>({ careers: new Set(), tools: new Set(), trades: new Set() })
  const read = () => {
    const r = parseResume(text)
    setFound(r)
    setPick({ careers: new Set(r.careers.map((c) => c.id)), tools: new Set(r.tools), trades: new Set(r.trades) })
  }
  const flip = (k: 'careers' | 'tools' | 'trades', v: string) => setPick((x) => { const s = new Set(x[k]); if (s.has(v)) s.delete(v); else s.add(v); return { ...x, [k]: s } })
  const nothing = found && !found.careers.length && !found.tools.length && !found.trades.length
  const count = pick.careers.size + pick.tools.size + pick.trades.size
  return (
    <Modal open wide title="이력서 붙여넣어 자동 채우기" onClose={onClose}
      footer={found && !nothing
        ? <><Button variant="ghost" onClick={() => setFound(null)}>다시 붙여넣기</Button><Button disabled={count === 0} onClick={() => onApply({ careers: found.careers.filter((c) => pick.careers.has(c.id)), tools: found.tools.filter((t) => pick.tools.has(t)), trades: found.trades.filter((t) => pick.trades.has(t)) })}>고른 {count}개 반영</Button></>
        : <Button disabled={text.trim().length < 10} onClick={read}>내용 읽기</Button>}>
      {!found || nothing ? (
        <div className="stack">
          <p className="small sub">이력서 글을 그대로 붙여넣으세요. 기간(2019.03~2022.12), 툴, 공종을 찾아 후보로 보여드립니다. 글은 서버로 보내지 않습니다.</p>
          <TextArea id="paste-text" rows={9} placeholder={'예)\n2019.03 ~ 2022.12  예시엔지니어링 / 평택 반도체 FAB 배관 BIM / Revit 모델러\n2023.01 ~ 현재  예시디자인 / 청주 FAB 간섭검토 (Navisworks)'} value={text} onChange={(e) => { setText(e.target.value); setFound(null) }} />
          {nothing && <ErrorBox message="기간이나 툴 이름을 찾지 못했습니다. '2019.03 ~ 2022.12 회사 / 프로젝트' 처럼 기간이 들어간 줄을 붙여넣어 주세요." />}
        </div>
      ) : (
        <div className="stack">
          <div className="box box-beam small">자동으로 읽은 내용이니 확인해 주세요. 틀린 항목은 체크를 풀고, 반영한 뒤에도 고칠 수 있습니다.</div>
          {found.careers.length > 0 && (
            <div><b className="small">경력 {found.careers.length}건</b>
              {found.careers.map((c) => (
                <label key={c.id} className="w-cand">
                  <input type="checkbox" checked={pick.careers.has(c.id)} onChange={() => flip('careers', c.id)} />
                  <span className="grow"><b className="num">{ym(c.from)} – {c.to ? ym(c.to) : '재직 중'}</b><span className="small sub" style={{ display: 'block' }}>{[c.company, c.project, c.role].filter(Boolean).join(' / ') || '이름을 찾지 못함 — 반영 뒤 수정해 주세요'}</span><span className="small muted">{c.sector}{c.client ? ` · ${c.client} 현장 경험` : ''}{c.counts_bim ? ' · BIM 경력 산입' : ' · BIM 경력 제외'}</span></span>
                </label>
              ))}
            </div>
          )}
          {found.tools.length > 0 && <div className="stack-sm"><b className="small">툴 (숙련도는 '중'으로 들어갑니다)</b><div className="chips">{found.tools.map((t) => <button key={t} type="button" className={'chip' + (pick.tools.has(t) ? ' on' : '')} aria-pressed={pick.tools.has(t)} onClick={() => flip('tools', t)}>{t}</button>)}</div></div>}
          {found.trades.length > 0 && <div className="stack-sm"><b className="small">공종</b><div className="chips">{found.trades.map((t) => <button key={t} type="button" className={'chip' + (pick.trades.has(t) ? ' on' : '')} aria-pressed={pick.trades.has(t)} onClick={() => flip('trades', t)}>{t}</button>)}</div></div>}
        </div>
      )}
    </Modal>
  )
}
