// 지원 현황
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { STAGE_LABEL, type Application, type AppStage } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { nowIso, timeAgo, ymd } from '@/lib/format'
import { Button, Card, Empty, ErrorBox, Loading, Modal, Page, Pill, StagePill, Tabs, useToast } from '@/ui'
import { companyLabel, errMsg, notifyCompany } from '../parts/data'

type TabKey = 'all' | 'progress' | 'picked' | 'confirmed' | 'done'
const IN_TAB: Record<TabKey, AppStage[]> = { all: ['applied', 'reviewing', 'picked', 'confirmed', 'rejected', 'withdrawn'], progress: ['applied', 'reviewing'], picked: ['picked'], confirmed: ['confirmed'], done: ['rejected', 'withdrawn'] }
const MY_LABEL: Record<AppStage, string> = { ...STAGE_LABEL, applied: '지원 완료' }

export function Applications() {
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<TabKey>('all')
  const [cancel, setCancel] = useState<Application | null>(null)
  const [busy, setBusy] = useState(false)
  const q = useQuery(async () => {
    const apps = await api.db.list('applications', { eq: { worker_id: user!.id }, order: { col: 'created_at', asc: false } })
    const [sites, companies] = await Promise.all([api.db.list('sites'), api.db.list('companies')])
    return { apps, sites: new Map(sites.map((s) => [s.id, s])), companies: new Map(companies.map((c) => [c.id, c])) }
  }, [user?.id])

  async function withdraw() {
    if (!cancel) return
    setBusy(true)
    try {
      await api.db.update('applications', cancel.id, { stage: 'withdrawn', history: [...cancel.history, { stage: 'withdrawn', at: nowIso() }] })
      const site = q.data?.sites.get(cancel.site_id)
      await notifyCompany(cancel.company_id, '지원이 취소되었습니다', `${site?.title ?? '현장'} · ${cancel.grade} 지원자가 지원을 취소했습니다.`, `/biz/sites/${cancel.site_id}`)
      toast('지원을 취소했습니다.'); setCancel(null); q.reload()
    } catch (e) { toast(errMsg(e, '취소하지 못했습니다. 다시 시도해 주세요.'), 'bad') } finally { setBusy(false) }
  }

  const apps = q.data?.apps ?? []
  const n = (k: TabKey) => apps.filter((a) => IN_TAB[k].includes(a.stage)).length
  const shown = apps.filter((a) => IN_TAB[tab].includes(a.stage))

  return (
    <Page narrow title="지원 현황">
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'all', label: '전체', count: n('all') }, { key: 'progress', label: '검토 중', count: n('progress') }, { key: 'picked', label: '픽', count: n('picked') }, { key: 'confirmed', label: '확정', count: n('confirmed') }, { key: 'done', label: '종료', count: n('done') }]} />
      {q.loading && !q.data ? <Loading /> : q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : shown.length === 0 ? (
        <Empty title={tab === 'all' ? '아직 지원한 현장이 없습니다' : '이 단계의 지원이 없습니다'}><Link className="link" to="/">현장 찾으러 가기</Link></Empty>
      ) : (
        <div className="stack">
          {shown.map((a) => {
            const site = q.data!.sites.get(a.site_id)
            return (
              <Card key={a.id}>
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div className="grow">
                    <div className="small sub">{companyLabel(q.data!.companies.get(a.company_id))}</div>
                    <Link to={`/sites/${a.site_id}`} className="site-title">{site?.title ?? '삭제된 현장'}</Link>
                    <div className="small muted">{a.grade} 지원 · 적합도 {a.fit}%{a.team_id ? ' · 팀 동반' : ''} · {timeAgo(a.created_at)}</div>
                  </div>
                  {a.stage === 'applied' ? <Pill tone="blue">지원 완료</Pill> : <StagePill stage={a.stage} />}
                </div>
                {a.message && <p className="small sub" style={{ marginTop: 6 }}>"{a.message}"</p>}
                <ul className="w-tl" aria-label="진행 이력">
                  {a.history.map((h, i) => <li key={i}>{MY_LABEL[h.stage]} <span className="muted num">· {ymd(h.at)}</span></li>)}
                </ul>
                {(a.stage === 'picked' || a.stage === 'confirmed') && (
                  <div className="box box-beam row-between" style={{ marginTop: 10 }}>
                    <span className="small">{a.stage === 'picked' ? '픽되었습니다. 계약 내용을 확인하고 서명하세요.' : '확정되었습니다. 서류 제출과 출역 확인은 내 현장에서.'}</span>
                    <Link to="/me/work" className="link small" style={{ flexShrink: 0 }}>{a.stage === 'picked' ? '계약 서명' : '내 현장'}</Link>
                  </div>
                )}
                {(a.stage === 'applied' || a.stage === 'reviewing' || a.stage === 'picked') && (
                  <div style={{ marginTop: 8, textAlign: 'right' }}><Button variant="text" size="sm" onClick={() => setCancel(a)}>지원 취소</Button></div>
                )}
              </Card>
            )
          })}
        </div>
      )}
      <Modal open={!!cancel} title="지원을 취소할까요?" onClose={() => setCancel(null)}
        footer={<><Button variant="ghost" onClick={() => setCancel(null)}>그대로 두기</Button><Button variant="danger" disabled={busy} onClick={withdraw}>지원 취소</Button></>}>
        <p className="sub">{cancel && q.data?.sites.get(cancel.site_id)?.title} 지원을 취소합니다. 마감 전이라면 다시 지원할 수 있습니다.</p>
      </Modal>
    </Page>
  )
}
