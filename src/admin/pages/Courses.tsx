// /admin/courses 교육: 과정 관리, 수강 신청, 수료 처리
import { useState } from 'react'
import { api } from '@/api'
import type { Course, Enrollment } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { nowIso, won, ymd } from '@/lib/format'
import { Button, Empty, Field, Input, Modal, Page, Pill, Select, Table, Tabs, TextArea, type Tone } from '@/ui'
import { QueryState, Toolbar, byId, useAct, useTabParam } from '../parts/common'

const TABS = ['enroll', 'courses'] as const
const E_LABEL: Record<Enrollment['status'], string> = { enrolled: '수강 신청', completed: '수료', cancelled: '취소' }
const E_TONE: Record<Enrollment['status'], Tone> = { enrolled: 'blue', completed: 'ok', cancelled: 'mute' }
type Draft = Omit<Course, 'id' | 'created_at' | 'skills'> & { id?: string; skills: string }
const blank: Draft = { title: '', provider: '더널리', format: '오프라인', duration: '1일', price: 0, skills: '', next_date: null, seats: 20, summary: '', external_url: null, status: 'open' }

async function load() {
  const [courses, enrollments, users] = await Promise.all([api.db.list('courses', { order: { col: 'created_at', asc: false } }), api.db.list('enrollments', { order: { col: 'created_at', asc: false } }), api.db.list('users', { eq: { role: 'worker' } })])
  return { courses, enrollments, users }
}

export default function Courses() {
  const q = useQuery(load)
  const [tab, setTab] = useTabParam(TABS, 'enroll')
  const { busy, act } = useAct()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [fCourse, setFCourse] = useState('')
  const [fStatus, setFStatus] = useState('enrolled')
  const d = q.data

  /** 수료 처리: 수강 완료로 바꾸고, 인력 프로필에 수료 배지와 툴을 붙인다 */
  const complete = (e: Enrollment, course: Course) => act(async () => {
    await api.db.update('enrollments', e.id, { status: 'completed', completed_at: nowIso() })
    const p = await api.db.get('worker_profiles', e.worker_id)
    if (p) {
      const badges = [...p.badges], tools = [...p.tools]
      for (const skill of course.skills) {
        const label = `${skill} 수료`
        const i = badges.findIndex((b) => b.kind === 'course' && b.label === label)
        if (i < 0) badges.push({ kind: 'course', label, status: 'verified' }); else badges[i] = { ...badges[i], status: 'verified' }
        if (!tools.some((t) => t.name === skill)) tools.push({ name: skill, level: '중' })
      }
      await api.db.update('worker_profiles', p.id, { badges, tools })
    }
    await notify(e.worker_id, '수료 처리되었습니다', `"${course.title}" 수료 — ${course.skills.map((s) => s + ' 수료').join(', ') || '수료'} 배지가 프로필에 붙었습니다.`, '/courses')
    q.reload()
  }, p_msg(course))
  const cancelEnroll = (e: Enrollment, course?: Course) => act(async () => {
    await api.db.update('enrollments', e.id, { status: 'cancelled' })
    await notify(e.worker_id, '수강 신청이 취소되었습니다', `"${course?.title ?? '교육'}" 수강 신청이 운영자에 의해 취소되었습니다.`, '/courses')
    q.reload()
  }, '수강 신청을 취소했습니다')
  const saveCourse = (v: Draft) => act(async () => {
    const { id, skills, ...rest } = v
    const row = { ...rest, title: v.title.trim(), skills: skills.split(',').map((s) => s.trim()).filter(Boolean), external_url: v.external_url?.trim() || null, next_date: v.next_date || null }
    if (id) await api.db.update('courses', id, row); else await api.db.insert('courses', row)
    setDraft(null); q.reload()
  }, v.id ? '과정을 고쳤습니다' : '과정을 등록했습니다')
  const setStatus = (c: Course, status: Course['status']) => act(async () => { await api.db.update('courses', c.id, { status }); q.reload() }, status === 'closed' ? '신청을 마감했습니다' : '다시 신청을 받습니다')

  let body = null
  if (d) {
    const cMap = byId(d.courses), uMap = byId(d.users)
    const active = (cid: string) => d.enrollments.filter((e) => e.course_id === cid && e.status !== 'cancelled').length
    const rows = d.enrollments.filter((e) => (!fCourse || e.course_id === fCourse) && (!fStatus || e.status === fStatus))
    body = (
      <>
        <Tabs tabs={[{ key: 'enroll', label: '수강 신청', count: d.enrollments.filter((e) => e.status === 'enrolled').length }, { key: 'courses', label: '과정', count: d.courses.length }]} value={tab} onChange={setTab} />
        {tab === 'enroll' ? (
          <>
            <Toolbar>
              <Select id="a-enroll-course" aria-label="과정" value={fCourse} onChange={(e) => setFCourse(e.target.value)} options={[{ value: '', label: '과정 전체' }, ...d.courses.map((c) => ({ value: c.id, label: c.title }))]} />
              <Select id="a-enroll-status" aria-label="상태" value={fStatus} onChange={(e) => setFStatus(e.target.value)} options={[{ value: '', label: '상태 전체' }, ...(Object.keys(E_LABEL) as Enrollment['status'][]).map((s) => ({ value: s, label: E_LABEL[s] }))]} />
              <span className="a-count num">{rows.length}건</span>
            </Toolbar>
            {rows.length === 0 ? <Empty title={fStatus === 'enrolled' ? '수료 처리를 기다리는 수강 신청이 없습니다' : '조건에 맞는 수강 신청이 없습니다'} /> : (
              <Table head={['신청일', '인력', '과정', '수료 시 붙는 배지', '상태', '수료일', '']}>
                {rows.map((e) => {
                  const c = cMap.get(e.course_id)
                  return (
                    <tr key={e.id}>
                      <td className="num a-nowrap">{ymd(e.created_at)}</td>
                      <td className="strong">{uMap.get(e.worker_id)?.name ?? '-'}</td>
                      <td>{c?.title ?? '(삭제된 과정)'}<div className="a-sub">{c ? `${c.provider} · ${c.format} · ${ymd(c.next_date)}` : ''}</div></td>
                      <td className="small">{c?.skills.map((s) => s + ' 수료').join(', ') || '-'}</td>
                      <td><Pill tone={E_TONE[e.status]}>{E_LABEL[e.status]}</Pill></td>
                      <td className="num a-nowrap">{ymd(e.completed_at)}</td>
                      <td><div className="a-acts">
                        {e.status === 'enrolled' && c && <Button size="sm" disabled={busy} onClick={() => complete(e, c)}>수료 처리</Button>}
                        {e.status === 'enrolled' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { if (confirm('이 수강 신청을 취소할까요?')) void cancelEnroll(e, c) }}>취소</Button>}
                      </div></td>
                    </tr>
                  )
                })}
              </Table>
            )}
          </>
        ) : d.courses.length === 0 ? <Empty title="등록된 과정이 없습니다"><Button onClick={() => setDraft(blank)}>과정 등록</Button></Empty> : (
          <Table head={['과정', '형태 · 기간', '수강료', '수료 기술', '다음 일정', '신청 / 정원', '상태', '']}>
            {d.courses.map((c) => (
              <tr key={c.id}>
                <td><button type="button" className="a-title" onClick={() => setDraft({ ...c, skills: c.skills.join(', ') })}>{c.title}</button><div className="a-sub">{c.provider}</div></td>
                <td className="a-nowrap">{c.format} · {c.duration}</td>
                <td className="num a-nowrap">{won(c.price)}</td>
                <td className="small">{c.skills.join(', ') || '-'}</td>
                <td className="num a-nowrap">{ymd(c.next_date)}</td>
                <td className="num">{active(c.id)} / {c.seats}</td>
                <td>{c.status === 'open' ? <Pill tone="ok">신청 받는 중</Pill> : <Pill>마감</Pill>}</td>
                <td><div className="a-acts">
                  <Button size="sm" variant="ghost" onClick={() => setDraft({ ...c, skills: c.skills.join(', ') })}>수정</Button>
                  {c.status === 'open' ? <Button size="sm" variant="danger" disabled={busy} onClick={() => setStatus(c, 'closed')}>마감</Button> : <Button size="sm" variant="ghost" disabled={busy} onClick={() => setStatus(c, 'open')}>다시 열기</Button>}
                </div></td>
              </tr>
            ))}
          </Table>
        )}
        {draft && <CourseForm v={draft} set={setDraft} busy={busy} onSave={() => saveCourse(draft)} />}
      </>
    )
  }
  return (
    <Page title="교육" sub="수료 처리하면 인력 프로필에 수료 배지와 툴이 바로 붙습니다." actions={<Button onClick={() => { setTab('courses'); setDraft(blank) }}>과정 등록</Button>}>
      <QueryState q={q}>{body}</QueryState>
    </Page>
  )
}
const p_msg = (c: Course) => `수료 처리했습니다${c.skills.length ? ` · ${c.skills.map((s) => s + ' 수료').join(', ')} 배지 부여` : ''}`

function CourseForm({ v, set, busy, onSave }: { v: Draft; set: (d: Draft | null) => void; busy: boolean; onSave: () => void }) {
  const up = (patch: Partial<Draft>) => set({ ...v, ...patch })
  const err = !v.title.trim() ? '과정 이름을 적어 주세요.' : null
  return (
    <Modal open wide title={v.id ? '과정 수정' : '과정 등록'} onClose={() => set(null)} footer={
      <><Button variant="ghost" onClick={() => set(null)}>닫기</Button><Button disabled={busy || !!err} onClick={onSave}>{v.id ? '저장' : '등록'}</Button></>
    }>
      <div className="form">
        <Field label="과정 이름"><Input id="a-course-title" value={v.title} placeholder="예: Navisworks 간섭검토 실무" onChange={(e) => up({ title: e.target.value })} /></Field>
        <div className="form-row">
          <Field label="교육 기관"><Input id="a-course-provider" value={v.provider} onChange={(e) => up({ provider: e.target.value })} /></Field>
          <Field label="형태"><Select id="a-course-format" value={v.format} onChange={(e) => up({ format: e.target.value as Course['format'] })} options={['오프라인', '온라인', '혼합']} /></Field>
        </div>
        <div className="form-row">
          <Field label="기간"><Input id="a-course-duration" value={v.duration} placeholder="1일" onChange={(e) => up({ duration: e.target.value })} /></Field>
          <Field label="수강료 (원)"><Input id="a-course-price" type="number" min={0} step={10000} value={v.price} onChange={(e) => up({ price: Math.max(0, Number(e.target.value) || 0) })} /></Field>
        </div>
        <div className="form-row">
          <Field label="다음 일정"><Input id="a-course-date" type="date" value={v.next_date ?? ''} onChange={(e) => up({ next_date: e.target.value || null })} /></Field>
          <Field label="정원"><Input id="a-course-seats" type="number" min={1} value={v.seats} onChange={(e) => up({ seats: Math.max(1, Number(e.target.value) || 1) })} /></Field>
        </div>
        <Field label="수료 기술" hint="쉼표로 구분. 수료하면 '<기술> 수료' 배지와 툴이 프로필에 붙습니다. 현장의 사용 툴 이름과 똑같이 적어야 적합도에 반영됩니다."><Input id="a-course-skills" value={v.skills} placeholder="Navisworks, Revit" onChange={(e) => up({ skills: e.target.value })} /></Field>
        <Field label="소개"><TextArea id="a-course-summary" value={v.summary} onChange={(e) => up({ summary: e.target.value })} /></Field>
        <Field label="외부 신청 주소 (선택)"><Input id="a-course-url" value={v.external_url ?? ''} placeholder="https://" onChange={(e) => up({ external_url: e.target.value })} /></Field>
        {err && <p className="field-error">{err}</p>}
      </div>
    </Modal>
  )
}
