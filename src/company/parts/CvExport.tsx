// CV 내보내기: 픽·확정 인원의 이력을 "인력 CV" 양식으로. 새 창 인쇄 + CSV 복사.
import { useRef, useState } from 'react'
import { api } from '@/api'
import { useQuery } from '@/lib/useQuery'
import { careerYears, monthsBetween } from '@/lib/grade'
import { ym, ymd } from '@/lib/format'
import { Button, Check, Empty, Loading, Modal, useToast } from '@/ui'
import type { Contact } from '@/types'
import { availOf, nameOf } from '../lib'
import type { BoardData } from './boardData'

const PRINT_CSS = `
body{font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#0E1726;margin:24px;font-size:13px;line-height:1.5}
h1{font-size:18px;margin:0 0 4px} .meta{color:#44506A;margin-bottom:16px}
.b-cv{page-break-inside:avoid;border:1px solid #D5DBE6;border-radius:8px;padding:14px;margin-bottom:14px}
.b-cv h4{font-size:15px;margin:0 0 6px}
table{width:100%;border-collapse:collapse;margin-top:8px}
th,td{border:1px solid #D5DBE6;padding:5px 8px;text-align:left;font-size:12px}
th{background:#E9EDF3} tr.counted td{font-weight:700}
.muted{color:#77839B}
@media print{body{margin:10mm}}`

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const csvCell = (v: string | number) => '"' + String(v).replace(/"/g, '""') + '"'

export function CvExport({ open, data, onClose }: { open: boolean; data: BoardData; onClose: () => void }) {
  const toast = useToast()
  const ref = useRef<HTMLDivElement>(null)
  const [hide, setHide] = useState(true)
  const people = data.apps.filter((a) => a.stage === 'picked' || a.stage === 'confirmed')
  const q = useQuery(async () => {
    if (!open) return new Map<string, Contact | null>()
    const rows = await Promise.all(people.map(async (a) => [a.worker_id, await api.contact.get(a.worker_id)] as const))
    return new Map(rows)
  }, [open, people.map((a) => a.id).join(',')])

  const contactText = (id: string) => {
    if (hide) return '연락처 가림'
    const c = q.data?.get(id)
    return c ? `${c.phone} · ${c.email}` : '연락처 없음'
  }

  function print() {
    const w = window.open('', '_blank')
    if (!w) { toast('새 창이 막혔습니다. 브라우저의 팝업 차단을 풀고 다시 눌러 주세요.', 'bad'); return }
    w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(data.site.title)} 인력 CV</title><style>${PRINT_CSS}</style></head><body><h1>인력 CV</h1><div class="meta">${esc(data.site.title)} · ${people.length}명 · ${ymd(new Date().toISOString())} 출력</div>${ref.current?.innerHTML ?? ''}</body></html>`)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 200)
  }

  async function copyCsv() {
    const head = ['이름', '단계', '지원 등급', '총 경력(년)', 'BIM 경력(년)', '공종', '툴', '투입 가능', '전화', '이메일']
    const lines = people.map((a) => {
      const p = data.profiles.get(a.worker_id)
      const y = careerYears(p?.careers ?? [])
      const c = hide ? null : q.data?.get(a.worker_id)
      const avail = p ? availOf(p) : null
      return [nameOf(data.users, a.worker_id), a.stage === 'confirmed' ? '확정' : '픽', a.grade, y.total, y.bim, p?.trades.join('/') ?? '', p?.tools.map((t) => t.name).join('/') ?? '', avail ?? '바로 가능', c?.phone ?? '', c?.email ?? ''].map(csvCell).join(',')
    })
    const text = [head.map(csvCell).join(','), ...lines].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast('CSV 를 복사했습니다. 엑셀에 붙여 넣으세요.')
    } catch {
      toast('복사하지 못했습니다. 브라우저에서 클립보드 권한을 허용해 주세요.', 'bad')
    }
  }

  return (
    <Modal open={open} wide title="CV 내보내기" onClose={onClose}
      footer={<>
        <Button variant="ghost" onClick={copyCsv} disabled={!people.length} id="cv-csv">CSV 복사</Button>
        <Button onClick={print} disabled={!people.length} id="cv-print">새 창에서 인쇄</Button>
      </>}>
      {people.length === 0 ? <Empty title="내보낼 인원이 없습니다">픽하거나 확정한 인원이 있어야 합니다.</Empty> : q.loading && !q.data ? <Loading /> : (
        <div className="stack">
          <div className="row-between wrap">
            <span className="small sub">픽·확정 {people.length}명. 굵은 행은 경력에 산입된 기간입니다.</span>
            <Check label="연락처 가림" checked={hide} onChange={setHide} />
          </div>
          <div ref={ref}>
            {people.map((a) => {
              const p = data.profiles.get(a.worker_id)
              const y = careerYears(p?.careers ?? [])
              return (
                <div key={a.id} className="b-cv">
                  <h4>{nameOf(data.users, a.worker_id)} <span className="muted">· {a.grade} · {a.stage === 'confirmed' ? '확정' : '픽'}</span></h4>
                  <div>총 경력 {y.total}년 · BIM 경력 {y.bim}년 · {p?.trades.join(', ') || '공종 미입력'}</div>
                  <div>툴: {p?.tools.map((t) => `${t.name}(${t.level})`).join(', ') || '-'}</div>
                  <div>학력: {p?.education || '-'}{p && p.certs.length > 0 && ` · 자격: ${p.certs.map((c) => c.name).join(', ')}`}</div>
                  <div>연락처: {contactText(a.worker_id)}</div>
                  <table>
                    <thead><tr><th>기간</th><th>개월</th><th>회사</th><th>프로젝트</th><th>역할</th><th>산입</th></tr></thead>
                    <tbody>
                      {(p?.careers ?? []).map((c) => (
                        <tr key={c.id} className={c.counts_construction || c.counts_bim ? 'counted' : undefined}>
                          <td>{ym(c.from)}–{c.to ? ym(c.to) : '재직 중'}</td>
                          <td>{monthsBetween(c.from, c.to)}</td>
                          <td>{c.company}</td>
                          <td>{c.project}{c.client && ` (${c.client.endsWith('현장') ? c.client : c.client + ' 현장'})`}</td>
                          <td>{c.role}</td>
                          <td>{[c.counts_construction && '건설', c.counts_bim && 'BIM'].filter(Boolean).join('·') || '미산입'}</td>
                        </tr>
                      ))}
                      {(p?.careers ?? []).length === 0 && <tr><td colSpan={6}>입력한 경력이 없습니다.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Modal>
  )
}
