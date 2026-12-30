// /admin/reports 신고·분쟁 + 출역 이의
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { Attendance, Report } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { prorate, timeAgo, ymd } from '@/lib/format'
import { Button, Empty, Page, Pill, Table, Tabs } from '@/ui'
import { ContactView, QueryState, ReasonModal, byId, useAct, useTabParam } from '../parts/common'

const TABS = ['open', 'resolved', 'attendance'] as const
const T_LABEL: Record<Report['target_type'], string> = { site: '현장', company: '기업', worker: '인력' }

async function load() {
  const [reports, attendance, users, sites, companies] = await Promise.all([
    api.db.list('reports', { order: { col: 'created_at', asc: false } }), api.db.list('attendance', { eq: { status: 'disputed' } }),
    api.db.list('users'), api.db.list('sites'), api.db.list('companies'),
  ])
  return { reports, attendance, users, sites, companies }
}

export default function Reports() {
  const q = useQuery(load)
  const [tab, setTab] = useTabParam(TABS, 'open')
  const { busy, act } = useAct()
  const [resolving, setResolving] = useState<Report | null>(null)
  const [sent, setSent] = useState<string[]>([])
  const d = q.data

  const resolve = (r: Report, text: string) => act(async () => {
    await api.db.update('reports', r.id, { status: 'resolved', resolution: text })
    await notify(r.reporter_id, '신고가 처리되었습니다', `처리 내용: ${text}`, '/notifications')
    setResolving(null); q.reload()
  }, '해결로 처리했습니다')

  let body = null
  if (d) {
    const uMap = byId(d.users), sMap = byId(d.sites), cMap = byId(d.companies)
    const target = (r: Report) => {
      if (r.target_type === 'site') { const s = sMap.get(r.target_id); return { name: s?.title ?? '(삭제된 현장)', to: s ? `/admin/sites?tab=${s.status}&id=${s.id}` : null } }
      if (r.target_type === 'company') { const c = cMap.get(r.target_id); return { name: c?.name ?? '(삭제된 기업)', to: c ? `/admin/companies?tab=${c.verified}&id=${c.id}` : null } }
      const u = uMap.get(r.target_id); return { name: u?.name ?? '(탈퇴한 인력)', to: u ? `/admin/verify?tab=all&id=${u.id}` : null }
    }
    const rows = d.reports.filter((r) => r.status === tab)
    const nudge = (a: Attendance) => act(async () => {
      const site = sMap.get(a.site_id), owner = cMap.get(a.company_id)?.owner_id
      const body = `${site?.title ?? '현장'} ${a.month.replace('-', '.')} 출역 ${a.work_days}/${a.total_days}일에 이의가 있습니다. 운영자가 확인 중이니 근거(출입 기록 등)를 준비해 주세요.`
      if (owner) await notify(owner, '출역 이의 확인 요청', body, `/biz/sites/${a.site_id}`)
      await notify(a.worker_id, '출역 이의를 확인하고 있습니다', body, '/notifications')
      setSent((x) => [...x, a.id])
    }, '기업과 인력에 알림을 보냈습니다')

    body = (
      <>
        <Tabs tabs={[
          { key: 'open', label: '열린 신고', count: d.reports.filter((r) => r.status === 'open').length },
          { key: 'resolved', label: '해결', count: d.reports.filter((r) => r.status === 'resolved').length },
          { key: 'attendance', label: '출역 이의', count: d.attendance.length },
        ]} value={tab} onChange={setTab} />
        {tab === 'attendance' ? (
          d.attendance.length === 0 ? <Empty title="이의가 접수된 출역 내역이 없습니다" /> : (
            <Table head={['현장', '기업', '인력', '월', '출근 / 근무일', '일할 금액', '이의 내용', '연락처', '']}>
              {d.attendance.map((a) => (
                <tr key={a.id}>
                  <td className="strong">{sMap.get(a.site_id)?.title ?? '-'}</td>
                  <td>{cMap.get(a.company_id)?.name ?? '-'}</td>
                  <td>{uMap.get(a.worker_id)?.name ?? '-'}</td>
                  <td className="num">{a.month.replace('-', '.')}</td>
                  <td className="num">{a.work_days} / {a.total_days}일</td>
                  <td className="num a-nowrap">{prorate(a.monthly_pay, a.work_days, a.total_days).toLocaleString('ko-KR')}만<div className="a-sub">월 {a.monthly_pay.toLocaleString('ko-KR')}만 기준</div></td>
                  <td className="small">{a.note || <span className="muted">내용 없음</span>}</td>
                  <td><ContactView userId={a.worker_id} /></td>
                  <td><div className="a-acts">{sent.includes(a.id) ? <Pill tone="ok">알림 보냄</Pill> : <Button size="sm" variant="dark" disabled={busy} onClick={() => nudge(a)}>양쪽에 확인 요청</Button>}</div></td>
                </tr>
              ))}
            </Table>
          )
        ) : rows.length === 0 ? <Empty title={tab === 'open' ? '열린 신고가 없습니다' : '해결된 신고가 없습니다'} /> : (
          <Table head={['접수', '신고자', '대상', '신고 내용', tab === 'open' ? '' : '처리 내용']}>
            {rows.map((r) => {
              const t = target(r)
              return (
                <tr key={r.id}>
                  <td className="small a-nowrap"><span className="num">{ymd(r.created_at)}</span><div className="a-sub">{timeAgo(r.created_at)}</div></td>
                  <td>{uMap.get(r.reporter_id)?.name ?? '-'}</td>
                  <td><Pill>{T_LABEL[r.target_type]}</Pill> {t.to ? <Link className="link" to={t.to}>{t.name}</Link> : t.name}</td>
                  <td className="small">{r.reason}</td>
                  {tab === 'open'
                    ? <td><div className="a-acts">{t.to && <Link className="btn btn-ghost btn-sm" to={t.to}>대상 보기</Link>}<Button size="sm" disabled={busy} onClick={() => setResolving(r)}>처리 기록</Button></div></td>
                    : <td className="small">{r.resolution || '-'}</td>}
                </tr>
              )
            })}
          </Table>
        )}
        <ReasonModal open={!!resolving} title="신고 처리" label="처리 내용" confirmLabel="기록하고 해결" placeholder="예: 공고 문구를 고치게 했고 기업에 경고했습니다."
          onClose={() => setResolving(null)} onSubmit={(t) => resolve(resolving!, t)} />
      </>
    )
  }
  return <Page title="신고·분쟁" sub="처리 내용을 적으면 신고자에게 그대로 전달됩니다."><QueryState q={q}>{body}</QueryState></Page>
}
