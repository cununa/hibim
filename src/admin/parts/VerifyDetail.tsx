// 이력 검증 상세: 경력 산입 조정 → 등급 확정 → 배지 → 검증 완료/보완 요청
import { useState } from 'react'
import { api } from '@/api'
import type { Badge, BadgeKind, Career, Grade, WorkerProfile } from '@/types'
import { GRADES } from '@/types'
import { careerYears, defaultGrade, monthsBetween } from '@/lib/grade'
import { notify } from '@/lib/notify'
import { pay, ym, ymd } from '@/lib/format'
import { Button, Check, GradePill, KV, Modal, Pill, Select, Table } from '@/ui'
import { ContactView, ReasonModal, useAct } from './common'

const FIXED: { kind: BadgeKind; label: string }[] = [
  { kind: 'identity', label: '본인 확인' },
  { kind: 'career_proof', label: '경력증명서 확인' },
  { kind: 'portfolio', label: '포트폴리오 확인' },
]
const same = (a: { kind: BadgeKind; label: string }, b: { kind: BadgeKind; label: string }) =>
  a.kind === b.kind && (a.kind === 'client' || a.kind === 'course' ? a.label === b.label : true)

export function VerifyDetail({ profile: p, name, onClose, onSaved }: { profile: WorkerProfile; name: string; onClose: () => void; onSaved: (close: boolean) => void }) {
  const [careers, setCareers] = useState<Career[]>(p.careers)
  const [grade, setGrade] = useState<Grade | ''>(p.admin_grade ?? '')
  const [badges, setBadges] = useState<Badge[]>(p.badges)
  const [asking, setAsking] = useState(false)
  const { busy, act } = useAct()

  const y = careerYears(careers)
  const calc = defaultGrade(y)
  const final = grade || calc
  const dirty = JSON.stringify(careers) !== JSON.stringify(p.careers) || grade !== (p.admin_grade ?? '') || JSON.stringify(badges) !== JSON.stringify(p.badges)

  const flip = (id: string, key: 'counts_construction' | 'counts_bim', v: boolean) => setCareers((cs) => cs.map((c) => (c.id === id ? { ...c, [key]: v } : c)))
  const clients = [...new Set(careers.map((c) => c.client).filter(Boolean))]
  const candidates = [...FIXED, ...clients.map((c) => ({ kind: 'client' as BadgeKind, label: `${c} 현장 경험` }))]
  const extra = badges.filter((b) => !candidates.some((c) => same(c, b)))
  const rows = [...candidates.map((c) => ({ ...c, cur: badges.find((b) => same(c, b)) ?? null })), ...extra.map((b) => ({ kind: b.kind, label: b.label, cur: b }))]
  const grant = (c: { kind: BadgeKind; label: string }) => setBadges((bs) => [...bs.filter((b) => !same(c, b)), { kind: c.kind, label: c.label, status: 'verified' }])
  const revoke = (c: { kind: BadgeKind; label: string }) => setBadges((bs) => bs.filter((b) => !same(c, b)))

  const patch = (): Partial<WorkerProfile> => ({ careers, admin_grade: grade || null, badges })
  const save = () => act(async () => { await api.db.update('worker_profiles', p.id, patch()); onSaved(false) }, '저장했습니다')
  const complete = () => act(async () => {
    await api.db.update('worker_profiles', p.id, { ...patch(), verify_status: 'verified' })
    await notify(p.id, '이력 검증이 끝났습니다', `${final ? `등급이 ${final}으로 확정되었습니다. ` : ''}확인된 배지 ${badges.filter((b) => b.status === 'verified').length}개가 프로필에 표시됩니다.`, '/me/profile')
    onSaved(true)
  }, `${name} 님 검증을 완료했습니다`)
  const askMore = (reason: string) => act(async () => {
    await api.db.update('worker_profiles', p.id, { ...patch(), verify_status: 'none' })
    await notify(p.id, '이력 검증에 보완이 필요합니다', `${reason} — 고친 뒤 다시 검증을 요청해 주세요.`, '/me/profile')
    setAsking(false); onSaved(true)
  }, '보완 요청을 보냈습니다')

  return (
    <>
      <Modal open wide title={<>{name} <Pill tone={p.verify_status === 'verified' ? 'ok' : p.verify_status === 'requested' ? 'warn' : 'mute'}>{p.verify_status === 'verified' ? '검증 완료' : p.verify_status === 'requested' ? '검증 요청' : '미검증'}</Pill></>} onClose={onClose} footer={
        <>
          <Button variant="ghost" onClick={onClose}>닫기</Button>
          <Button variant="ghost" disabled={busy || !dirty} onClick={save}>저장만</Button>
          <Button variant="danger" disabled={busy} onClick={() => setAsking(true)}>보완 요청</Button>
          <Button disabled={busy} onClick={complete}>{p.verify_status === 'verified' ? '다시 확정' : '검증 완료'}</Button>
        </>
      }>
        <div className="a-detail">
          <KV items={[
            ['한 줄 소개', p.headline || '-'],
            ['연락처', <ContactView userId={p.id} auto />],
            ['거주 지역 · 출생', `${p.region || '-'} · ${p.birth_year ?? '-'}`],
            ['공종', p.trades.join(', ') || '-'],
            ['툴', p.tools.map((t) => `${t.name}(${t.level})`).join(', ') || '-'],
            ['학력 · 자격', `${p.education || '-'} · ${p.certs.map((c) => c.name).join(', ') || '자격 없음'}`],
            ['희망 급여 · 투입 가능', `${p.desired_pay ? pay(p.desired_pay) : '-'} · ${ymd(p.available_from)}`],
            ['이력서 파일', p.resume_file ?? <span className="muted">올리지 않음</span>],
            ['포트폴리오', p.portfolio_url ? <a className="link" href={p.portfolio_url} target="_blank" rel="noreferrer">{p.portfolio_url}</a> : <span className="muted">없음</span>],
          ]} />

          <div>
            <h4>경력 산입 조정</h4>
            {careers.length === 0 ? <p className="muted small">입력한 경력이 없습니다.</p> : (
              <div className="a-table-sm">
                <Table head={['회사 · 프로젝트', '발주처 · 분야', '역할', '기간', '건설 산입', 'BIM 산입']}>
                  {careers.map((c) => (
                    <tr key={c.id}>
                      <td><b>{c.company}</b><div className="a-sub">{c.project}</div></td>
                      <td>{c.client || '-'} · {c.sector}</td>
                      <td>{c.role}</td>
                      <td className="num a-nowrap">{ym(c.from)}–{c.to ? ym(c.to) : '재직 중'}<div className="a-sub">{monthsBetween(c.from, c.to)}개월</div></td>
                      <td><Check label="산입" checked={c.counts_construction} onChange={(v) => flip(c.id, 'counts_construction', v)} /></td>
                      <td><Check label="산입" checked={c.counts_bim} onChange={(v) => flip(c.id, 'counts_bim', v)} /></td>
                    </tr>
                  ))}
                </Table>
              </div>
            )}
          </div>

          <div>
            <h4>등급 확정</h4>
            <div className="a-yrs">
              <div><span>건설 경력</span><b>{y.total}년</b></div>
              <div><span>BIM 경력</span><b>{y.bim}년</b></div>
              <div><span>전체 경력</span><b>{y.all}년</b></div>
              <div><span>계산 등급</span><b>{calc ?? '미달'}</b></div>
            </div>
            <div className="a-inline" style={{ marginTop: 10 }}>
              <label className="field"><span className="field-label">확정 등급</span>
                <Select id="a-grade" value={grade} onChange={(e) => setGrade(e.target.value as Grade | '')} options={[{ value: '', label: `계산값 따름 (${calc ?? '등급 미정'})` }, ...GRADES]} />
              </label>
              <span className="row small">프로필 표시 <GradePill grade={final} /></span>
              {calc && <Button variant="ghost" size="sm" disabled={grade === calc} onClick={() => setGrade(calc)}>계산값 {calc}로 확정</Button>}
            </div>
            {grade && calc && grade !== calc && <p className="small" style={{ color: 'var(--warn)', marginTop: 6 }}>확정 등급이 계산값({calc})과 다릅니다. 근거를 확인했는지 다시 봐 주세요.</p>}
          </div>

          <div>
            <h4>배지</h4>
            {rows.map((r) => (
              <div key={r.kind + r.label} className="a-badge-row">
                <span className="row"><b>{r.label}</b>{r.cur ? <Pill tone={r.cur.status === 'verified' ? 'ok' : r.cur.status === 'pending' ? 'warn' : 'bad'}>{r.cur.status === 'verified' ? '부여됨' : r.cur.status === 'pending' ? '확인 요청' : '반려'}</Pill> : <Pill>없음</Pill>}</span>
                <span className="a-acts">
                  {r.cur?.status !== 'verified' && <Button size="sm" variant="dark" onClick={() => grant(r)}>부여</Button>}
                  {r.cur && <Button size="sm" variant="ghost" onClick={() => revoke(r)}>회수</Button>}
                </span>
              </div>
            ))}
            <p className="a-sub" style={{ marginTop: 6 }}>발주처 배지는 경력에 적힌 발주처로만 줄 수 있습니다. 경력 사실 표시이며 제휴를 뜻하지 않습니다.</p>
          </div>
        </div>
      </Modal>
      <ReasonModal open={asking} title="보완 요청" label="보완이 필요한 내용" confirmLabel="보완 요청 보내기" placeholder="예: 2019–2021 경력의 경력증명서를 올려 주세요."
        onClose={() => setAsking(false)} onSubmit={askMore} />
    </>
  )
}
