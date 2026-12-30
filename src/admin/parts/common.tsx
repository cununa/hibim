// 관리자 화면 공용 도우미: 탭·상세 주소 상태, 처리 버튼, 간단한 차트, 연락처 보기
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import type { Contact } from '@/types'
import { Button, ErrorBox, Loading, Modal, TextArea, Field, useToast } from '@/ui'
import '../admin.css'

export const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]))

export function median(ns: number[]): number | null {
  if (!ns.length) return null
  const s = [...ns].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}

/** YYYY-MM-DD 에 n일을 더한다 */
export function addDays(date: string, n: number): string {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000))
export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0)

/** 주소의 ?tab= 과 ?id= 를 화면 상태로 쓴다 (대시보드·신고에서 바로 들어올 수 있게) */
export function useTabParam<T extends string>(keys: readonly T[], def: T): [T, (t: T) => void] {
  const [sp, setSp] = useSearchParams()
  const raw = sp.get('tab') as T | null
  const tab = raw && keys.includes(raw) ? raw : def
  const set = useCallback((t: T) => { setSp(t === def ? {} : { tab: t }, { replace: true }) }, [setSp, def])
  return [tab, set]
}
export function useIdParam(): [string | null, (id: string | null) => void] {
  const [sp, setSp] = useSearchParams()
  const id = sp.get('id')
  const set = useCallback((v: string | null) => {
    const next = new URLSearchParams(sp)
    if (v) next.set('id', v); else next.delete('id')
    setSp(next, { replace: true })
  }, [sp, setSp])
  return [id, set]
}

/** 처리 버튼용: 실행 중 잠금 + 실패 시 토스트 */
export function useAct() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const act = useCallback(async (fn: () => Promise<unknown>, okMsg?: string) => {
    setBusy(true)
    try { await fn(); if (okMsg) toast(okMsg); return true }
    catch (e) { toast('처리하지 못했습니다. ' + ((e as Error)?.message ?? '잠시 뒤 다시 시도해 주세요.'), 'bad'); return false }
    finally { setBusy(false) }
  }, [toast])
  return { busy, act }
}

export function QueryState({ q, children }: { q: { loading: boolean; error: string | null; data: unknown; reload: () => void }; children: ReactNode }) {
  if (q.error) return <ErrorBox message={'불러오지 못했습니다. ' + q.error} onRetry={q.reload} />
  if (q.data === undefined) return <Loading />
  return <>{children}</>
}

/** 연락처: 누르면 불러온다 */
export function ContactView({ userId, auto }: { userId: string; auto?: boolean }) {
  const [c, setC] = useState<Contact | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const load = async () => {
    setBusy(true)
    try { setC(await api.contact.get(userId)) } catch { setC(null) } finally { setBusy(false) }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (auto) void load() }, [auto, userId])
  if (c === undefined) return auto ? <span className="muted small">불러오는 중</span> : <Button variant="text" size="sm" disabled={busy} onClick={load}>연락처 보기</Button>
  if (c === null) return <span className="muted small">연락처 없음</span>
  return <span className="a-contact num">{c.phone || '-'} · {c.email || '-'}</span>
}

/** 사유를 받아 처리하는 작은 모달 */
export function ReasonModal({ open, title, label, confirmLabel, placeholder, onClose, onSubmit, required = true }: {
  open: boolean; title: string; label: string; confirmLabel: string; placeholder?: string; required?: boolean
  onClose: () => void; onSubmit: (reason: string) => Promise<unknown> | void
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try { await onSubmit(text.trim()); setText('') } finally { setBusy(false) }
  }
  return (
    <Modal open={open} title={title} onClose={onClose} footer={
      <><Button variant="ghost" onClick={onClose}>닫기</Button><Button variant="dark" disabled={busy || (required && !text.trim())} onClick={submit}>{confirmLabel}</Button></>
    }>
      <Field label={label} hint={required ? '상대에게 그대로 전달됩니다.' : undefined}>
        <TextArea id="a-reason" value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} />
      </Field>
    </Modal>
  )
}

/** 세로 막대 차트 (일별 추이) */
export function Bars({ data, unit = '건' }: { data: { label: string; value: number; strong?: boolean }[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="a-bars" role="img" aria-label={data.map((d) => `${d.label} ${d.value}${unit}`).join(', ')}>
      {data.map((d, i) => (
        <div key={i} className={'a-bar' + (d.strong ? ' on' : '')} title={`${d.label} · ${d.value}${unit}`}>
          <span className="a-bar-v num">{d.value || ''}</span>
          <i style={{ height: Math.round((d.value / max) * 100) + '%' }} />
          <span className="a-bar-l num">{d.label.includes('.') ? <><em>{d.label.slice(0, d.label.indexOf('.') + 1)}</em>{d.label.slice(d.label.indexOf('.') + 1)}</> : d.label}</span>
        </div>
      ))}
    </div>
  )
}

/** 가로 막대 목록 (분포·비교) */
export function HBars({ rows, unit = '' }: { rows: { label: ReactNode; value: number; right?: ReactNode; tone?: 'beam' | 'blue' | 'ok' | 'bad' }[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <div className="a-hbars">
      {rows.map((r, i) => (
        <div key={i} className="a-hbar">
          <span className="a-hbar-l">{r.label}</span>
          <span className="a-hbar-t"><i className={'a-fill-' + (r.tone ?? 'beam')} style={{ width: (r.value / max) * 100 + '%' }} /></span>
          <span className="a-hbar-v num">{r.right ?? r.value + unit}</span>
        </div>
      ))}
    </div>
  )
}

/** 0–100 비율 막대 (표 안에서 쓰는 작은 것) */
export function Meter({ value, label, tone = 'beam' }: { value: number; label: ReactNode; tone?: 'beam' | 'blue' }) {
  return (
    <div className="a-meter">
      <span className="a-meter-l num">{label}</span>
      <span className="a-hbar-t"><i className={'a-fill-' + tone} style={{ width: Math.max(0, Math.min(100, value)) + '%' }} /></span>
      <span className="a-hbar-v num">{value}%</span>
    </div>
  )
}

/** 표 위 검색·필터 줄 */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="a-toolbar">{children}</div>
}
