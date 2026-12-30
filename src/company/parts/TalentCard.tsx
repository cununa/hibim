// 인재 카드 (추천 인재 탭·인재풀 공용). 이름은 항상 가린다.
import type { ReactNode } from 'react'
import { careerYears, profileGrade } from '@/lib/grade'
import { maskName, pay, ymd } from '@/lib/format'
import { Card, GradePill } from '@/ui'
import type { WorkerProfile } from '@/types'
import { availOf } from '../lib'

export function TalentCard({ profile: p, name, fit, locked, action }: { profile: WorkerProfile; name: string; fit?: number; locked?: boolean; action?: ReactNode }) {
  const y = careerYears(p.careers)
  const clients = [...new Set(p.careers.map((c) => c.client).filter(Boolean))]
  const verified = p.badges.filter((b) => b.status === 'verified').length
  const avail = availOf(p)
  return (
    <Card className="stack-sm" >
      <div className="row-between">
        <span className="row wrap"><b>{locked ? '○○○' : maskName(name)}</b><GradePill grade={profileGrade(p)} /></span>
        {fit != null && <span className="fit" title="적합도">적합도 {fit}</span>}
      </div>
      <div className={locked ? 'b-blur stack-sm' : 'stack-sm'} aria-hidden={locked}>
        <div className="sub small">{p.headline || p.trades.join(' · ') || '소개 없음'}</div>
        <div className="muted small num">총 {y.total}년 · BIM {y.bim}년 · 배지 {verified} · {p.region || '지역 미입력'}</div>
        <div className="tags">
          {p.trades.slice(0, 3).map((t) => <span key={t} className="tag tag-blue">{t}</span>)}
          {p.tools.slice(0, 3).map((t) => <span key={t.name} className="tag tag-mute">{t.name}</span>)}
          {clients.map((c) => <span key={c} className="tag">{c.endsWith('현장') ? c : c + ' 현장'} 경험</span>)}
        </div>
        <div className="muted small">{avail ? `${ymd(avail)} 이후 가능` : '바로 가능'}{p.overseas_ok && ' · 해외 가능'}{p.desired_pay ? ` · 희망 ${pay(p.desired_pay)}` : ''}</div>
      </div>
      {action && <div className="row" style={{ justifyContent: 'flex-end' }}>{action}</div>}
    </Card>
  )
}
