// /admin/verify 이력 검증: 대기열 + 전체 인력
import { useState } from 'react'
import { api } from '@/api'
import type { Grade, WorkerProfile } from '@/types'
import { GRADES } from '@/types'
import { useQuery } from '@/lib/useQuery'
import { careerYears, defaultGrade, profileGrade } from '@/lib/grade'
import { timeAgo } from '@/lib/format'
import { Empty, GradePill, Input, Page, Pill, Select, Table, Tabs, Button, type Tone } from '@/ui'
import { QueryState, Toolbar, byId, useIdParam, useTabParam } from '../parts/common'
import { VerifyDetail } from '../parts/VerifyDetail'

const TABS = ['queue', 'all'] as const
export const V_LABEL: Record<WorkerProfile['verify_status'], string> = { none: '미검증', requested: '검증 요청', verified: '검증 완료' }
export const V_TONE: Record<WorkerProfile['verify_status'], Tone> = { none: 'mute', requested: 'warn', verified: 'ok' }

async function load() {
  const [profiles, users] = await Promise.all([api.db.list('worker_profiles', { order: { col: 'updated_at', asc: true } }), api.db.list('users', { eq: { role: 'worker' } })])
  return { profiles, users }
}

export default function Verify() {
  const q = useQuery(load)
  const [tab, setTab] = useTabParam(TABS, 'queue')
  const [openId, setOpenId] = useIdParam()
  const [kw, setKw] = useState('')
  const [grade, setGrade] = useState('')
  const [vs, setVs] = useState('')
  const d = q.data

  let body = null
  if (d) {
    const users = byId(d.users)
    const name = (p: WorkerProfile) => users.get(p.id)?.name ?? '(이름 없음)'
    const queue = d.profiles.filter((p) => p.verify_status === 'requested')
    const k = kw.trim().toLowerCase()
    const all = d.profiles.filter((p) =>
      (!k || (name(p) + ' ' + p.headline + ' ' + p.region + ' ' + p.trades.join(' ')).toLowerCase().includes(k)) &&
      (!grade || (grade === '미정' ? profileGrade(p) === null : profileGrade(p) === grade)) && (!vs || p.verify_status === vs))
    const rows = tab === 'queue' ? queue : all
    const current = d.profiles.find((p) => p.id === openId) ?? null
    body = (
      <>
        <Tabs tabs={[{ key: 'queue', label: '검증 대기', count: queue.length }, { key: 'all', label: '전체 인력', count: d.profiles.length }]} value={tab} onChange={setTab} />
        {tab === 'all' && (
          <Toolbar>
            <Input id="a-verify-kw" className="a-search" placeholder="이름, 한 줄 소개, 지역, 공종" value={kw} onChange={(e) => setKw(e.target.value)} />
            <Select id="a-verify-grade" aria-label="등급" value={grade} onChange={(e) => setGrade(e.target.value)} options={[{ value: '', label: '등급 전체' }, ...GRADES, { value: '미정', label: '등급 미정' }]} />
            <Select id="a-verify-status" aria-label="검증 상태" value={vs} onChange={(e) => setVs(e.target.value)} options={[{ value: '', label: '검증 상태 전체' }, ...(['none', 'requested', 'verified'] as const).map((v) => ({ value: v, label: V_LABEL[v] }))]} />
            <span className="a-count num">{all.length}명</span>
          </Toolbar>
        )}
        {rows.length === 0 ? <Empty title={tab === 'queue' ? '검증을 기다리는 인력이 없습니다' : '조건에 맞는 인력이 없습니다'} /> : (
          <Table head={['이름', '한 줄 소개', '건설 · BIM 경력', '계산 등급', '확정 등급', '배지', '검증', tab === 'queue' ? '요청' : '수정', '']}>
            {rows.map((p) => {
              const y = careerYears(p.careers)
              return (
                <tr key={p.id}>
                  <td><button type="button" className="a-title" onClick={() => setOpenId(p.id)}>{name(p)}</button><div className="a-sub">{p.region || '-'}</div></td>
                  <td className="small">{p.headline || <span className="muted">-</span>}<div className="a-sub">{p.trades.join(' · ')}</div></td>
                  <td className="num a-nowrap">{y.total}년 · {y.bim}년</td>
                  <td><GradePill grade={defaultGrade(y)} /></td>
                  <td>{p.admin_grade ? <GradePill grade={p.admin_grade as Grade} /> : <span className="muted small">미확정</span>}</td>
                  <td className="num">{p.badges.filter((b) => b.status === 'verified').length}</td>
                  <td><Pill tone={V_TONE[p.verify_status]}>{V_LABEL[p.verify_status]}</Pill></td>
                  <td className="small muted a-nowrap">{timeAgo(p.updated_at)}</td>
                  <td><div className="a-acts"><Button size="sm" variant={p.verify_status === 'requested' ? 'primary' : 'ghost'} onClick={() => setOpenId(p.id)}>{p.verify_status === 'requested' ? '검증하기' : '상세'}</Button></div></td>
                </tr>
              )
            })}
          </Table>
        )}
        {current && <VerifyDetail key={current.id} profile={current} name={name(current)} onClose={() => setOpenId(null)} onSaved={(close) => { if (close) setOpenId(null); q.reload() }} />}
      </>
    )
  }
  return <Page title="이력 검증" sub="경력 산입 여부를 조정하고 등급과 배지를 확정합니다."><QueryState q={q}>{body}</QueryState></Page>
}
