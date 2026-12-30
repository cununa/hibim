// 로그인 · 가입 (전 역할 공용)
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { api } from '@/api'
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/api/seed'
import { homeOf, useAuth } from '@/lib/auth'
import { Button, Card, ErrorBox, Field, Input, Loading } from '@/ui'
import { errMsg, safeNext } from '../parts/data'

export function Login() {
  const { user, loading } = useAuth()
  const [sp] = useSearchParams()
  const next = safeNext(sp.get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading) return <div className="page"><Loading /></div>
  if (user) return <Navigate to={next ?? homeOf(user.role)} replace />

  async function signIn(e2: string, p2: string) {
    setBusy(true); setError(null)
    try { await api.auth.signIn(e2, p2) } catch (e) { setError(errMsg(e, '로그인하지 못했습니다. 이메일과 비밀번호를 확인해 주세요.')); setBusy(false) }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); if (!email.trim() || !password) { setError('이메일과 비밀번호를 입력해 주세요.'); return } signIn(email, password) }

  return (
    <div className="page"><div className="w-auth stack-lg">
      <div><h1>로그인</h1>{next && <p className="page-sub">로그인하면 하던 일로 바로 돌아갑니다.</p>}</div>
      <Card><form className="form" onSubmit={submit}>
        <Field label="이메일"><Input id="login-email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></Field>
        <Field label="비밀번호"><Input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <ErrorBox message={error} />}
        <Button type="submit" size="lg" block disabled={busy}>{busy ? '로그인하는 중' : '로그인'}</Button>
        <p className="small sub" style={{ textAlign: 'center' }}>처음이신가요? <Link className="link" to={'/signup' + (next ? '?next=' + encodeURIComponent(next) : '')}>30초 가입</Link></p>
      </form></Card>
      {api.mode === 'demo' && (
        <Card><div className="stack-sm">
          <b className="small">데모 계정으로 바로 둘러보기</b>
          {DEMO_ACCOUNTS.map((a) => (
            <Button key={a.email} variant="ghost" block disabled={busy} onClick={() => signIn(a.email, DEMO_PASSWORD)}>{a.label}</Button>
          ))}
        </div></Card>
      )}
    </div></div>
  )
}

export function Signup() {
  const { user, loading } = useAuth()
  const [sp] = useSearchParams()
  const next = safeNext(sp.get('next'))
  const [role, setRole] = useState<'worker' | 'company'>(sp.get('role') === 'company' ? 'company' : 'worker')
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  if (loading) return <div className="page"><Loading /></div>
  if (user) return <Navigate to={next ?? (user.role === 'worker' ? '/me/profile' : homeOf(user.role))} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    const phone = f.phone.replace(/[^0-9]/g, '')
    if (!f.name.trim()) return setError('이름을 입력해 주세요.')
    if (phone.length < 10 || phone.length > 11) return setError('휴대폰 번호를 숫자 10~11자리로 입력해 주세요. 예: 010-1234-5678')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setError('이메일 형식이 맞지 않습니다. 예: name@example.com')
    if (f.password.length < 6) return setError('비밀번호는 6자 이상으로 정해 주세요.')
    setBusy(true); setError(null)
    try {
      await api.auth.signUp({ email: f.email.trim(), password: f.password, name: f.name.trim(), phone: phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'), role })
    } catch (err) { setError(errMsg(err, '가입하지 못했습니다. 잠시 뒤 다시 시도해 주세요.')); setBusy(false) }
  }

  return (
    <div className="page"><div className="w-auth stack-lg">
      <div><h1>가입</h1><p className="page-sub">주민등록번호는 받지 않습니다.</p></div>
      <Card><form className="form" onSubmit={submit}>
        <div className="grid4" role="radiogroup" aria-label="가입 유형" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Button variant={role === 'worker' ? 'dark' : 'ghost'} aria-pressed={role === 'worker'} onClick={() => setRole('worker')}>일할 사람 (인력)</Button>
          <Button variant={role === 'company' ? 'dark' : 'ghost'} aria-pressed={role === 'company'} onClick={() => setRole('company')}>사람 구하는 기업</Button>
        </div>
        <Field label={role === 'company' ? '담당자 이름' : '이름'}><Input id="signup-name" autoComplete="name" value={f.name} onChange={set('name')} /></Field>
        <Field label="휴대폰" hint={role === 'worker' ? '기업에는 픽된 뒤에만 공개됩니다.' : undefined}><Input id="signup-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="010-1234-5678" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="이메일"><Input id="signup-email" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={f.email} onChange={set('email')} /></Field>
        <Field label="비밀번호" hint="6자 이상"><Input id="signup-password" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
        {error && <ErrorBox message={error} />}
        <Button type="submit" size="lg" block disabled={busy}>{busy ? '가입하는 중' : role === 'worker' ? '가입하고 프로필 쓰기' : '가입하고 기업 등록하기'}</Button>
        <p className="small sub" style={{ textAlign: 'center' }}>이미 가입했나요? <Link className="link" to={'/login' + (next ? '?next=' + encodeURIComponent(next) : '')}>로그인</Link></p>
      </form></Card>
    </div></div>
  )
}
