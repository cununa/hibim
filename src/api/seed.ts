// 데모 시드 (최소본). 백엔드 담당이 풍부한 데이터로 교체한다. 형태와 계정은 유지할 것.
// 데모 계정 (비밀번호 공통 hibim1234): worker@hibim.kr · biz@hibim.kr · admin@hibim.kr
import type { Tables, TableName } from '@/types'

export const SEED_VERSION = 1
export const DEMO_PASSWORD = 'hibim1234'
export const DEMO_ACCOUNTS = [
  { role: 'worker', email: 'worker@hibim.kr', label: '인력 (중급 · MEP)' },
  { role: 'company', email: 'biz@hibim.kr', label: '기업 담당자' },
  { role: 'admin', email: 'admin@hibim.kr', label: '하이빔 운영자' },
] as const

type SeedTables = { [K in TableName]?: Tables[K][] }
const t0 = '2026-12-01T00:00:00.000Z'

export function seed(): { tables: SeedTables; auth: Record<string, { password: string; id: string }> } {
  const tables: SeedTables = {
    users: [
      { id: 'u-worker', role: 'worker', name: '김하이', status: 'active', created_at: t0 },
      { id: 'u-biz', role: 'company', name: '박현장', status: 'active', created_at: t0 },
      { id: 'u-admin', role: 'admin', name: '운영자', status: 'active', created_at: t0 },
    ],
    contacts: [
      { id: 'u-worker', phone: '010-0000-1111', email: 'worker@hibim.kr' },
      { id: 'u-biz', phone: '010-0000-2222', email: 'biz@hibim.kr' },
      { id: 'u-admin', phone: '010-0000-3333', email: 'admin@hibim.kr' },
    ],
    worker_profiles: [{
      id: 'u-worker', headline: 'MEP 배관 · 간섭검토 7년', birth_year: 1992, region: '경기 화성',
      trades: ['MEP 배관', '간섭검토'], sectors: ['반도체'],
      tools: [{ name: 'Revit', level: '상' }, { name: 'AutoCAD', level: '상' }],
      careers: [
        { id: 'c1', company: '예시엔지니어링', project: '반도체 FAB 배관 BIM', client: '삼성', sector: '반도체', role: 'MEP 모델러', from: '2019-09', to: '2023-12', counts_construction: true, counts_bim: true },
        { id: 'c2', company: '예시디자인', project: '청주 FAB 유지관리 모델', client: 'SK', sector: '반도체', role: '간섭검토', from: '2024-01', to: null, counts_construction: true, counts_bim: true },
      ],
      education: '건축설비공학 학사', certs: [], available_from: '2027-02-01', current_site_ends: '2027-01-31',
      overseas_ok: true, want_housing: true, desired_pay: 500, intro: '', resume_file: null, portfolio_url: null,
      badges: [{ kind: 'identity', label: '본인 확인', status: 'verified' }, { kind: 'client', label: '삼성 현장 경험', status: 'verified' }],
      verify_status: 'verified', admin_grade: null, open_to_offers: true, team_id: null, updated_at: t0,
    }],
    companies: [{
      id: 'co-1', owner_id: 'u-biz', name: '예시건설 BIM센터', biz_no: '123-45-67890', kind: '협력사', manager_name: '박현장',
      intro: '반도체·하이테크 현장 BIM 수행사', verified: 'approved', reject_reason: null, talent_pass_until: '2027-12-31', created_at: t0,
    }],
    sites: [{
      id: 's-1', company_id: 'co-1', title: '반도체 FAB · MEP BIM 모델러', sector: '반도체', trades: ['MEP 배관', 'MEP 기계'], tools: ['Revit', 'Navisworks'],
      client_tag: 'SK', preferred_clients: ['삼성', 'SK'], country: '대한민국', region: '충북 청주', overseas: false,
      start_date: '2027-02-01', end_date: '2028-01-31', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [
        { grade: '초급', headcount: 2, pay: 350, pay_no_housing: 400, min_total_years: 1, min_bim_years: 0.5 },
        { grade: '중급', headcount: 3, pay: 450, pay_no_housing: 500, min_total_years: 4, min_bim_years: 2 },
      ],
      benefits: { housing: 'single_room', housing_note: '현장 15분 · 3룸 아파트', meals: 'allowance', meal_note: '식대 월 20만', car: false, flight: false, pc: true, license: true, insurance4: true, visa: false, pre_training: true, incentive: true },
      pay_day: '익월 15일', description: '반도체 팹 BIM 모델의 수정·보완, 간섭 검토 보조.', required_docs: [], required_course_ids: ['course-navis'],
      deadline: '2027-01-20', status: 'open', reject_reason: null, ad_tier: 'top', ad_until: '2027-01-20', views: 128, created_at: t0,
    }],
    courses: [{
      id: 'course-navis', title: 'Navisworks 간섭검토 실무', provider: '더널리', format: '오프라인', duration: '1일', price: 150000,
      skills: ['Navisworks'], next_date: '2027-01-16', seats: 20, summary: '통합 모델 구성부터 간섭 리포트 작성까지.', external_url: 'https://thenulli.com', status: 'open', created_at: t0,
    }],
  }
  const auth = {
    'worker@hibim.kr': { password: DEMO_PASSWORD, id: 'u-worker' },
    'biz@hibim.kr': { password: DEMO_PASSWORD, id: 'u-biz' },
    'admin@hibim.kr': { password: DEMO_PASSWORD, id: 'u-admin' },
  }
  return { tables, auth }
}
