import type { Api } from './types'
import { demoApi } from './demo'
import { makeSupabaseApi } from './supabase'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** 환경변수에 Supabase 주소가 있으면 실서버, 없으면 데모 모드 */
export const api: Api = url && key ? makeSupabaseApi(url, key) : demoApi
export type { Api, ListOptions, SignUpInput } from './types'
