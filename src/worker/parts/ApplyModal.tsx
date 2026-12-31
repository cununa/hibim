// 지원 모달: 등급 + 한 줄 메시지 + 팀 동반 여부만 받는다
import { useState } from 'react'
import { api } from '@/api'
import type { Application, Grade, SessionUser, Site, Team, WorkerProfile } from '@/types'
import { GRADES } from '@/types'
import { bestPosition, careerYears, checkPosition } from '@/lib/grade'
import { nowIso, pay } from '@/lib/format'
import { notify } from '@/lib/notify'
import { Button, Check, ErrorBox, Field, Input, Modal } from '@/ui'
import { errMsg } from './data'

export function ApplyModal({ open, onClose, site, profile, user, ownerId, fit, team, previous, onDone }: {
  open: boolean; onClose: () => void; site: Site; profile: WorkerProfile; user: SessionUser; ownerId: string | null
  fit: number; team: Team | null; previous: Application | null; onDone: () => void
}) {
  const y = careerYears(profile.careers)
  const positions = [...site.positions].sort((a, b) => GRADES.indexOf(a.grade) - GRADES.indexOf(b.grade))
  const [grade, setGrade] = useState<Grade>((bestPosition(y, site.positions) ?? positions[0])?.grade ?? '초급')
  const [message, setMessage] = useState('')
  const [withTeam, setWithTeam] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const picked = positions.find((p) => p.grade === grade)
  const chk = picked ? checkPosition(y, picked) : null

  async function submit() {
    setBusy(true); setError(null)
    try {
      const at = nowIso()
      const team_id = withTeam && team ? team.id : null
      if (previous) {
        await api.db.update('applications', previous.id, { grade, stage: 'applied', fit, message: message.trim(), team_id, history: [...previous.history, { stage: 'applied', at }] })
      } else {
        await api.db.insert('applications', { site_id: site.id, company_id: site.company_id, worker_id: user.id, grade, stage: 'applied', fit, message: message.trim(), team_id, history: [{ stage: 'applied', at }] })
      }
      if (ownerId) await notify(ownerId, '새 지원이 들어왔습니다', `${site.title} · ${grade}${team_id ? ' · 팀 동반' : ''} · 적합도 ${fit}%`, `/biz/sites/${site.id}`)
      onDone()
    } catch (e) {
      setError(errMsg(e, '지원하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'))
    } finally { setBusy(false) }
  }

  return (
    <Modal open={open} title="바로 지원" onClose={onClose}
      footer={<Button size="lg" block className="btn-apply" disabled={busy || !picked} onClick={submit}>{busy ? '지원하는 중' : `${grade}으로 지원 완료`}</Button>}>
      <div className="stack">
        <div className="small sub">{site.title}</div>
        <div className="stack-sm" role="radiogroup" aria-label="지원 등급">
          <b className="small">지원 등급</b>
          {positions.map((p) => {
            const c = checkPosition(y, p)
            return (
              <label key={p.grade} className="w-pos" style={{ cursor: 'pointer', borderColor: p.grade === grade ? 'var(--ink)' : undefined }}>
                <span className="w-pos-head">
                  <span className="row"><input type="radio" name="apply-grade" checked={p.grade === grade} onChange={() => setGrade(p.grade)} style={{ accentColor: 'var(--ink)' }} /><b>{p.grade}</b><span className="num">{site.pay_negotiable || !p.pay ? "협의" : pay(p.pay)}</span></span>
                  <span className={c.ok ? 'w-ok' : 'w-lack'}>{c.ok ? '충족' : '기준 미달'}</span>
                </span>
              </label>
            )
          })}
          {chk && !chk.ok && <span className="small w-lack">이 등급 기준에 {[chk.lackTotal > 0 && `총 경력 ${chk.lackTotal}년`, chk.lackBim > 0 && `BIM 경력 ${chk.lackBim}년`].filter(Boolean).join(', ')}이 부족합니다. 지원은 할 수 있지만 기업이 등급을 조정할 수 있습니다.</span>}
        </div>
        <Field label="한 줄 메시지 (선택)"><Input id="apply-message" maxLength={80} placeholder="예: 2월 1일부터 바로 투입 가능합니다" value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
        {team && <Check label={<>팀 동반 지원 <span className="muted small">({team.name} · {team.member_ids.length}명)</span></>} checked={withTeam} onChange={setWithTeam} />}
        <p className="small muted">프로필과 적합도 {fit}%가 기업에 전달됩니다. 연락처는 픽된 뒤에만 공개됩니다.</p>
        {error && <ErrorBox message={error} />}
      </div>
    </Modal>
  )
}
