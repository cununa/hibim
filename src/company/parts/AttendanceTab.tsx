// 출역·정산 탭: 월별 출근일 입력 → 일할 금액, 인력 확인 상태, 정산 완료
import { useEffect, useState } from 'react'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { pay, prorate, today } from '@/lib/format'
import { Button, Card, Empty, ErrorBox, Field, GradePill, Input, Loading, Pill, useToast } from '@/ui'
import type { Application, Attendance, Company } from '@/types'
import type { Tone } from '@/ui'
import { nameOf, weekdaysIn } from '../lib'
import type { BoardData } from './boardData'

const ST: Record<Attendance['status'], [string, Tone]> = { submitted: ['인력 확인 대기', 'warn'], worker_ok: ['인력 확인 완료', 'ok'], disputed: ['이의 제기', 'bad'], settled: ['정산 완료', 'blue'] }
const man = (n: number) => `${n.toLocaleString('ko-KR')}만`

export function AttendanceTab({ data, company }: { data: BoardData; company: Company }) {
  const toast = useToast()
  const { site } = data
  const [month, setMonth] = useState(today().slice(0, 7))
  const [input, setInput] = useState<Record<string, { work: string; total: string }>>({})
  const [busy, setBusy] = useState(false)
  const confirmed = data.apps.filter((a) => a.stage === 'confirmed')
  const q = useQuery(async () => {
    const [rows, contracts] = await Promise.all([
      api.db.list('attendance', { eq: { site_id: site.id } }),
      api.db.list('contracts', { eq: { site_id: site.id } }),
    ])
    return { rows, contracts }
  }, [site.id])

  const rowOf = (a: Application) => q.data?.rows.find((r) => r.application_id === a.id && r.month === month)
  const monthlyOf = (a: Application) => q.data?.contracts.find((c) => c.application_id === a.id)?.pay ?? site.positions.find((p) => p.grade === a.grade)?.pay ?? 0

  useEffect(() => {
    if (!q.data) return
    const base = String(weekdaysIn(month))
    const next: Record<string, { work: string; total: string }> = {}
    for (const a of confirmed) {
      const r = rowOf(a)
      next[a.id] = r ? { work: String(r.work_days), total: String(r.total_days) } : { work: base, total: base }
    }
    setInput(next)
  }, [month, q.data, data.apps]) // eslint-disable-line react-hooks/exhaustive-deps

  if (q.loading && !q.data) return <Loading />
  if (q.error || !q.data) return <ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} />

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    try { await fn(); toast(ok); q.reload() }
    catch (e) { toast((e as Error).message || '저장하지 못했습니다. 다시 시도해 주세요.', 'bad') }
    finally { setBusy(false) }
  }

  const submit = (a: Application) => {
    const v = input[a.id]
    const work = Number(v?.work), total = Number(v?.total)
    if (!(total > 0) || !(work >= 0) || work > total) { toast('출근일은 0 이상, 근무일수 이하로 입력해 주세요.', 'bad'); return }
    const monthly = monthlyOf(a)
    const r = rowOf(a)
    return run(async () => {
      if (r) await api.db.update('attendance', r.id, { work_days: work, total_days: total, monthly_pay: monthly, status: 'submitted' })
      else await api.db.insert('attendance', { application_id: a.id, site_id: site.id, company_id: company.id, worker_id: a.worker_id, month, work_days: work, total_days: total, monthly_pay: monthly, status: 'submitted', note: '' })
      await notify(a.worker_id, '출역 내역을 확인해 주세요', `${site.title} · ${month.replace('-', '.')} · ${work}/${total}일 · ${man(prorate(monthly, work, total))}원`, '/me/work')
    }, '출역을 저장하고 인력에게 확인을 요청했습니다.')
  }
  const settle = (r: Attendance) => run(async () => {
    await api.db.update('attendance', r.id, { status: 'settled' })
    await notify(r.worker_id, '정산이 완료되었습니다', `${site.title} · ${r.month.replace('-', '.')} · ${man(prorate(r.monthly_pay, r.work_days, r.total_days))}원`, '/me/work')
  }, '정산 완료로 바꿨습니다.')

  const monthRows = q.data.rows.filter((r) => r.month === month && confirmed.some((a) => a.id === r.application_id))
  const sum = Math.round(monthRows.reduce((s, r) => s + prorate(r.monthly_pay, r.work_days, r.total_days), 0) * 10) / 10
  const settledSum = Math.round(monthRows.filter((r) => r.status === 'settled').reduce((s, r) => s + prorate(r.monthly_pay, r.work_days, r.total_days), 0) * 10) / 10

  return (
    <div className="stack">
      <div className="row-between wrap">
        <Field label="정산 월"><Input id="att-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} style={{ maxWidth: 180 }} /></Field>
        <div className="box" id="att-sum">
          <span className="small muted">{month.replace('-', '.')} 합계 ({monthRows.length}/{confirmed.length}명 입력)</span>
          <div className="b-total">{man(sum)}원</div>
          <span className="small muted">정산 완료 {man(settledSum)}원</span>
        </div>
      </div>
      <p className="b-hint">일할 금액 = 월 급여 × 출근일 ÷ 그 달 근무일수. 저장하면 인력이 확인하거나 이의를 제기할 수 있습니다.</p>

      {confirmed.length === 0 ? <Empty title="확정한 인원이 없습니다">보드에서 인원을 확정하면 출역을 입력할 수 있습니다.</Empty> : (
        <Card pad={false}>
          {confirmed.map((a) => {
            const r = rowOf(a)
            const v = input[a.id] ?? { work: '', total: '' }
            const monthly = monthlyOf(a)
            const amount = prorate(monthly, Number(v.work) || 0, Number(v.total) || 0)
            const locked = r?.status === 'settled'
            const setV = (patch: Partial<typeof v>) => setInput((x) => ({ ...x, [a.id]: { ...v, ...patch } }))
            return (
              <div key={a.id} className="b-person" style={{ gridTemplateColumns: '1fr' }} data-att={a.id}>
                <div className="row-between wrap">
                  <span className="row"><b>{nameOf(data.users, a.worker_id)}</b><GradePill grade={a.grade} /><span className="muted small">{pay(monthly)}</span></span>
                  {r ? <Pill tone={ST[r.status][1]}>{ST[r.status][0]}</Pill> : <Pill tone="mute">미입력</Pill>}
                </div>
                {r?.status === 'disputed' && <div className="errorbox small">인력이 이의를 제기했습니다{r.note ? `: ${r.note}` : '.'} 일수를 고쳐 다시 저장해 주세요.</div>}
                <div className="b-att">
                  <Field label="출근일"><Input id={`att-work-${a.id}`} type="number" min={0} step={0.5} disabled={locked} value={v.work} onChange={(e) => setV({ work: e.target.value })} /></Field>
                  <Field label="근무일수"><Input id={`att-total-${a.id}`} type="number" min={1} disabled={locked} value={v.total} onChange={(e) => setV({ total: e.target.value })} /></Field>
                  <div><div className="field-label">일할 금액</div><div className="strong num" data-amount>{man(amount)}원</div></div>
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    {!locked && <Button size="sm" variant={r ? 'ghost' : 'primary'} disabled={busy} onClick={() => submit(a)}>{r ? '고쳐서 다시 저장' : '저장하고 확인 요청'}</Button>}
                    {r?.status === 'worker_ok' && <Button size="sm" variant="dark" disabled={busy} onClick={() => settle(r)}>정산 완료</Button>}
                  </div>
                </div>
              </div>
            )
          })}
        </Card>
      )}
    </div>
  )
}
