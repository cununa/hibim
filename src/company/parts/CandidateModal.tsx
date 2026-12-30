// 지원자 상세: 경력 표, 툴, 배지, 교육, 적합도 근거, 이전 평가, 연락처, 단계 이동
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { computeFit } from '@/lib/fit'
import { careerYears, checkPosition, monthsBetween } from '@/lib/grade'
import { maskName, timeAgo, ym, ymd } from '@/lib/format'
import { Button, GradePill, KV, Modal, Pill, StagePill, Table } from '@/ui'
import type { Application, AppStage } from '@/types'
import { availOf, nameOf, revealed } from '../lib'
import type { BoardData } from './boardData'

export function CandidateModal({ app, data, busy, onMove, onReject, onClose }: {
  app: Application | null
  data: BoardData
  busy: boolean
  onMove: (app: Application, stage: AppStage) => void
  onReject: (app: Application) => void
  onClose: () => void
}) {
  const extra = useQuery(async () => {
    if (!app) return null
    const [contact, evals] = await Promise.all([
      api.contact.get(app.worker_id),
      api.db.list('worker_evals', { eq: { worker_id: app.worker_id } }),
    ])
    return { contact, evals }
  }, [app?.id, app?.stage])

  if (!app) return null
  const p = data.profiles.get(app.worker_id)
  const realName = nameOf(data.users, app.worker_id)
  const name = revealed(app.stage) ? realName : maskName(realName)
  const y = p ? careerYears(p.careers) : null
  const fit = p ? computeFit(p, data.site, { enrollments: data.enrollments, courses: data.courses }) : null
  const pos = data.site.positions.find((x) => x.grade === app.grade)
  const chk = y && pos ? checkPosition(y, pos) : null
  const doneCourses = data.enrollments.filter((e) => e.worker_id === app.worker_id && e.status === 'completed').map((e) => data.courses.find((c) => c.id === e.course_id)?.title).filter(Boolean)
  const evals = extra.data?.evals ?? []
  const avg = evals.length ? Math.round((evals.reduce((s, e) => s + e.score, 0) / evals.length) * 10) / 10 : null
  const rehire = evals.filter((e) => e.rehire).length
  const contact = extra.data?.contact ?? null
  const conflict = data.conflicts.get(app.worker_id)
  const team = app.team_id ? data.teams.get(app.team_id) : null
  const avail = p ? availOf(p) : null
  const closed = app.stage === 'rejected' || app.stage === 'withdrawn'

  const footer = (
    <div className="b-stage-btns" style={{ width: '100%', justifyContent: 'flex-end' }}>
      {!closed && <Button variant="danger" disabled={busy} onClick={() => onReject(app)} id="cand-reject">불합격</Button>}
      {app.stage === 'applied' && <Button variant="ghost" disabled={busy} onClick={() => onMove(app, 'reviewing')} id="cand-review">검토 중으로</Button>}
      {(app.stage === 'applied' || app.stage === 'reviewing') && <Button disabled={busy} onClick={() => onMove(app, 'picked')} id="cand-pick">픽하기</Button>}
      {app.stage === 'picked' && <Button variant="ghost" disabled={busy} onClick={() => onMove(app, 'reviewing')}>픽 취소</Button>}
      {app.stage === 'picked' && <Button disabled={busy} onClick={() => onMove(app, 'confirmed')} id="cand-confirm">확정</Button>}
      {app.stage === 'confirmed' && <Button variant="ghost" disabled={busy} onClick={() => onMove(app, 'picked')}>확정 취소</Button>}
      {app.stage === 'rejected' && <Button variant="ghost" disabled={busy} onClick={() => onMove(app, 'reviewing')}>다시 검토</Button>}
    </div>
  )

  return (
    <Modal open wide onClose={onClose} footer={footer}
      title={<span className="row wrap">{name} <GradePill grade={app.grade} /> <StagePill stage={app.stage} /></span>}>
      <div className="stack">
        {!p ? <div className="errorbox">프로필을 불러오지 못했습니다.</div> : (
          <>
            {p.headline && <p className="strong">{p.headline}</p>}
            {conflict && <div className="errorbox" role="alert">다른 현장과 기간 겹침 · 「{conflict}」에 확정되어 있고 이 현장과 기간이 겹칩니다.</div>}
            <KV items={[
              ['지원', `${app.grade} · ${timeAgo(app.created_at)}`],
              ['경력', y ? `총 ${y.total}년 · BIM ${y.bim}년 (전체 ${y.all}년)` : '-'],
              ['이 현장 기준', chk ? (chk.ok ? <Pill tone="ok">{app.grade} 기준 충족</Pill> : <Pill tone="warn">부족: 총 {chk.lackTotal}년 · BIM {chk.lackBim}년</Pill>) : '-'],
              ['공종', p.trades.join(' · ') || '-'],
              ['거주', p.region || '-'],
              ['투입 가능', avail ? ymd(avail) + ' 이후' : '바로 가능'],
              ['해외 근무', p.overseas_ok ? '가능' : '불가'],
              ['팀 동반', team ? `${team.name} (${team.member_ids.length}명)` : '없음'],
              ['이전 현장 평가', extra.loading ? '불러오는 중' : avg != null ? `평균 ${avg}점 · ${evals.length}건 · 재투입 의사 ${rehire}건` : '평가 없음'],
            ]} />

            <div className="box" id="cand-contact">
              <b className="small">연락처</b>
              {extra.loading ? <div className="small muted">불러오는 중</div>
                : contact ? <div className="num">{contact.phone} · {contact.email}</div>
                : <div className="small muted">픽 이후 공개됩니다. 픽하면 전화번호와 이메일이 열립니다.</div>}
            </div>

            {app.message && <div className="box small"><b>지원 메시지</b><br />{app.message}</div>}

            {fit && (
              <div className="stack-sm">
                <h3>적합도 <span className="fit">{fit.score}</span>{app.fit !== fit.score && <span className="muted small"> (지원 시점 {app.fit})</span>}</h3>
                <div className="tags">{fit.matched.map((m) => <span key={m} className="tag">{m}</span>)}{fit.missing.map((m) => <span key={m} className="tag tag-mute">{m}</span>)}</div>
              </div>
            )}

            <div className="stack-sm">
              <h3>경력</h3>
              {p.careers.length === 0 ? <p className="muted small">입력한 경력이 없습니다.</p> : (
                <Table head={['기간', '회사 · 프로젝트', '역할', '산입']}>
                  {p.careers.map((c) => (
                    <tr key={c.id}>
                      <td className="num">{ym(c.from)}–{c.to ? ym(c.to) : '재직 중'}<br /><span className="muted small">{monthsBetween(c.from, c.to)}개월</span></td>
                      <td>{c.company}<br /><span className="muted small">{c.project}{c.client && ` · ${c.client.endsWith('현장') ? c.client : c.client + ' 현장'}`}</span></td>
                      <td>{c.role}<br /><span className="muted small">{c.sector}</span></td>
                      <td><div className="tags">{c.counts_construction && <span className="tag tag-blue">건설</span>}{c.counts_bim && <span className="tag">BIM</span>}{!c.counts_construction && !c.counts_bim && <span className="tag tag-mute">미산입</span>}</div></td>
                    </tr>
                  ))}
                </Table>
              )}
            </div>

            <div className="grid2">
              <div className="stack-sm"><h3>툴</h3><div className="tags">{p.tools.length ? p.tools.map((t) => <span key={t.name} className="tag tag-blue">{t.name} {t.level}</span>) : <span className="tag tag-mute">없음</span>}</div></div>
              <div className="stack-sm"><h3>검증 배지</h3><div className="tags">{p.badges.length ? p.badges.map((b) => <span key={b.label} className={'tag' + (b.status === 'verified' ? '' : ' tag-mute')}>{b.label}{b.status === 'pending' ? ' (확인 중)' : b.status === 'rejected' ? ' (반려)' : ''}</span>) : <span className="tag tag-mute">없음</span>}</div></div>
              <div className="stack-sm"><h3>교육 수료</h3><div className="tags">{doneCourses.length ? doneCourses.map((t) => <span key={t} className="tag">{t}</span>) : <span className="tag tag-mute">없음</span>}</div></div>
              <div className="stack-sm"><h3>학력 · 자격</h3><p className="small">{p.education || '-'}{p.certs.length > 0 && ' · ' + p.certs.map((c) => c.name).join(', ')}</p></div>
            </div>
            {p.intro && <div className="stack-sm"><h3>소개</h3><p className="small sub">{p.intro}</p></div>}
          </>
        )}
      </div>
    </Modal>
  )
}
