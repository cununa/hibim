// 공용 UI 부품. 모든 화면은 여기 부품과 styles/app.css 의 클래스를 쓴다.
import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import type { AppStage, Benefits, Grade } from '@/types'
import { STAGE_LABEL } from '@/types'
import { benefitTags } from '@/lib/format'

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

// ── 버튼 ──
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'dark' | 'danger' | 'text'; size?: 'sm' | 'md' | 'lg'; block?: boolean }
export function Button({ variant = 'primary', size = 'md', block, className, type = 'button', ...p }: BtnProps) {
  return <button type={type} className={cx('btn', 'btn-' + variant, 'btn-' + size, block && 'btn-block', className)} {...p} />
}

// ── 칩(필터)·표지 ──
export function Chip({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick?: () => void }) {
  return <button type="button" className={cx('chip', on && 'on')} aria-pressed={!!on} onClick={onClick}>{children}</button>
}
export type Tone = 'beam' | 'blue' | 'ok' | 'warn' | 'bad' | 'mute'
export function Pill({ tone = 'mute', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={'pill pill-' + tone}>{children}</span>
}
export function GradePill({ grade }: { grade: Grade | null }) {
  return <Pill tone={grade ? 'blue' : 'mute'}>{grade ?? '등급 미정'}</Pill>
}
const STAGE_TONE: Record<AppStage, Tone> = { applied: 'blue', reviewing: 'mute', picked: 'beam', confirmed: 'ok', rejected: 'bad', withdrawn: 'mute' }
export function StagePill({ stage }: { stage: AppStage }) {
  return <Pill tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Pill>
}
/** 숙소·식사·차량 등 지원 조건 표지 묶음 */
export function BenefitTags({ benefits, max }: { benefits: Benefits; max?: number }) {
  const tags = benefitTags(benefits)
  const shown = max ? tags.slice(0, max) : tags
  if (!tags.length) return <div className="tags"><span className="tag tag-mute">지원 조건 없음</span></div>
  return (
    <div className="tags">
      {shown.map((t) => <span key={t} className="tag">{t}</span>)}
      {max && tags.length > max ? <span className="tag tag-mute">+{tags.length - max}</span> : null}
    </div>
  )
}

// ── 레이아웃 ──
export function Page({ title, sub, actions, children, narrow }: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; narrow?: boolean }) {
  return (
    <div className={cx('page', narrow && 'page-narrow')}>
      {(title || actions) && (
        <div className="page-head">
          <div>{title && <h1>{title}</h1>}{sub && <p className="page-sub">{sub}</p>}</div>
          {actions && <div className="page-actions">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  )
}
export function Card({ children, className, pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <div className={cx('card', pad && 'card-pad', className)}>{children}</div>
}
export function Section({ title, right, children }: { title: ReactNode; right?: ReactNode; children: ReactNode }) {
  return <section className="section"><div className="section-head"><h2>{title}</h2>{right}</div>{children}</section>
}
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return <div className="stat"><div className="stat-label">{label}</div><div className="stat-value">{value}</div>{hint && <div className="stat-hint">{hint}</div>}</div>
}
export function Empty({ title, children, art }: { title: string; children?: ReactNode; art?: string }) {
  return <div className="empty">{art && <img className="empty-art" src={art} alt="" />}<b>{title}</b>{children && <div>{children}</div>}</div>
}
export function Loading() { return <div className="spinner" role="status" aria-label="불러오는 중" /> }
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="errorbox" role="alert">{message}{onRetry && <Button variant="text" size="sm" onClick={onRetry}>다시 시도</Button>}</div>
}
/** 키-값 목록 (상세 화면용) */
export function KV({ items }: { items: [string, ReactNode][] }) {
  return <dl className="kv">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
export function Progress({ value }: { value: number }) {
  return <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><i style={{ width: Math.max(0, Math.min(100, value)) + '%' }} /></div>
}

// ── 입력 ──
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return <label className="field"><span className="field-label">{label}</span>{children}{hint && !error && <span className="field-hint">{hint}</span>}{error && <span className="field-error">{error}</span>}</label>
}
export function Input(p: InputHTMLAttributes<HTMLInputElement>) { return <input {...p} className={cx('input', p.className)} /> }
export function TextArea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea rows={4} {...p} className={cx('input', p.className)} /> }
export function Select({ options, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { options: (string | { value: string; label: string })[] }) {
  return (
    <select {...p} className={cx('input', p.className)}>
      {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}
export function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{label}</span></label>
}
/** 여러 개 고르는 칩 묶음 */
export function ChipSelect<T extends string>({ options, value, onChange }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void }) {
  return <div className="chips">{options.map((o) => <Chip key={o} on={value.includes(o)} onClick={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])}>{o}</Chip>)}</div>
}

// ── 탭 ──
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: ReactNode; count?: number }[]; value: T; onChange: (k: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => <button key={t.key} role="tab" type="button" aria-selected={t.key === value} className={cx('tab', t.key === value && 'on')} onClick={() => onChange(t.key)}>{t.label}{t.count != null && <span className="tab-count">{t.count}</span>}</button>)}
    </div>
  )
}

// ── 모달 ──
export function Modal({ open, title, onClose, children, footer, wide }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('modal', wide && 'modal-wide')} role="dialog" aria-modal="true">
        <div className="modal-head"><h3>{title}</h3><button type="button" className="modal-x" aria-label="닫기" onClick={onClose}>×</button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

// ── 토스트 ──
const ToastCtx = createContext<(msg: string, tone?: 'ok' | 'bad') => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string; tone: 'ok' | 'bad' }[]>([])
  const push = useCallback((msg: string, tone: 'ok' | 'bad' = 'ok') => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, msg, tone }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3200)
  }, [])
  return <ToastCtx.Provider value={push}>{children}<div className="toasts" aria-live="polite">{items.map((i) => <div key={i.id} className={'toast toast-' + i.tone}>{i.msg}</div>)}</div></ToastCtx.Provider>
}
/** const toast = useToast(); toast('지원했습니다') */
export const useToast = () => useContext(ToastCtx)

/** 표: 좁은 화면에서는 가로 스크롤 */
export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return <div className="table-wrap"><table className="table"><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}
