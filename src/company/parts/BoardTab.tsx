// 지원자 보드: 4개 칸 + 접힌 불합격·취소. PC 는 드래그, 모바일은 버튼.
import { useState, type DragEvent } from 'react'
import { careerYears } from '@/lib/grade'
import { maskName, timeAgo, ymd } from '@/lib/format'
import { Button, Empty, Field, GradePill, Modal, Select, StagePill } from '@/ui'
import { STAGE_LABEL } from '@/types'
import type { Application, AppStage } from '@/types'
import { availOf, nameOf, REJECT_REASONS, revealed } from '../lib'
import type { BoardData } from './boardData'
import { CandidateModal } from './CandidateModal'

const LANES: AppStage[] = ['applied', 'reviewing', 'picked', 'confirmed']
const NEXT: Partial<Record<AppStage, [AppStage, string]>> = { applied: ['picked', '픽하기'], reviewing: ['picked', '픽하기'], picked: ['confirmed', '확정'] }

export function BoardTab({ data, busy, onMove }: { data: BoardData; busy: boolean; onMove: (app: Application, stage: AppStage, reason?: string) => Promise<void> }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [over, setOver] = useState<AppStage | null>(null)
  const [rejecting, setRejecting] = useState<Application | null>(null)
  const [reason, setReason] = useState(REJECT_REASONS[0])
  const opened = data.apps.find((a) => a.id === openId) ?? null
  const closed = data.apps.filter((a) => a.stage === 'rejected' || a.stage === 'withdrawn')

  function drop(e: DragEvent, stage: AppStage) {
    e.preventDefault(); setOver(null)
    const app = data.apps.find((a) => a.id === e.dataTransfer.getData('text/plain'))
    if (app && app.stage !== stage) void onMove(app, stage)
  }

  function card(a: Application) {
    const p = data.profiles.get(a.worker_id)
    const full = nameOf(data.users, a.worker_id)
    const y = p ? careerYears(p.careers) : null
    const verified = p ? p.badges.filter((b) => b.status === 'verified').length : 0
    const avail = p ? availOf(p) : null
    const team = a.team_id ? data.teams.get(a.team_id) : null
    const conflict = data.conflicts.get(a.worker_id)
    const next = NEXT[a.stage]
    const draggable = LANES.includes(a.stage)
    return (
      <div key={a.id} role="button" tabIndex={0} data-app={a.id} data-stage={a.stage}
        className={'cand' + (a.stage === 'picked' || a.stage === 'confirmed' ? ' pick' : '')}
        draggable={draggable}
        onDragStart={(e) => { e.dataTransfer.setData('text/plain', a.id); e.dataTransfer.effectAllowed = 'move' }}
        onClick={() => setOpenId(a.id)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenId(a.id) } }}>
        <div className="b-cand-top">
          <span className="row"><span className="b-cand-name">{revealed(a.stage) ? full : maskName(full)}</span><GradePill grade={a.grade} /></span>
          <span className="fit" title="적합도">{a.fit}</span>
        </div>
        <div className="sub">{p?.trades.slice(0, 2).join(' · ') || '공종 미입력'}</div>
        <div className="muted num">{y ? `총 ${y.total}년 · BIM ${y.bim}년` : '경력 미입력'} · 배지 {verified}</div>
        <div className="muted">{avail ? `${ymd(avail)} 이후 가능` : '바로 가능'}{team && ` · 팀 동반(${team.member_ids.length}명)`}</div>
        {conflict && <div className="b-warnline">다른 현장과 기간 겹침</div>}
        <div className="row-between">
          <span className="muted small">{a.stage === 'rejected' || a.stage === 'withdrawn' ? STAGE_LABEL[a.stage] + ' · ' : ''}{timeAgo(a.created_at)}</span>
          {next && <Button size="sm" variant={next[0] === 'confirmed' ? 'dark' : 'primary'} disabled={busy} onClick={(e) => { e.stopPropagation(); void onMove(a, next[0]) }}>{next[1]}</Button>}
        </div>
      </div>
    )
  }

  if (data.apps.length === 0) {
    return <Empty title="아직 지원자가 없습니다">{data.site.status === 'open' ? '추천 인재 탭에서 먼저 제안을 보내 보세요.' : '공고가 게시되면 지원이 이 보드에 모입니다.'}</Empty>
  }

  return (
    <>
      <p className="b-hint" style={{ marginBottom: 10 }}>카드를 누르면 상세가 열립니다. PC 에서는 카드를 끌어 칸을 옮길 수 있습니다. 이름과 연락처는 픽한 뒤에 공개됩니다.</p>
      <div className="board">
        {LANES.map((stage) => {
          const list = data.apps.filter((a) => a.stage === stage)
          return (
            <div key={stage} className={'lane' + (over === stage ? ' b-over' : '')} data-lane={stage}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== stage) setOver(stage) }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null) }}
              onDrop={(e) => drop(e, stage)}>
              <div className="lane-head">{STAGE_LABEL[stage]}<span className="num">{list.length}</span></div>
              {list.length === 0 ? <div className="muted small" style={{ padding: '8px 4px' }}>없음</div> : list.map(card)}
            </div>
          )
        })}
      </div>

      {closed.length > 0 && (
        <details className="b-fold">
          <summary>불합격·취소 {closed.length}명</summary>
          <div className="b-fold-list">{closed.map(card)}</div>
        </details>
      )}

      <CandidateModal app={opened} data={data} busy={busy} onClose={() => setOpenId(null)}
        onMove={(a, s) => void onMove(a, s)} onReject={(a) => { setReason(REJECT_REASONS[0]); setRejecting(a) }} />

      <Modal open={!!rejecting} title="불합격 처리" onClose={() => setRejecting(null)}
        footer={<>
          <Button variant="ghost" onClick={() => setRejecting(null)}>닫기</Button>
          <Button variant="danger" id="reject-ok" disabled={busy} onClick={async () => { if (!rejecting) return; await onMove(rejecting, 'rejected', reason); setRejecting(null); setOpenId(null) }}>불합격으로 옮기기</Button>
        </>}>
        <div className="form">
          <p className="small sub">사유는 지원자에게 알림으로 전달됩니다.</p>
          <Field label="사유"><Select id="reject-reason" options={REJECT_REASONS} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          {rejecting && <div className="row"><StagePill stage={rejecting.stage} /><span className="small muted">→ 불합격</span></div>}
        </div>
      </Modal>
    </>
  )
}
