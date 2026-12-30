// /admin/matching 매칭 현황: 전체 지원 표 + 배정 충돌
import { useState } from 'react'
import { api } from '@/api'
import type { AppStage, Application, Site } from '@/types'
import { STAGE_LABEL } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { timeAgo, ymd } from '@/lib/format'
import { Button, Empty, Input, Page, Pill, Select, StagePill, Stat, Table, Tabs } from '@/ui'
import { ContactView, QueryState, Toolbar, byId, daysSince, pct, useAct, useTabParam } from '../parts/common'

const TABS = ['all', 'conflict'] as const
const STAGES: AppStage[] = ['applied', 'reviewing', 'picked', 'confirmed', 'rejected', 'withdrawn']
/** 인력 화면의 내 지원 목록 경로 */
const WORKER_APPS = '/me/applications'

async function load() {
  const [apps, sites, companies, users] = await Promise.all([api.db.list('applications', { order: { col: 'created_at', asc: false } }), api.db.list('sites'), api.db.list('companies'), api.db.list('users', { eq: { role: 'worker' } })])
  return { apps, sites, companies, users }
}
const overlap = (a: Site, b: Site) => !!a.start_date && !!b.start_date && a.start_date <= b.end_date && b.start_date <= a.end_date

export default function Matching() {
  const q = useQuery(load)
  const [tab, setTab] = useTabParam(TABS, 'all')
  const { busy, act } = useAct()
  const [kw, setKw] = useState('')
  const [stage, setStage] = useState('')
  const [siteId, setSiteId] = useState('')
  const [sent, setSent] = useState<string[]>([])
  const d = q.data

  let body = null
  if (d) {
    const sMap = byId(d.sites), cMap = byId(d.companies), uMap = byId(d.users)
    const wname = (id: string) => uMap.get(id)?.name ?? '(탈퇴)'
    const k = kw.trim().toLowerCase()
    const rows = d.apps.filter((a) => (!stage || a.stage === stage) && (!siteId || a.site_id === siteId) &&
      (!k || (wname(a.worker_id) + ' ' + (sMap.get(a.site_id)?.title ?? '') + ' ' + (cMap.get(a.company_id)?.name ?? '')).toLowerCase().includes(k)))

    // 배정 충돌: 한 인력이 기간이 겹치는 두 현장에서 픽·확정
    const held = d.apps.filter((a) => a.stage === 'picked' || a.stage === 'confirmed')
    const conflicts: { key: string; a: Application; b: Application; sa: Site; sb: Site }[] = []
    for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) {
      const a = held[i], b = held[j]
      if (a.worker_id !== b.worker_id || a.site_id === b.site_id) continue
      const sa = sMap.get(a.site_id), sb = sMap.get(b.site_id)
      if (sa && sb && overlap(sa, sb)) conflicts.push({ key: [a.id, b.id].sort().join('|'), a, b, sa, sb })
    }
    const alertAll = (c: (typeof conflicts)[number]) => act(async () => {
      const w = wname(c.a.worker_id)
      await notify(c.a.worker_id, '배정이 겹칩니다', `"${c.sa.title}"와 "${c.sb.title}"의 근무 기간이 겹칩니다. 한 곳을 정해 다른 쪽에 알려 주세요.`, WORKER_APPS)
      for (const [app, site, other] of [[c.a, c.sa, c.sb], [c.b, c.sb, c.sa]] as const) {
        const owner = cMap.get(app.company_id)?.owner_id
        if (owner) await notify(owner, '배정 충돌 확인이 필요합니다', `${w} 님이 "${site.title}"과 기간이 겹치는 다른 현장(${ymd(other.start_date)}–${ymd(other.end_date)})에서도 픽·확정 단계에 있습니다. 투입 여부를 본인에게 확인해 주세요.`, `/biz/sites/${site.id}`)
      }
      setSent((x) => [...x, c.key])
    }, '인력과 두 기업에 알림을 보냈습니다')

    const live = d.apps.filter((a) => a.stage !== 'withdrawn')
    body = (
      <>
        <div className="grid4" style={{ marginBottom: 16 }}>
          <Stat label="전체 지원" value={d.apps.length + '건'} />
          <Stat label="답을 기다리는 지원" value={d.apps.filter((a) => a.stage === 'applied').length + '건'} hint="새 지원 단계" />
          <Stat label="픽 · 확정" value={`${d.apps.filter((a) => a.stage === 'picked').length} · ${d.apps.filter((a) => a.stage === 'confirmed').length}`} hint={`확정 전환율 ${pct(d.apps.filter((a) => a.stage === 'confirmed').length, live.length)}%`} />
          <Stat label="배정 충돌" value={conflicts.length + '건'} />
        </div>
        <Tabs tabs={[{ key: 'all', label: '전체 지원', count: d.apps.length }, { key: 'conflict', label: '배정 충돌', count: conflicts.length }]} value={tab} onChange={setTab} />
        {tab === 'all' ? (
          <>
            <Toolbar>
              <Input id="a-match-kw" className="a-search" placeholder="인력, 현장, 기업 이름" value={kw} onChange={(e) => setKw(e.target.value)} />
              <Select id="a-match-stage" aria-label="단계" value={stage} onChange={(e) => setStage(e.target.value)} options={[{ value: '', label: '단계 전체' }, ...STAGES.map((s) => ({ value: s, label: STAGE_LABEL[s] }))]} />
              <Select id="a-match-site" aria-label="현장" value={siteId} onChange={(e) => setSiteId(e.target.value)} options={[{ value: '', label: '현장 전체' }, ...d.sites.filter((s) => d.apps.some((a) => a.site_id === s.id)).map((s) => ({ value: s.id, label: s.title }))]} />
              <span className="a-count num">{rows.length}건</span>
            </Toolbar>
            {rows.length === 0 ? <Empty title={d.apps.length ? '조건에 맞는 지원이 없습니다' : '아직 지원이 없습니다'} /> : (
              <Table head={['현장', '기업', '인력', '지원 등급', '단계', '적합도', '경과', '최근 변경']}>
                {rows.map((a) => {
                  const days = daysSince(a.created_at)
                  const stale = a.stage === 'applied' && days >= 1
                  return (
                    <tr key={a.id}>
                      <td className="strong">{sMap.get(a.site_id)?.title ?? '(삭제된 현장)'}</td>
                      <td>{cMap.get(a.company_id)?.name ?? '-'}</td>
                      <td>{wname(a.worker_id)}{a.team_id && <> <Pill>팀</Pill></>}</td>
                      <td>{a.grade}</td>
                      <td><StagePill stage={a.stage} /></td>
                      <td><span className="fit">{a.fit}%</span></td>
                      <td className="num a-nowrap">{days}일{stale && <> <Pill tone="warn">회신 지연</Pill></>}</td>
                      <td className="small muted a-nowrap">{timeAgo(a.updated_at)}</td>
                    </tr>
                  )
                })}
              </Table>
            )}
          </>
        ) : conflicts.length === 0 ? <Empty title="기간이 겹치는 배정이 없습니다">한 인력이 겹치는 기간의 두 현장에서 픽·확정되면 여기에 뜹니다.</Empty> : (
          <Table head={['인력', '현장 1', '현장 2', '연락처', '']}>
            {conflicts.map((c) => (
              <tr key={c.key}>
                <td className="strong">{wname(c.a.worker_id)}</td>
                {([[c.a, c.sa], [c.b, c.sb]] as const).map(([app, s]) => (
                  <td key={app.id}>{s.title} <StagePill stage={app.stage} /><div className="a-sub num">{cMap.get(app.company_id)?.name ?? '-'} · {ymd(s.start_date)}–{ymd(s.end_date)}</div></td>
                ))}
                <td><ContactView userId={c.a.worker_id} /></td>
                <td><div className="a-acts">{sent.includes(c.key) ? <Pill tone="ok">알림 보냄</Pill> : <Button size="sm" variant="dark" disabled={busy} onClick={() => alertAll(c)}>세 곳에 알림 보내기</Button>}</div></td>
              </tr>
            ))}
          </Table>
        )}
      </>
    )
  }
  return <Page title="매칭 현황" sub="지원 흐름 전체와, 한 사람이 두 현장에 겹쳐 배정된 경우를 봅니다."><QueryState q={q}>{body}</QueryState></Page>
}
