// 평가 탭: 확정자 평가(기업 → 인력), 이 현장에 달린 인력의 익명 평가 보기
import { useState } from 'react'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { timeAgo } from '@/lib/format'
import { Button, Card, Check, Empty, ErrorBox, GradePill, Input, Loading, Pill, Section, useToast } from '@/ui'
import type { Application, Company } from '@/types'
import { nameOf } from '../lib'
import type { BoardData } from './boardData'

type Draft = { score: number; rehire: boolean; comment: string }

export function EvalTab({ data, company }: { data: BoardData; company: Company }) {
  const toast = useToast()
  const { site } = data
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [busy, setBusy] = useState(false)
  const confirmed = data.apps.filter((a) => a.stage === 'confirmed')
  const q = useQuery(async () => {
    const [evals, reviews] = await Promise.all([
      api.db.list('worker_evals', { eq: { company_id: company.id } }),
      api.db.list('site_reviews', { eq: { site_id: site.id }, order: { col: 'created_at', asc: false } }),
    ])
    return { evals, reviews }
  }, [site.id])

  if (q.loading && !q.data) return <Loading />
  if (q.error || !q.data) return <ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} />
  const { evals, reviews } = q.data
  const avg = reviews.length ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10 : null

  async function save(a: Application) {
    const d = drafts[a.id]
    if (!d || d.score < 1) { toast('점수를 1–5 중에서 골라 주세요.', 'bad'); return }
    setBusy(true)
    try {
      await api.db.insert('worker_evals', { application_id: a.id, company_id: company.id, worker_id: a.worker_id, score: d.score, rehire: d.rehire, comment: d.comment.trim() })
      toast('평가를 저장했습니다.'); q.reload()
    } catch (e) { toast((e as Error).message || '저장하지 못했습니다. 다시 시도해 주세요.', 'bad') }
    finally { setBusy(false) }
  }

  return (
    <div>
      <h2 style={{ marginBottom: 10 }}>인력 평가</h2>
      <p className="b-hint" style={{ marginBottom: 10 }}>평가는 다른 기업이 이 인력을 검토할 때 평균 점수와 재투입 의사 건수로만 보입니다. 코멘트는 운영자만 봅니다.</p>
      {confirmed.length === 0 ? <Empty title="평가할 인원이 없습니다">확정한 인원이 생기면 평가할 수 있습니다.</Empty> : (
        <Card pad={false}>
          {confirmed.map((a) => {
            const done = evals.find((e) => e.application_id === a.id)
            const d = drafts[a.id] ?? { score: 0, rehire: true, comment: '' }
            const setD = (patch: Partial<Draft>) => setDrafts((x) => ({ ...x, [a.id]: { ...d, ...patch } }))
            return (
              <div key={a.id} className="b-person" style={{ gridTemplateColumns: '1fr' }} data-eval={a.id}>
                <div className="row-between wrap">
                  <span className="row"><b>{nameOf(data.users, a.worker_id)}</b><GradePill grade={a.grade} /></span>
                  {done && <span className="row"><Pill tone="ok">{done.score}점</Pill><Pill tone={done.rehire ? 'blue' : 'mute'}>{done.rehire ? '재투입 의사 있음' : '재투입 의사 없음'}</Pill></span>}
                </div>
                {done ? (done.comment && <p className="small sub">{done.comment}</p>) : (
                  <div className="stack-sm">
                    <div className="row wrap">
                      <div className="b-stars" role="radiogroup" aria-label="점수">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={d.score === n} className={d.score === n ? 'on' : ''} onClick={() => setD({ score: n })}>{n}</button>)}</div>
                      <Check label="다시 함께 일하고 싶다" checked={d.rehire} onChange={(v) => setD({ rehire: v })} />
                    </div>
                    <div className="row">
                      <Input id={`eval-comment-${a.id}`} value={d.comment} maxLength={200} placeholder="한 줄 코멘트 (선택)" onChange={(e) => setD({ comment: e.target.value })} />
                      <Button size="sm" disabled={busy} onClick={() => save(a)}>평가 저장</Button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </Card>
      )}

      <Section title="이 현장에 대한 인력 평가" right={avg != null ? <span className="strong num">평균 {avg}점 · {reviews.length}건</span> : undefined}>
        {reviews.length === 0 ? <Empty title="아직 평가가 없습니다">현장이 진행되면 인력이 익명으로 평가를 남깁니다.</Empty> : (
          <Card pad={false}>
            {reviews.map((r) => (
              <div key={r.id} className="b-list-row">
                <span className="grow"><Pill tone={r.rating >= 4 ? 'ok' : r.rating >= 3 ? 'mute' : 'bad'}>{r.rating}점</Pill> {r.text || '내용 없음'}</span>
                <span className="muted small">익명 · {timeAgo(r.created_at)}</span>
              </div>
            ))}
          </Card>
        )}
      </Section>
    </div>
  )
}
