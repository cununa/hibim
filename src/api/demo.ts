// 데모 백엔드: 브라우저 localStorage 에 테이블을 저장한다. 서버 없이 전체 흐름을 돌려보기 위한 구현.
import type { Api, ListOptions, SignUpInput } from './types'
import type { SessionUser, TableName, Tables, User, Contact } from '@/types'
import { TABLE_NAMES } from '@/types'
import { seed, SEED_VERSION } from './seed'

const KEY = 'hibim.demo.v' + SEED_VERSION
type Store = { [K in TableName]: Tables[K][] } & { _auth: Record<string, { password: string; id: string }>; _session: string | null }

function emptyStore(): Store {
  const s = { _auth: {}, _session: null } as Store
  for (const t of TABLE_NAMES) (s[t] as unknown[]) = []
  return s
}
let mem: Store | null = null
function load(): Store {
  if (mem) return mem
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return (mem = JSON.parse(raw))
  } catch { /* 저장소를 못 쓰면 메모리로만 */ }
  const s = emptyStore()
  const sd = seed()
  for (const t of TABLE_NAMES) (s[t] as unknown[]) = (sd.tables[t] ?? []) as unknown[]
  s._auth = sd.auth
  mem = s
  save()
  return s
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* ignore */ }
}
export function resetDemo() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  mem = null
}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const now = () => new Date().toISOString()
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

const listeners = new Set<(u: SessionUser | null) => void>()
function sessionUser(): SessionUser | null {
  const s = load()
  if (!s._session) return null
  const u = s.users.find((x) => x.id === s._session)
  if (!u) return null
  const c = s.contacts.find((x) => x.id === u.id)
  return { ...u, email: c?.email ?? '', phone: c?.phone ?? '' }
}
function emit() { const u = sessionUser(); listeners.forEach((cb) => cb(u)) }

export const demoApi: Api = {
  mode: 'demo',
  auth: {
    async current() { return sessionUser() },
    async signIn(email, password) {
      const s = load()
      const a = s._auth[email.trim().toLowerCase()]
      if (!a || a.password !== password) throw new Error('이메일 또는 비밀번호가 맞지 않습니다.')
      const u = s.users.find((x) => x.id === a.id)
      if (u?.status === 'blocked') throw new Error('이용이 정지된 계정입니다. 고객센터로 문의해 주세요.')
      s._session = a.id; save(); emit()
      return sessionUser()!
    },
    async signUp(input: SignUpInput) {
      const s = load()
      const email = input.email.trim().toLowerCase()
      if (s._auth[email]) throw new Error('이미 가입된 이메일입니다.')
      if (input.password.length < 6) throw new Error('비밀번호는 6자 이상이어야 합니다.')
      const id = uid()
      const user: User = { id, role: input.role, name: input.name, status: 'active', created_at: now() }
      const contact: Contact = { id, phone: input.phone, email }
      s.users.push(user); s.contacts.push(contact)
      s._auth[email] = { password: input.password, id }
      s._session = id; save(); emit()
      return sessionUser()!
    },
    async signOut() { const s = load(); s._session = null; save(); emit() },
    onChange(cb) { listeners.add(cb); return () => { listeners.delete(cb) } },
  },
  db: {
    async list<K extends TableName>(table: K, opts: ListOptions<Tables[K]> = {}) {
      let rows = load()[table] as Tables[K][]
      if (opts.eq) {
        const e = Object.entries(opts.eq)
        rows = rows.filter((r) => e.every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v))
      }
      if (opts.in) {
        const { col, values } = opts.in
        rows = rows.filter((r) => values.includes((r as unknown as Record<string, never>)[col]))
      }
      if (opts.order) {
        const { col, asc = true } = opts.order
        rows = [...rows].sort((a, b) => {
          const x = (a as unknown as Record<string, never>)[col], y = (b as unknown as Record<string, never>)[col]
          return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1)
        })
      }
      if (opts.limit) rows = rows.slice(0, opts.limit)
      return clone(rows)
    },
    async get<K extends TableName>(table: K, id: string) {
      const r = (load()[table] as Tables[K][]).find((x) => x.id === id)
      return r ? clone(r) : null
    },
    async insert<K extends TableName>(table: K, row: Partial<Tables[K]>) {
      const r = { id: uid(), created_at: now(), ...clone(row) } as Record<string, unknown>
      if (table === 'worker_profiles' || table === 'applications') r.updated_at ??= now()
      ;(load()[table] as unknown[]).push(r); save()
      return clone(r) as unknown as Tables[K]
    },
    async update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>) {
      const rows = load()[table] as Tables[K][]
      const i = rows.findIndex((x) => x.id === id)
      if (i < 0) throw new Error('대상을 찾을 수 없습니다.')
      const next = { ...rows[i], ...clone(patch) } as Record<string, unknown>
      if ('updated_at' in next) next.updated_at = now()
      rows[i] = next as unknown as Tables[K]; save()
      return clone(rows[i])
    },
    async remove<K extends TableName>(table: K, id: string) {
      const s = load()
      ;(s[table] as { id: string }[]) = (s[table] as { id: string }[]).filter((x) => x.id !== id) as never
      save()
    },
  },
  contact: {
    async get(userId) {
      const s = load()
      const me = sessionUser()
      if (!me) return null
      const c = s.contacts.find((x) => x.id === userId) ?? null
      if (!c) return null
      if (me.id === userId || me.role === 'admin') return clone(c)
      if (me.role === 'company') {
        const mine = s.companies.filter((x) => x.owner_id === me.id).map((x) => x.id)
        const ok = s.applications.some((a) => a.worker_id === userId && mine.includes(a.company_id) && (a.stage === 'picked' || a.stage === 'confirmed'))
        return ok ? clone(c) : null
      }
      if (me.role === 'worker') { // 인력은 자기가 지원한 기업 담당자의 연락처를 확정 이후에 본다
        const owners = s.companies.filter((x) => x.owner_id === userId).map((x) => x.id)
        const ok = s.applications.some((a) => a.worker_id === me.id && owners.includes(a.company_id) && a.stage === 'confirmed')
        return ok ? clone(c) : null
      }
      return null
    },
    async setMine(patch) {
      const s = load(); const me = sessionUser(); if (!me) throw new Error('로그인이 필요합니다.')
      const c = s.contacts.find((x) => x.id === me.id)
      if (c) Object.assign(c, patch); save(); emit()
    },
  },
  files: {
    async upload(file) {
      // 데모에서는 파일을 저장하지 않고 이름만 기록한다.
      return { name: file.name, url: '#' }
    },
  },
}
