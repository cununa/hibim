// 하이빔 도메인 타입. 컬럼명은 Postgres(Supabase) 테이블과 1:1로 맞춘 snake_case.
// 중첩 값(careers, positions, benefits 등)은 jsonb 컬럼.

export type Role = 'worker' | 'company' | 'admin'
export type Grade = '초급' | '중급' | '고급' | '특급'
export const GRADES: Grade[] = ['초급', '중급', '고급', '특급']

export type Sector = '반도체' | '건축' | '플랜트' | '데이터센터' | '디지털트윈' | '기타'
export const SECTORS: Sector[] = ['반도체', '건축', '플랜트', '데이터센터', '디지털트윈', '기타']

export type Trade = '건축' | '구조' | 'MEP 기계' | 'MEP 전기' | 'MEP 배관' | '간섭검토' | 'Shop Drawing' | 'Scan to BIM' | 'BIM 코디네이터' | 'BIM 매니저'
export const TRADES: Trade[] = ['건축', '구조', 'MEP 기계', 'MEP 전기', 'MEP 배관', '간섭검토', 'Shop Drawing', 'Scan to BIM', 'BIM 코디네이터', 'BIM 매니저']

export const TOOLS = ['Revit', 'Navisworks', 'AutoCAD', 'Tekla', 'Dynamo', 'BIM 360/ACC', 'InfiPoints', 'ReCap', '3ds Max', 'Rhino', 'Unity', 'Smart Plant 3D'] as const
export type ToolLevel = '상' | '중' | '하'

/** 발주처·원청 경험 키워드 (경력 사실 표시용) */
export const CLIENT_TAGS = ['삼성', 'SK', 'LG', '현대', '한화', '해외 현장'] as const

// ───────── 계정 ─────────
export interface User {
  id: string
  role: Role
  name: string
  status: 'active' | 'blocked'
  created_at: string
}
/** 연락처는 별도 테이블. 본인·관리자, 그리고 픽 이후의 기업만 볼 수 있다. */
export interface Contact {
  id: string // = user id
  phone: string
  email: string
}
export interface SessionUser extends User {
  email: string
  phone: string
}

// ───────── 인력 프로필 ─────────
export interface Career {
  id: string
  company: string
  project: string
  client: string // '삼성' | 'SK' | ... | ''
  sector: Sector
  role: string
  from: string // YYYY-MM
  to: string | null // null = 재직 중
  counts_construction: boolean // 건설 경력 산입
  counts_bim: boolean // BIM 경력 산입
}
export interface ToolSkill { name: string; level: ToolLevel }
export interface Cert { name: string; issuer: string; date: string } // date YYYY-MM

export type BadgeKind = 'identity' | 'career_proof' | 'client' | 'course' | 'portfolio'
export interface Badge {
  kind: BadgeKind
  label: string // 예: '본인 확인', '삼성 현장 경험', 'Navisworks 수료'
  status: 'verified' | 'pending' | 'rejected'
}

export interface WorkerProfile {
  id: string // = user id
  headline: string
  birth_year: number | null
  region: string // 거주 지역
  trades: Trade[]
  sectors: Sector[]
  tools: ToolSkill[]
  careers: Career[]
  education: string
  certs: Cert[]
  available_from: string | null // YYYY-MM-DD
  current_site_ends: string | null // YYYY-MM-DD
  overseas_ok: boolean
  want_housing: boolean
  desired_pay: number | null // 만원/월
  intro: string
  resume_file: string | null
  portfolio_url: string | null
  badges: Badge[]
  verify_status: 'none' | 'requested' | 'verified'
  admin_grade: Grade | null // 운영자가 확정한 등급 (없으면 계산값 사용)
  open_to_offers: boolean
  team_id: string | null
  updated_at: string
}

export interface Team {
  id: string
  leader_id: string
  name: string
  member_ids: string[]
  intro: string
  created_at: string
}

// ───────── 기업 ─────────
export interface Company {
  id: string
  owner_id: string
  name: string
  biz_no: string
  kind: '시공사' | '설계사' | '협력사' | '엔지니어링' | '기타'
  manager_name: string
  intro: string
  verified: 'pending' | 'approved' | 'rejected'
  reject_reason: string | null
  talent_pass_until: string | null // 인재풀 열람권 만료일
  created_at: string
}

// ───────── 현장(공고) ─────────
export interface Benefits {
  housing: 'none' | 'single_room' | 'shared' | 'hotel'
  housing_note: string // 예: '현장 15분, 3룸 아파트'
  meals: 'none' | 'allowance' | 'one' | 'three'
  meal_note: string // 예: '식대 월 20만'
  car: boolean // 출퇴근 차량
  flight: boolean // 항공권
  pc: boolean // PC 지급
  license: boolean // SW 라이선스 제공
  insurance4: boolean // 4대보험
  visa: boolean // 비자·노동허가 대행
  pre_training: boolean // 투입 전 교육
  incentive: boolean // 완주 인센티브
}
export interface Position {
  grade: Grade
  headcount: number
  pay: number // 만원/월, 세전, 숙소 제공 기준
  pay_no_housing: number | null // 숙소 자체 마련 시
  min_total_years: number // 총(건설) 경력 최소
  min_bim_years: number // BIM 경력 최소
}
export type SiteStatus = 'draft' | 'review' | 'open' | 'closed' | 'rejected'
export type AdTier = 'none' | 'badge' | 'top' | 'banner'

export interface Site {
  id: string
  company_id: string
  title: string
  sector: Sector
  trades: Trade[]
  tools: string[]
  client_tag: string // 발주처 키워드 ('삼성' 등, 공개 범위는 기업이 정함)
  preferred_clients: string[] // 우대 경험
  country: string // '대한민국' | '베트남' ...
  region: string // '충북 청주'
  overseas: boolean
  start_date: string // YYYY-MM-DD
  end_date: string
  work_pattern: string // '주 5일 · 08–17시 · 상주'
  positions: Position[]
  benefits: Benefits
  pay_day: string // '익월 15일'
  /** true 면 공고에 금액을 숨기고 '급여 협의'로만 보인다. 실제 금액은 픽 이후 당사자끼리 정한다 */
  pay_negotiable?: boolean
  description: string
  required_docs: string[] // 해외: 여권 전체 페이지 등
  required_course_ids: string[] // 수료 시 조건 충족으로 보는 교육
  deadline: string // YYYY-MM-DD
  status: SiteStatus
  reject_reason: string | null
  ad_tier: AdTier
  ad_until: string | null
  views: number
  created_at: string
}

// ───────── 지원·제안 ─────────
export type AppStage = 'applied' | 'reviewing' | 'picked' | 'confirmed' | 'rejected' | 'withdrawn'
export const STAGE_LABEL: Record<AppStage, string> = {
  applied: '새 지원', reviewing: '검토 중', picked: '픽', confirmed: '확정', rejected: '불합격', withdrawn: '지원 취소',
}
/** 확정 시점에 굳힌 조건. 이후 기업이 공고를 고쳐도 확정자에게는 이 값이 유지된다 */
export interface AgreedTerms {
  pay: number // 만원/월
  pay_no_housing: number | null
  benefits: Benefits
  pay_day: string
  work_pattern: string
  start_date: string
  end_date: string
  at: string // 확정 시각
}
export interface Application {
  id: string
  site_id: string
  company_id: string
  worker_id: string
  grade: Grade // 지원 등급
  stage: AppStage
  fit: number // 0–100, 지원 시점 계산값
  message: string
  team_id: string | null
  history: { stage: AppStage; at: string }[]
  agreed?: AgreedTerms | null // 확정 전에는 없음
  created_at: string
  updated_at: string
}
export interface Offer {
  id: string
  site_id: string
  company_id: string
  worker_id: string
  message: string
  status: 'sent' | 'accepted' | 'declined'
  created_at: string
}

// ───────── 계약·서류·출역·평가 ─────────
export interface Contract {
  id: string
  application_id: string
  site_id: string
  company_id: string
  worker_id: string
  kind: '기술용역' | '근로계약'
  pay: number // 만원/월
  start_date: string
  end_date: string
  terms: string
  company_signed_at: string | null
  worker_signed_at: string | null
  created_at: string
}
export interface DocItem {
  id: string
  application_id: string
  worker_id: string
  company_id: string
  name: string
  status: 'missing' | 'uploaded' | 'approved' | 'rejected'
  file_name: string | null
  updated_at: string
}
export interface Attendance {
  id: string
  application_id: string
  site_id: string
  company_id: string
  worker_id: string
  month: string // YYYY-MM
  work_days: number // 실제 출근일
  total_days: number // 그 달 근무일수
  monthly_pay: number // 만원
  status: 'submitted' | 'worker_ok' | 'disputed' | 'settled'
  note: string
  created_at: string
}
export interface SiteReview { // 인력 → 현장, 익명
  id: string
  site_id: string
  company_id: string
  worker_id: string
  rating: number // 1–5
  text: string
  created_at: string
}
export interface WorkerEval { // 기업 → 인력
  id: string
  application_id: string
  company_id: string
  worker_id: string
  score: number // 1–5
  rehire: boolean
  comment: string
  created_at: string
}

// ───────── 교육 ─────────
export interface Course {
  id: string
  title: string
  provider: string // '더널리'
  format: '오프라인' | '온라인' | '혼합'
  duration: string // '1일' | '7일'
  price: number // 원
  skills: string[] // 수료 시 붙는 배지/툴명 (예: 'Navisworks')
  next_date: string | null
  seats: number
  summary: string
  external_url: string | null
  status: 'open' | 'closed'
  created_at: string
}
export interface Enrollment {
  id: string
  course_id: string
  worker_id: string
  status: 'enrolled' | 'completed' | 'cancelled'
  completed_at: string | null
  created_at: string
}

// ───────── 광고·결제·알림·신고 ─────────
export type ProductKind = 'ad_badge' | 'ad_top' | 'ad_banner' | 'talent_pass' | 'success_fee'
export interface Order {
  id: string
  company_id: string
  site_id: string | null
  product: ProductKind
  days: number
  amount: number // 원, VAT 별도
  status: 'pending' | 'paid' | 'cancelled'
  tax_invoice: boolean
  memo: string
  created_at: string
  paid_at: string | null
}
export interface Notification {
  id: string
  user_id: string
  title: string
  body: string
  link: string // 앱 내 경로
  read: boolean
  created_at: string
}
export interface Report {
  id: string
  reporter_id: string
  target_type: 'site' | 'company' | 'worker'
  target_id: string
  reason: string
  status: 'open' | 'resolved'
  resolution: string
  created_at: string
}

/** 테이블명 → 행 타입. api.db 의 모든 호출이 이 맵을 따른다. */
export interface Tables {
  users: User
  contacts: Contact
  worker_profiles: WorkerProfile
  teams: Team
  companies: Company
  sites: Site
  applications: Application
  offers: Offer
  contracts: Contract
  documents: DocItem
  attendance: Attendance
  site_reviews: SiteReview
  worker_evals: WorkerEval
  courses: Course
  enrollments: Enrollment
  orders: Order
  notifications: Notification
  reports: Report
}
export type TableName = keyof Tables
export const TABLE_NAMES: TableName[] = ['users', 'contacts', 'worker_profiles', 'teams', 'companies', 'sites', 'applications', 'offers', 'contracts', 'documents', 'attendance', 'site_reviews', 'worker_evals', 'courses', 'enrollments', 'orders', 'notifications', 'reports']
