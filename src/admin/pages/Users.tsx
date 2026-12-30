// /admin/users 회원
import { useState } from 'react'
import { api } from '@/api'
import type { Role, User } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { ymd } from '@/lib/format'
import { Button, Empty, Input, Page, Pill, Select, Table } from '@/ui'
import { ContactView, QueryState, Toolbar, useAct } from '../parts/common'

const ROLE: Record<Role, string> = { worker: '인력', company: '기업', admin: '운영자' }

async function load() {
  const [users, companies] = await Promise.all([api.db.list('users', { order: { col: 'created_at', asc: false } }), api.db.list('companies')])
  return { users, companies }
}

export default function Users() {
  const q = useQuery(load)
  const { user: me } = useAuth()
  const { busy, act } = useAct()
  const [kw, setKw] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const d = q.data

  const setBlocked = (u: User, blocked: boolean) => act(async () => {
    await api.db.update('users', u.id, { status: blocked ? 'blocked' : 'active' }); q.reload()
  }, blocked ? `${u.name} 님 이용을 정지했습니다` : `${u.name} 님 정지를 풀었습니다`)

  let body = null
  if (d) {
    const coOf = (id: string) => d.companies.find((c) => c.owner_id === id)
    const k = kw.trim().toLowerCase()
    const rows = d.users.filter((u) => (!k || (u.name + ' ' + (coOf(u.id)?.name ?? '')).toLowerCase().includes(k)) && (!role || u.role === role) && (!status || u.status === status))
    body = (
      <>
        <Toolbar>
          <Input id="a-user-kw" className="a-search" placeholder="이름 또는 기업명" value={kw} onChange={(e) => setKw(e.target.value)} />
          <Select id="a-user-role" aria-label="역할" value={role} onChange={(e) => setRole(e.target.value)} options={[{ value: '', label: '역할 전체' }, ...(Object.keys(ROLE) as Role[]).map((r) => ({ value: r, label: ROLE[r] }))]} />
          <Select id="a-user-status" aria-label="상태" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: '상태 전체' }, { value: 'active', label: '이용 중' }, { value: 'blocked', label: '정지' }]} />
          <span className="a-count num">{rows.length}명</span>
        </Toolbar>
        {rows.length === 0 ? <Empty title="조건에 맞는 회원이 없습니다" /> : (
          <Table head={['이름', '역할', '소속', '가입일', '상태', '연락처', '']}>
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="strong">{u.name}</td>
                <td><Pill tone={u.role === 'admin' ? 'beam' : u.role === 'company' ? 'blue' : 'mute'}>{ROLE[u.role]}</Pill></td>
                <td>{coOf(u.id)?.name ?? <span className="muted">-</span>}</td>
                <td className="num a-nowrap">{ymd(u.created_at)}</td>
                <td>{u.status === 'blocked' ? <Pill tone="bad">정지</Pill> : <Pill tone="ok">이용 중</Pill>}</td>
                <td><ContactView userId={u.id} /></td>
                <td><div className="a-acts">
                  {u.id === me?.id ? <span className="muted small">내 계정</span>
                    : u.status === 'blocked' ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => setBlocked(u, false)}>정지 해제</Button>
                    : <Button size="sm" variant="danger" disabled={busy} onClick={() => { if (confirm(`${u.name} 님의 이용을 정지할까요? 정지되면 로그인할 수 없습니다.`)) void setBlocked(u, true) }}>이용 정지</Button>}
                </div></td>
              </tr>
            ))}
          </Table>
        )}
      </>
    )
  }
  return <Page title="회원" sub="이용 정지된 계정은 로그인할 수 없습니다."><QueryState q={q}>{body}</QueryState></Page>
}
