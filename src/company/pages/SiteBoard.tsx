// /biz/sites/:id 지원자 보드 — 보드 / 추천 인재 / 계약·서류 / 출역·정산 / 평가
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@/lib/useQuery'
import { dday, payRange, totalHeadcount, ym, ymd } from '@/lib/format'
import { ErrorBox, Loading, Page, Pill, Stat, Tabs, useToast } from '@/ui'
import { STAGE_LABEL } from '@/types'
import type { Application, AppStage, Company } from '@/types'
import { moveStage, SITE_STATUS } from '../lib'
import { CompanyGate } from '../parts/CompanyGate'
import { loadBoard } from '../parts/boardData'
import { BoardTab } from '../parts/BoardTab'
import { RecommendTab } from '../parts/RecommendTab'
import { ContractsTab } from '../parts/ContractsTab'
import { AttendanceTab } from '../parts/AttendanceTab'
import { EvalTab } from '../parts/EvalTab'

type TabKey = 'board' | 'talent' | 'contract' | 'work' | 'eval'
const TAB_KEYS: TabKey[] = ['board', 'talent', 'contract', 'work', 'eval']

export function SiteBoard() {
  return <CompanyGate>{(c) => <SiteBoardIn company={c} />}</CompanyGate>
}

function SiteBoardIn({ company }: { company: Company }) {
  const { id = '' } = useParams()
  const [sp, setSp] = useSearchParams()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const tab = (TAB_KEYS.includes(sp.get('tab') as TabKey) ? sp.get('tab') : 'board') as TabKey
  const q = useQuery(() => loadBoard(id, company.id), [id, company.id])

  if (q.loading && !q.data) return <Page><Loading /></Page>
  if (q.error || !q.data) return <Page><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /><p style={{ marginTop: 12 }}><Link className="link" to="/biz">내 현장으로</Link></p></Page>
  const data = q.data
  const { site, apps } = data
  const confirmed = apps.filter((a) => a.stage === 'confirmed')
  const seats = totalHeadcount(site)
  const st = SITE_STATUS[site.status]

  async function move(app: Application, stage: AppStage, reason?: string) {
    if (app.stage === stage || busy) return
    if (stage === 'confirmed') {
      const pos = site.positions.find((p) => p.grade === app.grade)
      const n = confirmed.filter((a) => a.grade === app.grade).length
      const over = pos ? n >= pos.headcount : confirmed.length >= seats
      if (over && !window.confirm(`${app.grade} 모집 인원(${pos?.headcount ?? seats}명)이 이미 찼습니다. 그래도 확정할까요?`)) return
      const clash = data.conflicts.get(app.worker_id)
      if (clash && !window.confirm(`이 인력은 「${clash}」에 확정되어 있고 기간이 겹칩니다. 그래도 확정할까요?`)) return
    }
    setBusy(true)
    try {
      await moveStage(app, stage, site, reason)
      toast(`${STAGE_LABEL[stage]}(으)로 옮겼습니다.${stage === 'picked' ? ' 연락처가 공개되었습니다.' : ''}`)
      q.reload()
    } catch (e) {
      toast((e as Error).message || '옮기지 못했습니다. 다시 시도해 주세요.', 'bad')
    } finally { setBusy(false) }
  }

  return (
    <Page
      title={<span className="row wrap">{site.title || '제목 없는 공고'} <Pill tone={st.tone}>{st.label}</Pill></span>}
      sub={`${site.region || '지역 미정'} · ${ym(site.start_date)}–${ym(site.end_date)} · ${payRange(site)}`}
      actions={<><Link to="/biz" className="btn btn-ghost btn-sm">내 현장</Link><Link to={`/biz/sites/${site.id}/edit`} className="btn btn-ghost btn-sm">공고 수정</Link></>}
    >
      {site.status !== 'open' && (
        <div className="box b-banner small">
          {site.status === 'draft' && '임시 저장한 공고입니다. 심사를 요청해야 게시됩니다.'}
          {site.status === 'review' && '운영자가 심사 중입니다. 승인되면 게시되고 지원을 받습니다.'}
          {site.status === 'closed' && '마감한 공고입니다. 새 지원은 받지 않습니다.'}
          {site.status === 'rejected' && `반려된 공고입니다.${site.reject_reason ? ' 사유: ' + site.reject_reason : ''}`}
        </div>
      )}
      <div className="b-summary">
        <Stat label="지원" value={apps.length} hint={`새 지원 ${apps.filter((a) => a.stage === 'applied').length}`} />
        <Stat label="남은 자리" value={Math.max(0, seats - confirmed.length)} hint={`확정 ${confirmed.length}/${seats}명`} />
        <Stat label="조회" value={site.views.toLocaleString('ko-KR')} />
        <Stat label="마감" value={site.deadline ? dday(site.deadline) : '-'} hint={ymd(site.deadline)} />
      </div>
      {confirmed.length > seats && <div className="errorbox b-banner" role="alert">확정 인원({confirmed.length}명)이 모집 인원({seats}명)을 넘었습니다. 공고의 인원을 고치거나 확정을 조정해 주세요.</div>}

      <Tabs<TabKey> value={tab} onChange={(k) => setSp(k === 'board' ? {} : { tab: k }, { replace: true })} tabs={[
        { key: 'board', label: '보드', count: apps.length },
        { key: 'talent', label: '추천 인재' },
        { key: 'contract', label: '계약·서류' },
        { key: 'work', label: '출역·정산' },
        { key: 'eval', label: '평가' },
      ]} />
      {tab === 'board' && <BoardTab data={data} busy={busy} onMove={move} />}
      {tab === 'talent' && <RecommendTab data={data} company={company} />}
      {tab === 'contract' && <ContractsTab data={data} company={company} />}
      {tab === 'work' && <AttendanceTab data={data} company={company} />}
      {tab === 'eval' && <EvalTab data={data} company={company} />}
    </Page>
  )
}
