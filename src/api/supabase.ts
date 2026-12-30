// Supabase 백엔드 어댑터. 스키마·RLS 는 supabase/migrations/0001_init.sql, 올리는 순서는 docs/BACKEND.md.
import { createClient, type SupabaseClient, type User as AuthUser } from '@supabase/supabase-js'
import type { Api, ListOptions, SignUpInput } from './types'
import type { Contact, SessionUser, TableName, Tables, User } from '@/types'

const BUCKET = 'files'
const SIGNED_URL_SECONDS = 60 * 60 * 24 * 7

/** created_at 이 없는 테이블 (기본 정렬에서 뺀다) */
const NO_CREATED_AT: TableName[] = ['contacts', 'worker_profiles', 'documents']
/** 읽을 때 쓰는 이름. 후기는 worker_id 를 가린 공개 뷰로 읽는다 */
const readName = (table: TableName) => (table === 'site_reviews' ? 'site_reviews_public' : table)

interface ErrLike { message?: string; code?: string; status?: number }

/** Supabase·Postgres 오류를 화면에 그대로 보여줄 한국어 문장으로 */
function toError(e: ErrLike | null | undefined, table?: TableName): Error {
  const msg = e?.message ?? ''
  const code = e?.code ?? ''
  // 트리거가 낸 한국어 문장은 그대로 쓴다
  if (/[가-힣]/.test(msg)) return new Error(msg)
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return new Error('서버에 연결하지 못했습니다. 네트워크를 확인하고 다시 시도해 주세요.')
  if (code === '23505') return new Error(table === 'applications' ? '이미 지원한 현장입니다.' : table === 'site_reviews' ? '이 현장에는 이미 후기를 남겼습니다.' : '이미 등록된 내용입니다.')
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) return new Error('권한이 없습니다. 로그인 상태와 계정 종류를 확인해 주세요.')
  if (code === '23503') return new Error('연결된 대상이 없어 처리할 수 없습니다. 화면을 새로 고친 뒤 다시 시도해 주세요.')
  if (code === '23514' || code === '23502' || code === '22P02' || code === '22007') return new Error('입력한 값의 형식이 맞지 않습니다. 빈칸과 날짜·숫자를 확인해 주세요.')
  if (/jwt expired|invalid jwt|refresh token/i.test(msg)) return new Error('로그인이 만료됐습니다. 다시 로그인해 주세요.')
  return new Error('요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' + (msg ? ` (${msg})` : ''))
}

function toAuthError(e: ErrLike): Error {
  const msg = e.message ?? ''
  if (/invalid login credentials/i.test(msg)) return new Error('이메일 또는 비밀번호가 맞지 않습니다.')
  if (/email not confirmed/i.test(msg)) return new Error('이메일 확인이 끝나지 않았습니다. 가입 때 받은 메일의 링크를 누른 뒤 로그인해 주세요.')
  if (/already registered|already been registered/i.test(msg)) return new Error('이미 가입된 이메일입니다.')
  if (/password should be at least|weak password/i.test(msg)) return new Error('비밀번호는 6자 이상이어야 합니다.')
  if (/valid email|invalid format|email address .* is invalid/i.test(msg)) return new Error('이메일 주소 형식이 맞지 않습니다.')
  if (/rate limit|too many|security purposes/i.test(msg)) return new Error('요청이 너무 잦습니다. 1분쯤 뒤에 다시 시도해 주세요.')
  if (/signups not allowed|signup is disabled/i.test(msg)) return new Error('지금은 회원가입을 받지 않습니다. 운영자에게 문의해 주세요.')
  return toError(e)
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)))

/** undefined 값을 뺀 사본 (PostgREST 는 undefined 키를 null 로 보내지 않게) */
function clean<T extends object>(row: T): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(row)) if (v !== undefined) out[k] = v
  return out
}

export function makeSupabaseApi(url: string, key: string): Api {
  const sb: SupabaseClient = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  const listeners = new Set<(u: SessionUser | null) => void>()
  let hooked = false

  /** 로그인 사용자 + users/contacts 행 → SessionUser */
  async function build(au: AuthUser | null | undefined): Promise<SessionUser | null> {
    if (!au) return null
    const [u, c] = await Promise.all([
      sb.from('users').select('*').eq('id', au.id).maybeSingle(),
      sb.from('contacts').select('*').eq('id', au.id).maybeSingle(),
    ])
    if (u.error) throw toError(u.error)
    const row = u.data as User | null
    if (!row) return null // 가입 트리거가 아직 안 돌았거나 계정이 지워진 경우
    const contact = c.data as Contact | null
    return { ...row, email: contact?.email || au.email || '', phone: contact?.phone ?? '' }
  }
  async function authUser(): Promise<AuthUser | null> {
    const { data } = await sb.auth.getSession()
    return data.session?.user ?? null
  }
  async function requireUid(): Promise<string> {
    const au = await authUser()
    if (!au) throw new Error('로그인이 필요합니다.')
    return au.id
  }
  async function emit() {
    let u: SessionUser | null = null
    try { u = await build(await authUser()) } catch { /* 세션을 못 읽으면 로그아웃 상태로 본다 */ }
    listeners.forEach((cb) => cb(u))
  }
  function hook() {
    if (hooked) return
    hooked = true
    sb.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return
      // 콜백 안에서 바로 supabase 를 부르면 잠길 수 있어 다음 틱으로 미룬다
      setTimeout(() => { void emit() }, 0)
    })
  }

  return {
    mode: 'supabase',
    auth: {
      async current() { return build(await authUser()) },
      async signIn(email, password) {
        const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
        if (error) throw toAuthError(error)
        const u = await build(data.user)
        if (!u) { await sb.auth.signOut(); throw new Error('계정 정보를 찾을 수 없습니다. 고객센터로 문의해 주세요.') }
        if (u.status === 'blocked') { await sb.auth.signOut(); throw new Error('이용이 정지된 계정입니다. 고객센터로 문의해 주세요.') }
        return u
      },
      async signUp(input: SignUpInput) {
        if (input.password.length < 6) throw new Error('비밀번호는 6자 이상이어야 합니다.')
        const { data, error } = await sb.auth.signUp({
          email: input.email.trim().toLowerCase(), password: input.password,
          options: { data: { name: input.name.trim(), phone: input.phone.trim(), role: input.role }, emailRedirectTo: window.location.origin },
        })
        if (error) throw toAuthError(error)
        // 이메일 확인이 켜져 있으면: 이미 가입된 주소는 identities 가 빈 가짜 사용자로 온다
        if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error('이미 가입된 이메일입니다.')
        if (!data.session) throw new Error('가입 확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인해 주세요.')
        const u = await build(data.user)
        if (!u) throw new Error('가입은 됐지만 계정 정보를 만들지 못했습니다. 다시 로그인해 주세요.')
        return u
      },
      async signOut() {
        const { error } = await sb.auth.signOut()
        if (error) throw toAuthError(error)
      },
      onChange(cb) {
        hook()
        listeners.add(cb)
        return () => { listeners.delete(cb) }
      },
    },
    db: {
      async list<K extends TableName>(table: K, opts: ListOptions<Tables[K]> = {}) {
        if (opts.in && opts.in.values.length === 0) return []
        let q = sb.from(readName(table)).select('*')
        for (const [k, v] of Object.entries(opts.eq ?? {})) {
          if (v === undefined) continue
          if (v === null) q = q.is(k, null)
          else if (typeof v === 'object') q = q.contains(k, v as Record<string, unknown>)
          else q = q.eq(k, v as string | number | boolean)
        }
        if (opts.in) q = q.in(opts.in.col, opts.in.values)
        if (opts.order) q = q.order(opts.order.col, { ascending: opts.order.asc ?? true })
        else if (!NO_CREATED_AT.includes(table)) q = q.order('created_at', { ascending: true }) // 데모와 같은 등록 순
        if (opts.limit) q = q.limit(opts.limit)
        const { data, error } = await q
        if (error) throw toError(error, table)
        return (data ?? []) as unknown as Tables[K][]
      },
      async get<K extends TableName>(table: K, id: string) {
        const { data, error } = await sb.from(readName(table)).select('*').eq('id', id).maybeSingle()
        if (error) {
          if (error.code === '22P02') return null // uuid 형식이 아닌 id
          throw toError(error, table)
        }
        return (data ?? null) as Tables[K] | null
      },
      async insert<K extends TableName>(table: K, row: Partial<Tables[K]>) {
        const body = clean(row)
        if (table === 'notifications') {
          // 남에게 보낸 알림은 내가 다시 읽을 수 없다(RLS). 돌려받지 않고 보낸 값으로 응답을 만든다.
          const sent = { id: uuid(), created_at: new Date().toISOString(), read: false, ...body }
          const { error } = await sb.from(table).insert(sent)
          if (error) throw toError(error, table)
          return sent as unknown as Tables[K]
        }
        const { data, error } = await sb.from(table).insert(body).select().single()
        if (error) throw toError(error, table)
        return data as Tables[K]
      },
      async update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>) {
        const body = clean(patch)
        delete body.id
        // 조회수는 누구나 올릴 수 있게 RPC 로 (sites.views 는 직접 못 고친다)
        if (table === 'sites' && Object.keys(body).length === 1 && 'views' in body) {
          const { error } = await sb.rpc('bump_site_views', { sid: id })
          if (error) throw toError(error, table)
          const { data } = await sb.from(table).select('*').eq('id', id).maybeSingle()
          return ({ ...(data ?? {}), id } as unknown) as Tables[K]
        }
        const { data, error } = await sb.from(table).update(body).eq('id', id).select().maybeSingle()
        if (error) throw toError(error, table)
        if (!data) throw new Error('대상을 찾을 수 없거나 바꿀 권한이 없습니다.')
        return data as Tables[K]
      },
      async remove<K extends TableName>(table: K, id: string) {
        const { error } = await sb.from(table).delete().eq('id', id)
        if (error) throw toError(error, table)
      },
    },
    contact: {
      async get(userId) {
        if (!(await authUser())) return null
        const { data, error } = await sb.rpc('get_contact', { target: userId })
        if (error) {
          if (error.code === '22P02' || error.code === '42501') return null
          throw toError(error)
        }
        const rows = (Array.isArray(data) ? data : data ? [data] : []) as Contact[]
        return rows[0] ?? null
      },
      async setMine(patch) {
        const uid = await requireUid()
        const body = clean(patch)
        if (!Object.keys(body).length) return
        // 로그인 이메일은 바뀌지 않는다. 연락용 이메일·전화만 바꾼다.
        const { error } = await sb.from('contacts').upsert({ id: uid, ...body })
        if (error) throw toError(error)
        void emit()
      },
    },
    files: {
      async upload(file, folder) {
        const uid = await requireUid()
        // 저장소 키에는 한글·공백을 쓸 수 없다. 화면에는 원래 이름을 돌려준다.
        const dot = file.name.lastIndexOf('.')
        const ext = dot > 0 ? file.name.slice(dot).replace(/[^A-Za-z0-9.]/g, '') : ''
        const stem = (dot > 0 ? file.name.slice(0, dot) : file.name).replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'file'
        const dir = folder.replace(/[^A-Za-z0-9_/-]+/g, '_').replace(/^\/+|\/+$/g, '') || 'misc'
        const path = `${uid}/${dir}/${Date.now()}-${stem}${ext}`
        const up = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false })
        if (up.error) {
          if (/exceeded the maximum allowed size|payload too large/i.test(up.error.message)) throw new Error('파일이 너무 큽니다. 용량을 줄여 다시 올려 주세요.')
          throw toError(up.error)
        }
        const signed = await sb.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS)
        if (signed.error) throw toError(signed.error)
        return { name: file.name, url: signed.data.signedUrl }
      },
    },
  }
}
