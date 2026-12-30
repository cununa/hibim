// /admin/companies 기업 심사
import { useEffect, useState } from 'react'
import { api } from '@/api'
import type { Company } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { today, ymd } from '@/lib/format'
import { Button, Empty, Field, Input, KV, Modal, Page, Pill, Table, Tabs, type Tone } from '@/ui'
import { ContactView, QueryState, ReasonModal, addDays, byId, useAct, useIdParam, useTabParam } from '../parts/common'

const TABS = ['pending', 'approved', 'rejected'] as const
type Tab = (typeof TABS)[number]
const LABEL: Record<Tab, string> = { pending: '심사 대기', approved: '승인', rejected: '반려' }
const TONE: Record<Tab, Tone> = { pending: 'warn', approved: 'ok', rejected: 'bad' }

async function load() {
  const [companies, users, sites] = await Promise.all([api.db.list('companies', { order: { col: 'created_at', asc: false } }), api.db.list('users'), api.db.list('sites')])
  return { companies, users, sites }
}

export default function Companies() {
  const q = useQuery(load)
  const [tab, setTab] = useTabParam(TABS, 'pending')
  const [openId, setOpenId] = useIdParam()
  const { busy, act } = useAct()
  const [rejecting, setRejecting] = useState<Company | null>(null)
  const d = q.data
  const current = d?.companies.find((c) => c.id === openId) ?? null

  const approve = (c: Company) => act(async () => {
    await api.db.update('companies', c.id, { verified: 'approved', reject_reason: null })
    await notify(c.owner_id, '기업 심사가 승인되었습니다', `${c.name} 이름으로 현장을 등록할 수 있습니다.`, '/biz/company')
    setOpenId(null); q.reload()
  }, `${c.name} 승인했습니다`)
  const reject = (c: Company, reason: string) => act(async () => {
    await api.db.update('companies', c.id, { verified: 'rejected', reject_reason: reason })
    await notify(c.owner_id, '기업 심사가 반려되었습니다', `사유: ${reason} — 기업 정보를 고친 뒤 다시 요청해 주세요.`, '/biz/company')
    setRejecting(null); setOpenId(null); q.reload()
  }, `${c.name} 반려했습니다`)

  let body = null
  if (d) {
    const users = byId(d.users)
    const rows = d.companies.filter((c) => c.verified === tab)
    const siteCount = (id: string) => d.sites.filter((s) => s.company_id === id).length
    body = (
      <>
        <Tabs tabs={TABS.map((k) => ({ key: k, label: LABEL[k], count: d.companies.filter((c) => c.verified === k).length }))} value={tab} onChange={setTab} />
        {rows.length === 0 ? <Empty title={tab === 'pending' ? '심사를 기다리는 기업이 없습니다' : `${LABEL[tab]} 기업이 없습니다`} /> : (
          <Table head={['기업', '구분', '사업자번호', '담당자', '신청일', '현장', '인재풀 열람권', '']}>
            {rows.map((c) => (
              <tr key={c.id}>
                <td><button type="button" className="a-title" onClick={() => setOpenId(c.id)}>{c.name}</button>{c.verified === 'rejected' && c.reject_reason && <div className="a-sub">반려: {c.reject_reason}</div>}</td>
                <td>{c.kind}</td>
                <td className="num a-nowrap">{c.biz_no || <Pill tone="warn">없음</Pill>}</td>
                <td>{c.manager_name || users.get(c.owner_id)?.name || '-'}</td>
                <td className="num a-nowrap">{ymd(c.created_at)}</td>
                <td className="num">{siteCount(c.id)}</td>
                <td className="num a-nowrap">{c.talent_pass_until ? (c.talent_pass_until >= today() ? ymd(c.talent_pass_until) + ' 까지' : <span className="muted">만료 {ymd(c.talent_pass_until)}</span>) : <span className="muted">없음</span>}</td>
                <td><div className="a-acts">
                  {c.verified !== 'approved' && <Button size="sm" disabled={busy} onClick={() => approve(c)}>승인</Button>}
                  {c.verified === 'pending' && <Button size="sm" variant="danger" disabled={busy} onClick={() => setRejecting(c)}>반려</Button>}
                  <Button size="sm" variant="ghost" onClick={() => setOpenId(c.id)}>상세</Button>
                </div></td>
              </tr>
            ))}
          </Table>
        )}
        {current && <Detail c={current} ownerName={users.get(current.owner_id)?.name ?? ''} sites={siteCount(current.id)} busy={busy}
          onClose={() => setOpenId(null)} onApprove={() => approve(current)} onReject={() => setRejecting(current)}
          onPass={(until) => act(async () => { await api.db.update('companies', current.id, { talent_pass_until: until }); q.reload() }, until ? `열람권 만료일을 ${ymd(until)}로 바꿨습니다` : '열람권을 없앴습니다')} />}
        <ReasonModal open={!!rejecting} title={`${rejecting?.name ?? ''} 반려`} label="반려 사유" confirmLabel="반려하고 알리기" placeholder="예: 사업자등록번호가 조회되지 않습니다."
          onClose={() => setRejecting(null)} onSubmit={(r) => reject(rejecting!, r)} />
      </>
    )
  }
  return <Page title="기업 심사" sub="사업자 정보를 확인하고 승인하면 현장을 등록할 수 있게 됩니다."><QueryState q={q}>{body}</QueryState></Page>
}

function Detail({ c, ownerName, sites, busy, onClose, onApprove, onReject, onPass }: {
  c: Company; ownerName: string; sites: number; busy: boolean
  onClose: () => void; onApprove: () => void; onReject: () => void; onPass: (until: string | null) => void
}) {
  const [until, setUntil] = useState(c.talent_pass_until ?? '')
  useEffect(() => { setUntil(c.talent_pass_until ?? '') }, [c.id, c.talent_pass_until])
  const base = c.talent_pass_until && c.talent_pass_until > today() ? c.talent_pass_until : today()
  return (
    <Modal open wide title={<>{c.name} <Pill tone={TONE[c.verified]}>{LABEL[c.verified]}</Pill></>} onClose={onClose} footer={
      <>
        <Button variant="ghost" onClick={onClose}>닫기</Button>
        {c.verified !== 'rejected' && <Button variant="danger" disabled={busy} onClick={onReject}>반려</Button>}
        {c.verified !== 'approved' && <Button disabled={busy} onClick={onApprove}>승인</Button>}
      </>
    }>
      <div className="a-detail">
        <KV items={[
          ['사업자등록번호', <span className="num">{c.biz_no || '입력 없음'}</span>],
          ['구분', c.kind],
          ['담당자', c.manager_name || '-'],
          ['계정 이름', ownerName || '-'],
          ['연락처', <ContactView userId={c.owner_id} auto />],
          ['신청일', ymd(c.created_at)],
          ['등록 현장', sites + '곳'],
        ]} />
        <div><h4>소개</h4><p className="a-desc">{c.intro || '소개를 적지 않았습니다.'}</p></div>
        {c.reject_reason && <div className="errorbox">반려 사유: {c.reject_reason}</div>}
        <div>
          <h4>인재풀 열람권 만료일</h4>
          <div className="a-inline">
            <Field label="만료일"><Input id="a-pass-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></Field>
            <Button variant="ghost" onClick={() => setUntil(addDays(base, 30))}>+30일</Button>
            <Button variant="dark" disabled={busy || until === (c.talent_pass_until ?? '')} onClick={() => onPass(until || null)}>만료일 저장</Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
