// 내 현장: 계약 · 서류 · 출역/급여 · 평가
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '@/api'
import type { Application, Attendance, Contract, DocItem } from '@/types'
import { useAuth } from '@/lib/auth'
import { useQuery } from '@/lib/useQuery'
import { nowIso, pay, payOrTbd, prorate, today, ym, ymd } from '@/lib/format'
import { BenefitTags, Button, Card, Chip, Empty, ErrorBox, Field, Input, KV, Loading, Modal, Page, Pill, Section, StagePill, TextArea, useToast, type Tone } from '@/ui'
import { companyLabel, errMsg, notifyCompany } from '../parts/data'

const DOC_TONE: Record<DocItem['status'], [Tone, string]> = { missing: ['warn', '미제출'], uploaded: ['blue', '확인 대기'], approved: ['ok', '승인'], rejected: ['bad', '반려 · 다시 제출'] }
const ATT_TONE: Record<Attendance['status'], [Tone, string]> = { submitted: ['beam', '확인 필요'], worker_ok: ['ok', '확인함'], disputed: ['bad', '이의 제기'], settled: ['mute', '정산 완료'] }

export function Work() {
  const { user } = useAuth()
  const toast = useToast()
  const [sel, setSel] = useState<string | null>(null)
  const [sign, setSign] = useState<Contract | null>(null)
  const [signName, setSignName] = useState('')
  const [dispute, setDispute] = useState<Attendance | null>(null)
  const [note, setNote] = useState('')
  const [rating, setRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const [busy, setBusy] = useState(false)

  const q = useQuery(async () => {
    const uid = user!.id
    const [apps, sites, companies, contracts, docs, att, reviews, evals] = await Promise.all([
      api.db.list('applications', { eq: { worker_id: uid }, order: { col: 'updated_at', asc: false } }), api.db.list('sites'), api.db.list('companies'),
      api.db.list('contracts', { eq: { worker_id: uid } }), api.db.list('documents', { eq: { worker_id: uid } }),
      api.db.list('attendance', { eq: { worker_id: uid }, order: { col: 'month', asc: false } }),
      api.db.list('site_reviews', { eq: { worker_id: uid } }), api.db.list('worker_evals', { eq: { worker_id: uid } }),
    ])
    return { apps: apps.filter((a) => a.stage === 'picked' || a.stage === 'confirmed'), sites: new Map(sites.map((s) => [s.id, s])), companies: new Map(companies.map((c) => [c.id, c])), contracts, docs, att, reviews, evals }
  }, [user?.id])

  if (!user) return null
  if (q.loading && !q.data) return <Page narrow title="내 현장"><Loading /></Page>
  if (q.error || !q.data) return <Page narrow title="내 현장"><ErrorBox message={q.error ?? '불러오지 못했습니다.'} onRetry={q.reload} /></Page>
  const d = q.data
  if (d.apps.length === 0) {
    return <Page narrow title="내 현장"><Empty title="아직 픽되거나 확정된 현장이 없습니다">픽되면 여기서 계약 서명, 서류 제출, 출역 확인을 합니다. <Link className="link" to="/me/applications">지원 현황 보기</Link></Empty></Page>
  }
  const app: Application = d.apps.find((a) => a.id === sel) ?? d.apps.find((a) => a.stage === 'confirmed') ?? d.apps[0]
  const site = d.sites.get(app.site_id)
  const contracts = d.contracts.filter((c) => c.application_id === app.id)
  const docs = d.docs.filter((x) => x.application_id === app.id)
  const att = d.att.filter((x) => x.application_id === app.id)
  const myReview = d.reviews.find((r) => r.site_id === app.site_id)
  const evals = d.evals.filter((e) => e.application_id === app.id)
  const bizLink = `/biz/sites/${app.site_id}`

  const run = async (fn: () => Promise<void>, okMsg: string, failMsg: string) => {
    setBusy(true)
    try { await fn(); toast(okMsg); q.reload() } catch (e) { toast(errMsg(e, failMsg), 'bad') } finally { setBusy(false) }
  }
  const doSign = () => sign && run(async () => {
    await api.db.update('contracts', sign.id, { worker_signed_at: nowIso() })
    await notifyCompany(sign.company_id, '계약서에 서명했습니다', `${user.name} 님이 ${site?.title ?? '현장'} 계약서에 서명했습니다.`, bizLink)
    setSign(null); setSignName('')
  }, '서명했습니다.', '서명하지 못했습니다. 다시 시도해 주세요.')
  const upload = (doc: DocItem, file: File | undefined) => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { toast('10MB 이하 파일만 올릴 수 있습니다.', 'bad'); return }
    run(async () => {
      const r = await api.files.upload(file, `documents/${app.id}`)
      await api.db.update('documents', doc.id, { status: 'uploaded', file_name: r.name, updated_at: nowIso() })
      await notifyCompany(doc.company_id, '서류가 제출되었습니다', `${user.name} 님이 "${doc.name}" 서류를 올렸습니다.`, bizLink)
    }, `"${doc.name}" 서류를 올렸습니다.`, '파일을 올리지 못했습니다. 다시 시도해 주세요.')
  }
  const okAtt = (a: Attendance) => run(async () => {
    await api.db.update('attendance', a.id, { status: 'worker_ok' })
    await notifyCompany(a.company_id, '출역 내역을 확인했습니다', `${user.name} 님이 ${ym(a.month)} 출역 내역을 확인했습니다.`, bizLink)
  }, '확인했습니다.', '처리하지 못했습니다. 다시 시도해 주세요.')
  const doDispute = () => {
    if (!dispute) return
    if (note.trim().length < 5) { toast('어떤 점이 다른지 5자 이상 적어 주세요.', 'bad'); return }
    run(async () => {
      await api.db.update('attendance', dispute.id, { status: 'disputed', note: note.trim() })
      await notifyCompany(dispute.company_id, '출역 내역에 이의가 제기되었습니다', `${user.name} 님 · ${ym(dispute.month)}: ${note.trim()}`, bizLink)
      setDispute(null); setNote('')
    }, '이의를 보냈습니다. 기업이 확인합니다.', '보내지 못했습니다. 다시 시도해 주세요.')
  }
  const sendReview = () => {
    if (rating < 1) { toast('점수를 골라 주세요.', 'bad'); return }
    if (reviewText.trim().length < 10) { toast('평가를 10자 이상 적어 주세요.', 'bad'); return }
    run(async () => {
      await api.db.insert('site_reviews', { site_id: app.site_id, company_id: app.company_id, worker_id: user.id, rating, text: reviewText.trim() })
      setRating(0); setReviewText('')
    }, '평가를 남겼습니다. 이름 없이 공개됩니다.', '평가를 남기지 못했습니다. 다시 시도해 주세요.')
  }

  return (
    <Page narrow title="내 현장">
      {d.apps.length > 1 && (
        <div className="chips chips-scroll" style={{ marginBottom: 12 }}>
          {d.apps.map((a) => <Chip key={a.id} on={a.id === app.id} onClick={() => setSel(a.id)}>{d.sites.get(a.site_id)?.title ?? '현장'}</Chip>)}
        </div>
      )}
      <Card>
        <div className="row-between" style={{ alignItems: 'flex-start' }}>
          <div className="grow">
            <div className="small sub">{companyLabel(d.companies.get(app.company_id))}</div>
            <Link to={`/sites/${app.site_id}`} className="site-title">{site?.title ?? '현장'}</Link>
            {site && <div className="small muted">{site.region} · {ymd((app.agreed ?? site).start_date)} – {ymd((app.agreed ?? site).end_date)} · {app.grade}</div>}
            {app.agreed && <div style={{ marginTop: 8 }}><div className="small sub" style={{ marginBottom: 4 }}>확정 당시 조건 ({ymd(app.agreed.at)}) · 공고가 바뀌어도 그대로 적용됩니다</div><BenefitTags benefits={app.agreed.benefits} /></div>}
          </div>
          <StagePill stage={app.stage} />
        </div>
      </Card>

      <Section title="계약">
        {contracts.length === 0 ? <Empty title="아직 계약서가 오지 않았습니다">기업이 계약서를 보내면 알림으로 알려드립니다.</Empty> : contracts.map((c) => (
          <Card key={c.id}>
            <div className="row-between"><b>{c.kind === '근로계약' ? '근로계약 (직접 고용)' : '기술용역 계약'}</b>{c.worker_signed_at ? <Pill tone="ok">서명 완료</Pill> : <Pill tone="beam">서명 필요</Pill>}</div>
            <div style={{ margin: '10px 0' }}><KV items={[['급여', payOrTbd(c.pay)], ['기간', `${ymd(c.start_date)} – ${ymd(c.end_date)}`], ['기업 서명', c.company_signed_at ? ymd(c.company_signed_at) : '아직'], ['내 서명', c.worker_signed_at ? ymd(c.worker_signed_at) : '아직']]} /></div>
            {c.terms && <div className="box w-terms">{c.terms}</div>}
            {!c.worker_signed_at && <div style={{ marginTop: 12 }}><Button block onClick={() => { setSign(c); setSignName('') }}>내용 확인하고 서명하기</Button></div>}
          </Card>
        ))}
      </Section>

      <Section title="서류" right={docs.length ? <span className="small muted num">{docs.filter((x) => x.status === 'approved' || x.status === 'uploaded').length}/{docs.length} 제출</span> : undefined}>
        {docs.length === 0 ? <Empty title="제출할 서류가 없습니다">기업이 서류를 요청하면 여기에 목록이 생깁니다.</Empty> : (
          <Card><div className="w-list">
            {docs.map((x) => (
              <div key={x.id} className="w-item" style={{ flexWrap: 'wrap' }}>
                <div className="grow"><b className="small">{x.name}</b>{x.file_name && <div className="small muted">{x.file_name}</div>}</div>
                <Pill tone={DOC_TONE[x.status][0]}>{DOC_TONE[x.status][1]}</Pill>
                {x.status !== 'approved' && (
                  <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
                    {x.status === 'missing' ? '파일 올리기' : '다시 올리기'}
                    <input id={`doc-file-${x.id}`} type="file" hidden disabled={busy} onChange={(e) => { upload(x, e.target.files?.[0]); e.target.value = '' }} />
                  </label>
                )}
              </div>
            ))}
          </div></Card>
        )}
      </Section>

      <Section title="출역 · 급여">
        {att.length === 0 ? <Empty title="아직 출역 내역이 없습니다">매달 기업이 출역 일수를 올리면 여기서 확인합니다.</Empty> : (
          <div className="stack">
            {att.map((a) => (
              <Card key={a.id}>
                <div className="row-between"><b className="num">{ym(a.month)}</b><Pill tone={ATT_TONE[a.status][0]}>{ATT_TONE[a.status][1]}</Pill></div>
                <div style={{ margin: '10px 0' }}><KV items={[['출근일 / 근무일수', `${a.work_days}일 / ${a.total_days}일`], ['월 급여', payOrTbd(a.monthly_pay)], ['이번 달 금액 (일할)', <b className="num">{prorate(a.monthly_pay, a.work_days, a.total_days).toLocaleString('ko-KR')}만원</b>]]} /></div>
                {a.note && <div className="box small">{a.status === 'disputed' ? '내 이의: ' : '메모: '}{a.note}</div>}
                {a.status === 'submitted' && (
                  <div className="row" style={{ marginTop: 10 }}>
                    <Button variant="ghost" disabled={busy} onClick={() => { setDispute(a); setNote('') }}>이의 제기</Button>
                    <Button className="grow" disabled={busy} onClick={() => okAtt(a)}>확인</Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </Section>

      {app.stage === 'confirmed' && (
        <Section title="현장 평가 쓰기">
          {myReview ? (
            <Card><div className="row-between small"><b>내가 남긴 평가 · <span className="num">{myReview.rating}</span>점</b><span className="muted">{ymd(myReview.created_at)}</span></div><p className="sub small">{myReview.text}</p></Card>
          ) : site && site.start_date > today() ? (
            <Empty title="근무를 시작하면 평가를 남길 수 있습니다" />
          ) : (
            <Card><div className="form">
              <p className="small sub">이름 없이 공개됩니다. 다음 사람이 현장을 고를 때 도움이 됩니다.</p>
              <div className="w-stars" role="radiogroup" aria-label="점수">
                {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} className={'chip' + (rating === n ? ' on' : '')} onClick={() => setRating(n)}>{n}점</button>)}
              </div>
              <Field label="어땠나요?"><TextArea id="review-text" placeholder="숙소, 식사, 업무 강도, 급여 지급이 공고와 같았는지 적어 주세요." value={reviewText} onChange={(e) => setReviewText(e.target.value)} /></Field>
              <Button variant="dark" disabled={busy} onClick={sendReview}>평가 남기기</Button>
            </div></Card>
          )}
        </Section>
      )}

      {evals.length > 0 && (
        <Section title="기업이 남긴 평가">
          <Card><div className="w-list">
            {evals.map((e) => (
              <div key={e.id} className="w-item" style={{ display: 'block' }}>
                <div className="row wrap"><b className="num">{e.score}점</b>{e.rehire && <Pill tone="ok">다시 함께하고 싶음</Pill>}<span className="small muted">{ymd(e.created_at)}</span></div>
                {e.comment && <p className="small sub">{e.comment}</p>}
              </div>
            ))}
          </div></Card>
        </Section>
      )}

      <Modal open={!!sign} title="계약서 서명" onClose={() => setSign(null)}
        footer={<Button size="lg" block disabled={busy || signName.trim() !== user.name} onClick={doSign}>서명하기</Button>}>
        {sign && (
          <div className="stack">
            <KV items={[['계약 형태', sign.kind === '근로계약' ? '근로계약 (직접 고용)' : '기술용역'], ['급여', payOrTbd(sign.pay)], ['기간', `${ymd(sign.start_date)} – ${ymd(sign.end_date)}`]]} />
            {sign.terms && <div className="box w-terms">{sign.terms}</div>}
            <Field label={`내용을 확인했으면 이름 "${user.name}" 을(를) 그대로 입력하세요`} hint="이름이 정확히 같아야 서명 버튼이 켜집니다.">
              <Input id="sign-name" autoComplete="off" value={signName} onChange={(e) => setSignName(e.target.value)} placeholder={user.name} />
            </Field>
          </div>
        )}
      </Modal>
      <Modal open={!!dispute} title="출역 내역 이의 제기" onClose={() => setDispute(null)}
        footer={<><Button variant="ghost" onClick={() => setDispute(null)}>닫기</Button><Button variant="danger" disabled={busy} onClick={doDispute}>이의 보내기</Button></>}>
        {dispute && <Field label={`${ym(dispute.month)} · 출근 ${dispute.work_days}일로 올라왔습니다. 무엇이 다른가요?`}><TextArea id="dispute-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 12일, 13일도 출근했습니다. 실제 출근은 21일입니다." /></Field>}
      </Modal>
    </Page>
  )
}
