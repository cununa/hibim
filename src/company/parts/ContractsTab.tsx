// 계약·서류 탭: 확정자별 계약 작성·회사 서명, 필요 서류 체크리스트, CV 내보내기
import { payOrTbd } from '@/lib/format'
import { termsOf } from '@/lib/terms'
import { useState } from 'react'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { benefitTags, nowIso, pay, ymd } from '@/lib/format'
import { Button, Card, Empty, ErrorBox, Field, GradePill, Input, Loading, Modal, Pill, Select, TextArea, useToast } from '@/ui'
import type { Application, Company, Contract, DocItem } from '@/types'
import type { Tone } from '@/ui'
import { nameOf } from '../lib'
import type { BoardData } from './boardData'
import { CvExport } from './CvExport'

const DOC_TONE: Record<DocItem['status'], [string, Tone]> = { missing: ['미제출', 'mute'], uploaded: ['확인 필요', 'warn'], approved: ['승인', 'ok'], rejected: ['반려', 'bad'] }
type Form = Pick<Contract, 'kind' | 'pay' | 'start_date' | 'end_date' | 'terms'>

export function ContractsTab({ data, company }: { data: BoardData; company: Company }) {
  const toast = useToast()
  const { site } = data
  const [cv, setCv] = useState(false)
  const [editing, setEditing] = useState<Application | null>(null)
  const [form, setForm] = useState<Form>({ kind: '기술용역', pay: 0, start_date: '', end_date: '', terms: '' })
  const [busy, setBusy] = useState(false)
  const confirmed = data.apps.filter((a) => a.stage === 'confirmed')
  const q = useQuery(async () => {
    const [contracts, docs] = await Promise.all([
      api.db.list('contracts', { eq: { site_id: site.id } }),
      api.db.list('documents', { eq: { company_id: company.id } }),
    ])
    return { contracts, docs }
  }, [site.id])

  if (q.loading && !q.data) return <Loading />
  if (q.error || !q.data) return <ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} />
  const { contracts, docs } = q.data

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    try { await fn(); toast(ok); q.reload() }
    catch (e) { toast((e as Error).message || '처리하지 못했습니다. 다시 시도해 주세요.', 'bad') }
    finally { setBusy(false) }
  }

  function openForm(a: Application) {
    const pos = termsOf(a, site)
    const tags = benefitTags(site.benefits)
    setForm({
      kind: '기술용역', pay: 0, start_date: pos.start_date, end_date: pos.end_date,
      terms: [
        `근무지: ${site.country} ${site.region}`,
        `근무 형태: ${site.work_pattern}`,
        `급여: 당사자 간 별도 합의에 따름. ${pos.pay_day} 지급. 월 중 투입·종료 시 출근일 기준 일할 계산.`,
        tags.length ? `지원 조건: ${tags.join(', ')}` : '',
        site.benefits.housing !== 'none' && site.benefits.housing_note ? `숙소: ${site.benefits.housing_note}` : '',
        site.benefits.meals !== 'none' && site.benefits.meal_note ? `식사: ${site.benefits.meal_note}` : '',
      ].filter(Boolean).join('\n'),
    })
    setEditing(a)
  }
  const formError = form.pay !== 0 && form.pay < 100 ? '급여는 만원 단위 월급으로 적거나, 비워 두면 "별도 합의"로 들어갑니다.' : !form.start_date || !form.end_date || form.end_date <= form.start_date ? '종료일은 시작일보다 뒤여야 합니다.' : null

  const createContract = () => run(async () => {
    if (!editing) return
    await api.db.insert('contracts', { application_id: editing.id, site_id: site.id, company_id: company.id, worker_id: editing.worker_id, ...form, terms: form.terms.trim(), company_signed_at: null, worker_signed_at: null })
    setEditing(null)
  }, '계약서를 만들었습니다. 회사 서명을 하면 인력에게 전달됩니다.')

  const sign = (c: Contract) => run(async () => {
    await api.db.update('contracts', c.id, { company_signed_at: nowIso() })
    await notify(c.worker_id, '계약서가 도착했습니다', `${site.title} · ${c.kind} · 급여 ${payOrTbd(c.pay)}. 내용을 확인하고 서명해 주세요.`, '/me/work')
  }, '회사 서명을 마쳤습니다. 인력에게 서명을 요청했습니다.')

  const requestDocs = (a: Application) => run(async () => {
    const have = new Set(docs.filter((d) => d.application_id === a.id).map((d) => d.name))
    const need = site.required_docs.filter((n) => !have.has(n))
    for (const name of need) await api.db.insert('documents', { application_id: a.id, worker_id: a.worker_id, company_id: company.id, name, status: 'missing', file_name: null, updated_at: nowIso() })
    if (need.length) await notify(a.worker_id, '서류를 제출해 주세요', `${site.title} · ${need.join(', ')}`, '/me/work')
  }, '서류 체크리스트를 만들고 인력에게 알렸습니다.')

  const judge = (d: DocItem, status: 'approved' | 'rejected') => run(async () => {
    await api.db.update('documents', d.id, { status, updated_at: nowIso() })
    if (status === 'rejected') await notify(d.worker_id, '서류를 다시 올려 주세요', `${site.title} · ${d.name} 이(가) 반려되었습니다.`, '/me/work')
  }, status === 'approved' ? '서류를 승인했습니다.' : '서류를 반려하고 인력에게 알렸습니다.')

  return (
    <div className="stack">
      <div className="row-between wrap">
        <span className="small sub">확정 {confirmed.length}명 · 필요 서류 {site.required_docs.length}종{site.required_docs.length > 0 && ` (${site.required_docs.join(', ')})`}</span>
        <Button variant="ghost" size="sm" onClick={() => setCv(true)} id="cv-open">CV 내보내기</Button>
      </div>

      {confirmed.length === 0 ? <Empty title="확정한 인원이 없습니다">보드에서 인원을 확정하면 여기서 계약과 서류를 진행합니다.</Empty> : (
        <Card pad={false}>
          {confirmed.map((a) => {
            const c = contracts.find((x) => x.application_id === a.id)
            const mine = docs.filter((d) => d.application_id === a.id)
            const missing = site.required_docs.filter((n) => !mine.some((d) => d.name === n))
            return (
              <div key={a.id} className="b-person" data-person={a.id} style={{ gridTemplateColumns: '1fr' }}>
                <div className="row-between wrap">
                  <span className="row"><b>{nameOf(data.users, a.worker_id)}</b><GradePill grade={a.grade} /></span>
                  {!c ? <Button size="sm" disabled={busy} onClick={() => openForm(a)}>계약 만들기</Button>
                    : !c.company_signed_at ? <Button size="sm" disabled={busy} onClick={() => sign(c)}>회사 서명</Button>
                    : c.worker_signed_at ? <Pill tone="ok">양측 서명 완료</Pill> : <Pill tone="warn">인력 서명 대기</Pill>}
                </div>
                {c ? (
                  <div className="small sub">
                    {c.kind === '근로계약' ? '근로계약(직접 고용)' : '기술용역'} · 급여 {payOrTbd(c.pay)} · {ymd(c.start_date)}–{ymd(c.end_date)}
                    {c.company_signed_at && <> · 회사 서명 {ymd(c.company_signed_at)}</>}{c.worker_signed_at && <> · 인력 서명 {ymd(c.worker_signed_at)}</>}
                  </div>
                ) : <div className="small muted">계약서가 아직 없습니다.</div>}
                <div className="stack-sm">
                  {mine.map((d) => (
                    <div key={d.id} className="row-between small">
                      <span className="row wrap"><Pill tone={DOC_TONE[d.status][1]}>{DOC_TONE[d.status][0]}</Pill>{d.name}{d.file_name && <span className="muted">· {d.file_name}</span>}</span>
                      {d.status === 'uploaded' && (
                        <span className="row">
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => judge(d, 'rejected')}>반려</Button>
                          <Button size="sm" variant="dark" disabled={busy} onClick={() => judge(d, 'approved')}>승인</Button>
                        </span>
                      )}
                    </div>
                  ))}
                  {site.required_docs.length === 0 ? <span className="small muted">이 공고에는 필요 서류가 없습니다.</span>
                    : missing.length > 0 && <div><Button size="sm" variant="ghost" disabled={busy} onClick={() => requestDocs(a)}>서류 체크리스트 만들기 ({missing.length}종)</Button></div>}
                </div>
              </div>
            )
          })}
        </Card>
      )}

      <Modal open={!!editing} title={editing ? `${nameOf(data.users, editing.worker_id)} 님 계약` : ''} onClose={() => setEditing(null)}
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>닫기</Button><Button id="contract-save" disabled={busy || !!formError} onClick={createContract}>계약서 만들기</Button></>}>
        <div className="form">
          <div className="form-row">
            <Field label="계약 종류"><Select id="contract-kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Contract['kind'] })} options={[{ value: '기술용역', label: '기술용역' }, { value: '근로계약', label: '근로계약(직접 고용)' }]} /></Field>
            <Field label="급여(만원/월, 선택)" hint="비워 두면 계약서에 '별도 합의'로 들어갑니다. 금액은 사이트 밖에서 정해도 됩니다."><Input id="contract-pay" type="number" min={0} step={10} value={form.pay || ''} onChange={(e) => setForm({ ...form, pay: Number(e.target.value) || 0 })} /></Field>
          </div>
          <div className="form-row">
            <Field label="시작일"><Input id="contract-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></Field>
            <Field label="종료일"><Input id="contract-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></Field>
          </div>
          <Field label="조건" hint="공고 내용으로 미리 채웠습니다. 실제 합의한 내용으로 고치세요." error={formError}>
            <TextArea id="contract-terms" rows={7} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <CvExport open={cv} data={data} onClose={() => setCv(false)} />
    </div>
  )
}
