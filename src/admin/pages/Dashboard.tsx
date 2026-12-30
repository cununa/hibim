// /admin 대시보드: 지금 처리할 것 → 지표 → 회신 지연 → 일별 지원 추이
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { won } from '@/lib/format'
import { Button, Card, Empty, Page, Section, Stat, Table } from '@/ui'
import { Bars, QueryState, byId, pct, useAct } from '../parts/common'

async function load() {
  const [users, companies, sites, apps, profiles, orders, reports, attendance] = await Promise.all([
    api.db.list('users'), api.db.list('companies'), api.db.list('sites'), api.db.list('applications'),
    api.db.list('worker_profiles'), api.db.list('orders'), api.db.list('reports'), api.db.list('attendance'),
  ])
  return { users, companies, sites, apps, profiles, orders, reports, attendance }
}

export default function Dashboard() {
  const q = useQuery(load)
  const { busy, act } = useAct()
  const d = q.data

  let body = null
  if (d) {
    const month = new Date().toISOString().slice(0, 7)
    const queues = [
      { to: '/admin/companies', label: '기업 심사', n: d.companies.filter((c) => c.verified === 'pending').length },
      { to: '/admin/sites', label: '공고 심사', n: d.sites.filter((s) => s.status === 'review').length },
      { to: '/admin/verify', label: '이력 검증 요청', n: d.profiles.filter((p) => p.verify_status === 'requested').length },
      { to: '/admin/orders', label: '입금 확인 대기', n: d.orders.filter((o) => o.status === 'pending').length },
      { to: '/admin/reports', label: '열린 신고', n: d.reports.filter((r) => r.status === 'open').length },
    ]
    const disputed = d.attendance.filter((a) => a.status === 'disputed').length
    const monthApps = d.apps.filter((a) => a.created_at.slice(0, 7) === month)
    const confirmedAt = (a: (typeof d.apps)[number]) => a.history.find((h) => h.stage === 'confirmed')?.at ?? null
    const confirmedAll = d.apps.filter((a) => confirmedAt(a))
    const monthConfirmed = confirmedAll.filter((a) => confirmedAt(a)!.slice(0, 7) === month)
    const active = d.apps.filter((a) => a.stage !== 'withdrawn')
    const fillDays = confirmedAll.map((a) => (new Date(confirmedAt(a)!).getTime() - new Date(a.created_at).getTime()) / 86400000).filter((x) => x >= 0)
    const avgFill = fillDays.length ? Math.round((fillDays.reduce((s, x) => s + x, 0) / fillDays.length) * 10) / 10 : null
    const revenue = d.orders.filter((o) => o.status === 'paid' && (o.paid_at ?? '').slice(0, 7) === month).reduce((s, o) => s + o.amount, 0)

    // 회신 지연: 새 지원 상태로 24시간 넘게 그대로인 건을 기업별로
    const coMap = byId(d.companies), siteMap = byId(d.sites)
    const late = d.apps.filter((a) => a.stage === 'applied' && Date.now() - new Date(a.created_at).getTime() > 86400000)
    const lateBy = new Map<string, typeof late>()
    for (const a of late) lateBy.set(a.company_id, [...(lateBy.get(a.company_id) ?? []), a])
    const lateRows = [...lateBy.entries()].map(([cid, list]) => ({
      company: coMap.get(cid), list,
      oldestH: Math.floor(Math.max(...list.map((a) => Date.now() - new Date(a.created_at).getTime())) / 3600000),
      siteIds: [...new Set(list.map((a) => a.site_id))],
    })).sort((a, b) => b.list.length - a.list.length)
    const nudge = (r: (typeof lateRows)[number]) => act(async () => {
      if (!r.company) throw new Error('기업 정보를 찾을 수 없습니다.')
      await notify(r.company.owner_id, `답을 기다리는 지원자 ${r.list.length}명`, '지원 후 24시간이 지났습니다. 검토하거나 픽해 주세요. 회신이 빠를수록 충원이 빨라집니다.', r.siteIds.length === 1 ? `/biz/sites/${r.siteIds[0]}` : '/biz')
    }, `${r.company?.name ?? '기업'}에 알림을 보냈습니다`)

    // 최근 14일 일별 지원 수
    const days = Array.from({ length: 14 }, (_, i) => {
      const dt = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10)
      return { label: dt.slice(5).replace('-', '.'), value: d.apps.filter((a) => a.created_at.slice(0, 10) === dt).length, strong: i === 13 }
    })
    const total14 = days.reduce((s, x) => s + x.value, 0)

    body = (
      <>
        <div className="a-queue">
          {queues.map((x) => (
            <Link key={x.to} to={x.to} className={'a-qcard ' + (x.n ? 'hot' : 'zero')}>
              <span>{x.label}</span><b>{x.n}</b><em>{x.n ? '처리하러 가기' : '대기 없음'}</em>
            </Link>
          ))}
        </div>
        {disputed > 0 && <p className="small" style={{ marginTop: 10 }}>출역 이의 {disputed}건이 접수되어 있습니다. <Link className="link" to="/admin/reports?tab=attendance">확인하기</Link></p>}

        <Section title="지표">
          <div className="grid4">
            <Stat label="가입 인력" value={d.users.filter((u) => u.role === 'worker').length + '명'} hint={`프로필 작성 ${d.profiles.length}명`} />
            <Stat label="가입 기업" value={d.companies.length + '곳'} hint={`승인 ${d.companies.filter((c) => c.verified === 'approved').length}곳`} />
            <Stat label="게시 중 현장" value={d.sites.filter((s) => s.status === 'open').length + '곳'} />
            <Stat label="이번 달 지원" value={monthApps.length + '건'} />
            <Stat label="이번 달 확정" value={monthConfirmed.length + '명'} hint={`누적 ${confirmedAll.length}명`} />
            <Stat label="지원→확정 전환율" value={pct(confirmedAll.length, active.length) + '%'} hint={`취소 제외 지원 ${active.length}건 기준`} />
            <Stat label="평균 충원 기간" value={avgFill == null ? '-' : avgFill + '일'} hint="지원부터 확정까지" />
            <Stat label="이번 달 결제 매출" value={won(revenue)} hint="입금 확인 기준, VAT 별도" />
          </div>
        </Section>

        <Section title={`회신 지연 ${late.length}건`} right={<Link className="link small" to="/admin/matching">전체 지원 보기</Link>}>
          {lateRows.length === 0 ? <Empty title="24시간 넘게 답이 없는 지원이 없습니다" /> : (
            <Table head={['기업', '기다리는 지원', '현장', '가장 오래된 건', '']}>
              {lateRows.map((r) => (
                <tr key={r.company?.id ?? r.list[0].company_id}>
                  <td className="strong a-min">{r.company?.name ?? '(삭제된 기업)'}</td>
                  <td className="num a-nowrap">{r.list.length}건</td>
                  <td className="small a-wide">{r.siteIds.map((id) => siteMap.get(id)?.title ?? id).join(', ')}</td>
                  <td className="num a-nowrap">{r.oldestH >= 48 ? Math.floor(r.oldestH / 24) + '일' : r.oldestH + '시간'} 경과</td>
                  <td><div className="a-acts"><Button size="sm" variant="dark" disabled={busy || !r.company} onClick={() => nudge(r)}>기업에 알림 보내기</Button></div></td>
                </tr>
              ))}
            </Table>
          )}
        </Section>

        <Section title="최근 14일 지원" right={<span className="small muted num">합계 {total14}건</span>}>
          <Card><Bars data={days} /></Card>
        </Section>

        <Section title="다른 화면">
          <div className="a-links">
            <Link to="/admin/matching">매칭 현황·배정 충돌</Link>
            <Link to="/admin/courses">교육·수료 처리</Link>
            <Link to="/admin/market">시세·통계</Link>
            <Link to="/admin/reports">신고·분쟁</Link>
            <Link to="/admin/users">회원</Link>
          </div>
        </Section>
      </>
    )
  }
  return (
    <Page title="대시보드" sub="지금 처리할 것부터 봅니다." actions={<Button variant="ghost" size="sm" onClick={q.reload}>새로 고침</Button>}>
      <QueryState q={q}>{body}</QueryState>
    </Page>
  )
}
