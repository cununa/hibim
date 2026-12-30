import type { Role, SessionUser, TableName, Tables, Contact } from '@/types'

export interface ListOptions<T> {
  /** 최상위 컬럼의 일치 조건 */
  eq?: Partial<T>
  /** 한 컬럼의 값 목록 조건 */
  in?: { col: keyof T & string; values: (string | number)[] }
  order?: { col: keyof T & string; asc?: boolean }
  limit?: number
}

export interface SignUpInput {
  email: string
  password: string
  name: string
  phone: string
  role: Exclude<Role, 'admin'>
}

/** 화면 코드는 이 인터페이스만 쓴다. 구현은 demo(브라우저 저장소)와 supabase 두 가지. */
export interface Api {
  mode: 'demo' | 'supabase'
  auth: {
    current(): Promise<SessionUser | null>
    signIn(email: string, password: string): Promise<SessionUser>
    signUp(input: SignUpInput): Promise<SessionUser>
    signOut(): Promise<void>
    onChange(cb: (u: SessionUser | null) => void): () => void
  }
  db: {
    list<K extends TableName>(table: K, opts?: ListOptions<Tables[K]>): Promise<Tables[K][]>
    get<K extends TableName>(table: K, id: string): Promise<Tables[K] | null>
    /** id, created_at, updated_at 은 비우면 채워진다 */
    insert<K extends TableName>(table: K, row: Partial<Tables[K]>): Promise<Tables[K]>
    update<K extends TableName>(table: K, id: string, patch: Partial<Tables[K]>): Promise<Tables[K]>
    remove<K extends TableName>(table: K, id: string): Promise<void>
  }
  /** 연락처. 권한이 없으면 null (기업은 픽·확정 단계의 지원자만) */
  contact: {
    get(userId: string): Promise<Contact | null>
    setMine(patch: Partial<Pick<Contact, 'phone' | 'email'>>): Promise<void>
  }
  files: {
    /** 파일을 올리고 표시용 이름과 열람 URL을 돌려준다 */
    upload(file: File, folder: string): Promise<{ name: string; url: string }>
  }
}
