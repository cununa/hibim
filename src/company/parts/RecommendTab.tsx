// 추천 인재 탭: 제안 받기를 켠 인력 중 아직 지원하지 않은 사람을 적합도 순으로
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { computeFit } from '@/lib/fit'
import { maskName } from '@/lib/format'
import { Button, Empty, ErrorBox, Loading, Pill, useToast } from '@/ui'
import type { Company, WorkerProfile } from '@/types'
import { byId, hasPass, nameOf, sendOffer } from '../lib'
import type { BoardData } from './boardData'
import { OfferModal } from './OfferModal'
import { TalentCard } from './TalentCard'

const OFFER_LABEL = { sent: '제안 보냄', accepted: '수락함', declined: '거절함' } as const

export function RecommendTab({ data, company }: { data: BoardData; company: Company }) {
  const toast = useToast()
  const pass = hasPass(company)
  const [target, setTarget] = useState<WorkerProfile | null>(null)
  const q = useQuery(async () => {
    const [profiles, offers, enrollments] = await Promise.all([
      api.db.list('worker_profiles', { eq: { open_to_offers: true } }),
      api.db.list('offers', { eq: { site_id: data.site.id } }),
      api.db.list('enrollments', { eq: { status: 'completed' } }),
    ])
    const users = profiles.length ? await api.db.list('users', { in: { col: 'id', values: profiles.map((p) => p.id) } }) : []
    return { profiles, offers, enrollments, users: byId(users) }
  }, [data.site.id])

  if (q.loading && !q.data) return <Loading />
  if (q.error || !q.data) return <ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} />

  const applied = new Set(data.apps.map((a) => a.worker_id))
  const blocked = new Set([...q.data.users.values()].filter((u) => u.status === 'blocked').map((u) => u.id))
  const ranked = q.data.profiles
    .filter((p) => !applied.has(p.id) && !blocked.has(p.id))
    .map((p) => ({ p, fit: computeFit(p, data.site, { enrollments: q.data!.enrollments, courses: data.courses }).score }))
    .sort((a, b) => b.fit - a.fit)
  const shown = pass ? ranked.slice(0, 30) : ranked.slice(0, 3)
  const offerOf = (id: string) => q.data!.offers.find((o) => o.worker_id === id)
  const canOffer = data.site.status === 'open'

  if (ranked.length === 0) return <Empty title="추천할 인재가 없습니다">제안 받기를 켠 인력이 모두 이미 지원했거나 아직 없습니다.</Empty>

  return (
    <div className="stack">
      {!pass && (
        <div className="box box-beam b-banner" id="pass-notice">
          <span><b>인재풀 열람권이 없습니다.</b> 이 현장에 맞는 인재 {ranked.length}명 중 상위 3명만 가린 채 보여 드립니다. 열람권이 있으면 프로필을 보고 먼저 제안할 수 있습니다.</span>
          <Link to="/biz/billing?product=talent_pass" className="btn btn-dark btn-sm">인재풀 열람권 구매</Link>
        </div>
      )}
      {pass && !canOffer && <div className="box small">게시 중인 현장에서만 제안을 보낼 수 있습니다. 공고가 승인되면 제안 버튼이 열립니다.</div>}
      <div className="b-talent-grid">
        {shown.map(({ p, fit }) => {
          const o = offerOf(p.id)
          return (
            <TalentCard key={p.id} profile={p} name={nameOf(q.data!.users, p.id)} fit={fit} locked={!pass}
              action={!pass ? undefined : o ? <Pill tone={o.status === 'accepted' ? 'ok' : o.status === 'declined' ? 'bad' : 'mute'}>{OFFER_LABEL[o.status]}</Pill>
                : <Button size="sm" disabled={!canOffer} onClick={() => setTarget(p)}>제안 보내기</Button>} />
          )
        })}
      </div>
      <OfferModal open={!!target} who={target ? maskName(nameOf(q.data.users, target.id)) : ''} sites={[]} fixedSite={data.site} onClose={() => setTarget(null)}
        onSend={async (site, msg) => {
          if (!target) return
          try { await sendOffer(company, site, target.id, msg); toast('제안을 보냈습니다.'); setTarget(null); q.reload() }
          catch (e) { toast((e as Error).message || '제안을 보내지 못했습니다. 다시 시도해 주세요.', 'bad') }
        }} />
    </div>
  )
}
