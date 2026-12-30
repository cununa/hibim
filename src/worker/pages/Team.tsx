// 팀: 만들기 · 코드로 참여 · 나가기
import { useState } from 'react'
import { api } from '@/api'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { notify } from '@/lib/notify'
import { Button, Card, ErrorBox, Field, Input, Loading, Modal, Page, Pill, Section, TextArea, useToast } from '@/ui'
import { ensureProfile, errMsg } from '../parts/data'

const codeOf = (teamId: string) => teamId.slice(0, 8).toUpperCase()

export function Team() {
  const { user } = useAuth()
  const toast = useToast()
  const [name, setName] = useState('')
  const [intro, setIntro] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const q = useQuery(async () => {
    const profile = await api.db.get('worker_profiles', user!.id)
    const team = profile?.team_id ? await api.db.get('teams', profile.team_id) : null
    const members = team ? await api.db.list('users', { in: { col: 'id', values: team.member_ids } }) : []
    return { team, members }
  }, [user?.id])

  if (!user) return null
  if (q.loading && !q.data) return <Page narrow title="팀"><Loading /></Page>
  if (q.error || !q.data) return <Page narrow title="팀"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /></Page>
  const { team, members } = q.data
  const isLeader = team?.leader_id === user.id

  const run = async (fn: () => Promise<void>, okMsg: string, failMsg: string) => {
    setBusy(true)
    try { await fn(); toast(okMsg); q.reload() } catch (e) { toast(errMsg(e, failMsg), 'bad') } finally { setBusy(false) }
  }
  const create = () => {
    if (name.trim().length < 2) { toast('팀 이름을 2자 이상 적어 주세요.', 'bad'); return }
    run(async () => {
      await ensureProfile(user.id)
      const t = await api.db.insert('teams', { leader_id: user.id, name: name.trim(), member_ids: [user.id], intro: intro.trim() })
      await api.db.update('worker_profiles', user.id, { team_id: t.id })
      setName(''); setIntro('')
    }, '팀을 만들었습니다. 팀 코드를 팀원에게 알려 주세요.', '팀을 만들지 못했습니다. 다시 시도해 주세요.')
  }
  const join = () => {
    const c = code.trim().toUpperCase()
    if (!c) { toast('팀 코드를 입력해 주세요.', 'bad'); return }
    run(async () => {
      const t = (await api.db.list('teams')).find((x) => codeOf(x.id) === c)
      if (!t) throw new Error('이 코드의 팀이 없습니다. 팀 리더에게 코드를 다시 확인해 주세요.')
      await ensureProfile(user.id)
      if (!t.member_ids.includes(user.id)) await api.db.update('teams', t.id, { member_ids: [...t.member_ids, user.id] })
      await api.db.update('worker_profiles', user.id, { team_id: t.id })
      await notify(t.leader_id, '팀원이 들어왔습니다', `${user.name} 님이 ${t.name} 팀에 참여했습니다.`, '/me/team')
      setCode('')
    }, '팀에 참여했습니다.', '참여하지 못했습니다. 다시 시도해 주세요.')
  }
  const leave = () => team && run(async () => {
    if (isLeader) {
      for (const id of team.member_ids) {
        await api.db.update('worker_profiles', id, { team_id: null }).catch(() => {})
        if (id !== user.id) await notify(id, '팀이 해체되었습니다', `${team.name} 팀을 리더가 해체했습니다.`, '/me/team')
      }
      await api.db.remove('teams', team.id)
    } else {
      await api.db.update('teams', team.id, { member_ids: team.member_ids.filter((x) => x !== user.id) })
      await api.db.update('worker_profiles', user.id, { team_id: null })
      await notify(team.leader_id, '팀원이 나갔습니다', `${user.name} 님이 ${team.name} 팀에서 나갔습니다.`, '/me/team')
    }
    setConfirm(false)
  }, isLeader ? '팀을 해체했습니다.' : '팀에서 나왔습니다.', '처리하지 못했습니다. 다시 시도해 주세요.')

  if (!team) {
    return (
      <Page narrow title="팀" sub="함께 다니는 동료가 있으면 팀으로 묶어 한 번에 지원하세요.">
        <Section title="팀 코드로 참여">
          <Card><div className="form">
            <Field label="팀 코드" hint="팀 리더의 팀 화면에 보이는 8자리 코드입니다."><Input id="team-code" autoCapitalize="characters" autoComplete="off" maxLength={8} placeholder="예: 3F9A1C2B" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
            <Button variant="dark" disabled={busy} onClick={join}>팀 참여</Button>
          </div></Card>
        </Section>
        <Section title="새 팀 만들기">
          <Card><div className="form">
            <Field label="팀 이름"><Input id="team-name" maxLength={20} placeholder="예: 청주 MEP 3인조" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="팀 소개 (선택)"><TextArea id="team-intro" rows={3} placeholder="함께 한 현장, 구성(배관 2 · 전기 1) 등" value={intro} onChange={(e) => setIntro(e.target.value)} /></Field>
            <Button disabled={busy} onClick={create}>팀 만들기</Button>
            <p className="small muted">만든 사람이 리더가 되고, 리더는 현장에 지원할 때 "팀 동반 지원"을 고를 수 있습니다.</p>
          </div></Card>
        </Section>
      </Page>
    )
  }
  return (
    <Page narrow title={team.name} sub={team.intro || undefined}>
      <Card>
        <div className="row-between">
          <div><div className="small muted">팀 코드</div><div className="w-code" id="team-code-view">{codeOf(team.id)}</div></div>
          <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard?.writeText(codeOf(team.id)).then(() => toast('팀 코드를 복사했습니다.'), () => toast('복사하지 못했습니다. 코드를 직접 적어 주세요.', 'bad')) }}>코드 복사</Button>
        </div>
        <p className="small sub" style={{ marginTop: 8 }}>{isLeader ? '이 코드를 팀원에게 알려 주세요. 팀원은 내 정보 › 팀에서 코드를 넣어 참여합니다.' : '리더가 현장에 "팀 동반 지원"을 하면 팀이 함께 검토됩니다.'}</p>
      </Card>
      <Section title="팀원" right={<span className="small muted">{team.member_ids.length}명</span>}>
        <Card><div className="w-list">
          {team.member_ids.map((id) => (
            <div key={id} className="w-item">
              <b className="small">{members.find((m) => m.id === id)?.name ?? '탈퇴한 사용자'}{id === user.id ? ' (나)' : ''}</b>
              {id === team.leader_id && <Pill tone="beam">리더</Pill>}
            </div>
          ))}
        </div></Card>
      </Section>
      <div style={{ marginTop: 20, textAlign: 'right' }}><Button variant="danger" onClick={() => setConfirm(true)}>{isLeader ? '팀 해체' : '팀 나가기'}</Button></div>
      <Modal open={confirm} title={isLeader ? '팀을 해체할까요?' : '팀에서 나갈까요?'} onClose={() => setConfirm(false)}
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>그대로 두기</Button><Button variant="danger" disabled={busy} onClick={leave}>{isLeader ? '팀 해체' : '팀 나가기'}</Button></>}>
        <p className="sub">{isLeader ? '팀원 모두 팀에서 빠집니다. 이미 넣은 지원은 그대로 남습니다.' : '코드를 다시 넣으면 언제든 다시 참여할 수 있습니다.'}</p>
      </Modal>
    </Page>
  )
}
