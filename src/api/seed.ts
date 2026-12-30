// 데모 시드. 화면 확인용 가상 데이터 — 회사·사람·현장 이름은 모두 지어낸 것이다.
// 데모 계정 (비밀번호 공통 hibim1234): worker@hibim.kr · biz@hibim.kr · admin@hibim.kr
// 기준일: 2026-12-30. 이 파일은 런타임 import 가 없어야 한다(검사 스크립트가 node 로 직접 읽는다).
import type {
  Tables, TableName, User, Contact, WorkerProfile, Career, ToolSkill, Cert, Badge, Team, Company, Site, Position, Benefits,
  Application, AppStage, Offer, Contract, DocItem, Attendance, SiteReview, WorkerEval, Course, Enrollment, Order, ProductKind,
  Notification, Report, Grade, Sector, ToolLevel,
} from '@/types'

export const SEED_VERSION = 3
export const DEMO_PASSWORD = 'hibim1234'
export const DEMO_ACCOUNTS = [
  { role: 'worker', email: 'worker@hibim.kr', label: '인력 (중급 · MEP)' },
  { role: 'company', email: 'biz@hibim.kr', label: '기업 담당자' },
  { role: 'admin', email: 'admin@hibim.kr', label: '하이빔 운영자' },
] as const

type SeedTables = { [K in TableName]?: Tables[K][] }

// ───────── 작은 도우미 ─────────
/** 'YYYY-MM-DD' + 시(UTC) → ISO */
const at = (date: string, hour = 1, min = 0) => `${date}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00.000Z`
const addDays = (date: string, n: number) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)

const DEFAULT_MIN: Record<Grade, [number, number]> = { 초급: [1, 0.5], 중급: [4, 2], 고급: [10, 4], 특급: [15, 6] }
const pos = (grade: Grade, headcount: number, pay: number, pay_no_housing: number | null, min?: [number, number]): Position => ({
  grade, headcount, pay, pay_no_housing, min_total_years: (min ?? DEFAULT_MIN[grade])[0], min_bim_years: (min ?? DEFAULT_MIN[grade])[1],
})
const ben = (b: Partial<Benefits>): Benefits => ({
  housing: 'none', housing_note: '', meals: 'none', meal_note: '', car: false, flight: false, pc: false, license: false,
  insurance4: false, visa: false, pre_training: false, incentive: false, ...b,
})
let careerSeq = 0
const car = (company: string, project: string, client: string, sector: Sector, role: string, from: string, to: string | null, counts_construction = true, counts_bim = true): Career =>
  ({ id: 'cr-' + ++careerSeq, company, project, client, sector, role, from, to, counts_construction, counts_bim })
const tools = (...xs: [string, ToolLevel][]): ToolSkill[] => xs.map(([name, level]) => ({ name, level }))
const badge = (kind: Badge['kind'], label: string, status: Badge['status'] = 'verified'): Badge => ({ kind, label, status })
const cert = (name: string, issuer: string, date: string): Cert => ({ name, issuer, date })

const OVERSEAS_DOCS = ['여권 전체 페이지 사본', '졸업증명서 (국문·영문)', '범죄경력회보서', '증명사진 (3.5×4.5cm)', '항공권 (e-티켓)']

// ───────── 인력 ─────────
interface W {
  id: string; name: string; email: string; phone: string; joined: string
  p: Omit<WorkerProfile, 'id' | 'updated_at' | 'resume_file' | 'portfolio_url' | 'certs' | 'intro' | 'team_id' | 'admin_grade'> &
    Partial<Pick<WorkerProfile, 'resume_file' | 'portfolio_url' | 'certs' | 'intro' | 'team_id' | 'admin_grade'>>
}
const ID_OK = badge('identity', '본인 확인')

function workers(): W[] {
  careerSeq = 0
  return [
    {
      id: 'u-worker', name: '김하이', email: 'worker@hibim.kr', phone: '010-0000-1111', joined: '2026-05-12',
      p: {
        headline: 'MEP 배관 · 간섭검토 7년 · 반도체 FAB', birth_year: 1992, region: '경기 화성',
        trades: ['MEP 배관', '간섭검토', 'MEP 기계'], sectors: ['반도체', '데이터센터'],
        tools: tools(['Revit', '상'], ['Navisworks', '상'], ['AutoCAD', '상'], ['Dynamo', '중'], ['BIM 360/ACC', '중']),
        careers: [
          car('가람설비', '물류센터 기계설비 시공 공무', '', '건축', '공무·시공도 작성', '2017-03', '2019-08', true, false),
          car('도담엔지니어링', '평택 FAB 배관 BIM', '삼성', '반도체', 'MEP 배관 모델러', '2019-09', '2023-12'),
          car('다솜디자인', '청주 FAB 유지관리 모델', 'SK', '반도체', '간섭검토 담당', '2024-01', '2026-06'),
          car('한결이앤씨 BIM센터', '청주 FAB 증설 · 간섭검토', 'SK', '반도체', '간섭검토 · 배관 모델 보완', '2026-07', null),
        ],
        education: '건축설비공학 학사', certs: [cert('건축설비기사', '한국산업인력공단', '2018-11'), cert('Revit MEP 공인 전문가', 'Autodesk', '2021-06')],
        available_from: '2027-02-01', current_site_ends: '2027-01-31', overseas_ok: true, want_housing: true, desired_pay: 500,
        intro: '반도체 FAB 배관·덕트 모델링과 Navisworks 간섭검토를 주로 했습니다. 주간 간섭 리포트를 혼자 돌릴 수 있고, Dynamo 로 반복 작업을 줄여 본 경험이 있습니다. 지금 현장이 1월 말에 끝나 2월부터 투입할 수 있습니다.',
        resume_file: '김하이_이력서.pdf', portfolio_url: 'https://example.com/portfolio/kimhai',
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', '삼성 현장 경험'), badge('client', 'SK 현장 경험'), badge('course', 'Navisworks 수료'), badge('portfolio', '포트폴리오 확인', 'pending')],
        verify_status: 'verified', open_to_offers: true,
      },
    },
    {
      id: 'u-w01', name: '이서준', email: 'seojun.lee@example.com', phone: '010-5550-0101', joined: '2026-06-03',
      p: {
        headline: 'MEP 기계 · 반도체 FAB 10년', birth_year: 1988, region: '경기 평택', trades: ['MEP 기계', 'MEP 배관', '간섭검토'], sectors: ['반도체'],
        tools: tools(['Revit', '상'], ['Navisworks', '상'], ['AutoCAD', '상'], ['BIM 360/ACC', '중']),
        careers: [
          car('가람설비', '오피스 기계설비 시공', '', '건축', '시공 기사', '2012-03', '2015-12', true, false),
          car('도담엔지니어링', '평택 FAB 덕트·배관 BIM', '삼성', '반도체', 'MEP 모델러', '2016-01', '2020-06'),
          car('나래BIM', '이천 FAB 유틸리티 BIM', 'SK', '반도체', 'MEP 파트 리더', '2020-07', '2024-08'),
          car('도담엔지니어링', '평택 FAB 후속 라인 BIM', '삼성', '반도체', 'MEP 파트 리더', '2024-09', '2026-11'),
        ],
        education: '기계공학 학사', certs: [cert('공조냉동기계기사', '한국산업인력공단', '2013-08')],
        available_from: '2027-01-11', current_site_ends: null, overseas_ok: true, want_housing: true, desired_pay: 650,
        intro: '덕트·배관 통합 모델과 파트 리딩 경험이 있습니다. 3인 팀으로 함께 움직일 수 있습니다.',
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', '삼성 현장 경험'), badge('client', 'SK 현장 경험')],
        verify_status: 'verified', open_to_offers: true, team_id: 'team-1',
      },
    },
    {
      id: 'u-w02', name: '박지민', email: 'jimin.park@example.com', phone: '010-5550-0102', joined: '2026-06-10',
      p: {
        headline: 'MEP 배관 모델러 7년', birth_year: 1995, region: '충북 청주', trades: ['MEP 배관', 'Shop Drawing'], sectors: ['반도체'],
        tools: tools(['Revit', '상'], ['AutoCAD', '상'], ['Navisworks', '중']),
        careers: [
          car('이든테크', '파주 디스플레이 공장 배관 BIM', 'LG', '반도체', '배관 모델러', '2019-03', '2022-02'),
          car('다솜디자인', '청주 FAB 배관 Shop Drawing', 'SK', '반도체', '배관 모델러', '2022-03', '2026-06'),
          car('한결이앤씨 BIM센터', '청주 FAB 증설 · 배관 BIM', 'SK', '반도체', '배관 모델러', '2026-07', null),
        ],
        education: '건축공학 전문학사', available_from: '2027-02-01', current_site_ends: '2027-01-31', overseas_ok: false, want_housing: false, desired_pay: 480,
        badges: [ID_OK, badge('client', 'SK 현장 경험'), badge('client', 'LG 현장 경험')],
        verify_status: 'verified', open_to_offers: true, team_id: 'team-1',
      },
    },
    {
      id: 'u-w03', name: '최민수', email: 'minsu.choi@example.com', phone: '010-5550-0103', joined: '2026-06-18',
      p: {
        headline: '간섭검토 · BIM 코디네이터 8년', birth_year: 1990, region: '대전 유성', trades: ['간섭검토', 'BIM 코디네이터', '건축'], sectors: ['반도체', '건축'],
        tools: tools(['Navisworks', '상'], ['Revit', '상'], ['BIM 360/ACC', '상'], ['Dynamo', '하']),
        careers: [
          car('대성정밀', '자동차 부품 금형 설계', '', '기타', '기구 설계', '2014-02', '2018-12', false, false),
          car('세움건축', '업무시설 BIM 설계', '현대', '건축', '건축 모델러', '2019-01', '2022-08'),
          car('도담엔지니어링', '화성 FAB 통합 간섭검토', '삼성', '반도체', '간섭검토 담당', '2022-09', '2026-06'),
          car('한결이앤씨 BIM센터', '청주 FAB 증설 · 간섭검토', 'SK', '반도체', 'BIM 코디네이터', '2026-07', null),
        ],
        education: '기계설계공학 학사', available_from: '2027-02-01', current_site_ends: '2027-01-31', overseas_ok: true, want_housing: true, desired_pay: 520,
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', '삼성 현장 경험')],
        verify_status: 'verified', open_to_offers: false,
      },
    },
    {
      id: 'u-w04', name: '정유진', email: 'yujin.jung@example.com', phone: '010-5550-0104', joined: '2026-09-02',
      p: {
        headline: '건축 BIM 모델러 3년 차', birth_year: 1998, region: '서울 마포', trades: ['건축'], sectors: ['건축'],
        tools: tools(['Revit', '중'], ['AutoCAD', '상'], ['Rhino', '중']),
        careers: [
          car('모아건축사사무소', '공동주택 실시설계 BIM', '', '건축', '건축 모델러', '2024-03', '2025-08'),
          car('세움건축', '부산 업무시설 BIM', '현대', '건축', '건축 모델러', '2025-09', null),
        ],
        education: '건축학 학사', available_from: '2027-02-15', current_site_ends: null, overseas_ok: true, want_housing: true, desired_pay: 380,
        badges: [ID_OK], verify_status: 'none', open_to_offers: true,
      },
    },
    {
      id: 'u-w05', name: '강도현', email: 'dohyun.kang@example.com', phone: '010-5550-0105', joined: '2026-05-20',
      p: {
        headline: 'BIM 매니저 · 하이테크 현장 15년', birth_year: 1983, region: '경기 수원', trades: ['BIM 매니저', 'BIM 코디네이터', '간섭검토'], sectors: ['반도체', '데이터센터', '건축'],
        tools: tools(['Revit', '상'], ['Navisworks', '상'], ['BIM 360/ACC', '상'], ['Dynamo', '중'], ['AutoCAD', '상']),
        careers: [
          car('바른종합건설', '복합시설 건축 시공', '', '건축', '건축 시공 기사', '2006-03', '2011-12', true, false),
          car('세움건축', '연구소 신축 BIM 수행', '현대', '건축', 'BIM 코디네이터', '2012-01', '2017-06'),
          car('도담엔지니어링', '평택 FAB BIM 총괄', '삼성', '반도체', 'BIM 매니저', '2017-07', '2022-12'),
          car('나래BIM', '화성 FAB 통합 BIM 관리', '삼성', '반도체', 'BIM 매니저', '2023-01', '2026-09'),
          car('한결이앤씨 BIM센터', '평택 FAB 간섭검토 총괄', '삼성', '반도체', 'BIM 매니저', '2026-10', null),
        ],
        education: '건축공학 석사', certs: [cert('건축시공기술사', '한국산업인력공단', '2016-05')],
        available_from: null, current_site_ends: '2027-09-30', overseas_ok: true, want_housing: false, desired_pay: 900,
        intro: 'BEP 작성, 협력사 모델 통합, 주간 조정 회의 운영까지 맡아 왔습니다.',
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', '삼성 현장 경험'), badge('client', '현대 현장 경험')],
        verify_status: 'verified', admin_grade: '특급', open_to_offers: false,
      },
    },
    {
      id: 'u-w06', name: '윤서연', email: 'seoyeon.yoon@example.com', phone: '010-5550-0106', joined: '2026-10-14',
      p: {
        headline: 'MEP 전기 모델러 · 트레이 · 조명', birth_year: 1996, region: '경기 화성', trades: ['MEP 전기'], sectors: ['반도체'],
        tools: tools(['Revit', '중'], ['AutoCAD', '상']),
        careers: [
          car('빛길전기설계', '공장 전기 설계', '', '건축', '전기 설계 보조', '2023-09', '2024-06', true, false),
          car('도담엔지니어링', '화성 FAB 전기 트레이 BIM', '삼성', '반도체', '전기 모델러', '2024-07', null),
        ],
        education: '전기공학 학사', certs: [cert('전기기사', '한국산업인력공단', '2023-06')],
        available_from: '2027-01-18', current_site_ends: '2027-01-15', overseas_ok: false, want_housing: true, desired_pay: 380,
        badges: [ID_OK, badge('career_proof', '경력증명서 확인', 'pending'), badge('client', '삼성 현장 경험', 'pending')],
        verify_status: 'requested', open_to_offers: true,
      },
    },
    {
      id: 'u-w07', name: '임재현', email: 'jaehyun.lim@example.com', phone: '010-5550-0107', joined: '2026-07-01',
      p: {
        headline: '구조 BIM · Tekla 10년', birth_year: 1987, region: '부산 해운대', trades: ['구조', 'Shop Drawing'], sectors: ['플랜트', '건축', '반도체'],
        tools: tools(['Tekla', '상'], ['Revit', '중'], ['AutoCAD', '상'], ['Navisworks', '중']),
        careers: [
          car('바른구조', '물류센터 구조 설계', '', '건축', '구조 설계', '2013-07', '2016-03', true, false),
          car('한울플랜트', '석유화학 플랜트 철골 BIM', '현대', '플랜트', 'Tekla 모델러', '2016-04', '2021-12'),
          car('미르이앤씨', '배터리 공장 구조 BIM', '한화', '플랜트', '구조 파트 리더', '2022-01', null),
        ],
        education: '토목공학 학사', certs: [cert('건축구조기사', '한국산업인력공단', '2014-09')],
        available_from: '2027-03-01', current_site_ends: '2027-02-26', overseas_ok: true, want_housing: true, desired_pay: 680,
        badges: [ID_OK, badge('client', '현대 현장 경험'), badge('client', '한화 현장 경험')],
        verify_status: 'verified', open_to_offers: true, team_id: 'team-2',
      },
    },
    {
      id: 'u-w08', name: '한지우', email: 'jiwoo.han@example.com', phone: '010-5550-0108', joined: '2026-11-05',
      p: {
        headline: 'Scan to BIM · 점군 정합 2년', birth_year: 1999, region: '인천 연수', trades: ['Scan to BIM'], sectors: ['건축', '디지털트윈'],
        tools: tools(['InfiPoints', '중'], ['ReCap', '상'], ['Revit', '중']),
        careers: [
          car('새터측량', '지형·시설물 측량', '', '기타', '측량 보조', '2023-03', '2024-12', false, false),
          car('이든테크', '노후 공장 3D 스캔 · 역설계', '', '건축', '스캔 · 모델러', '2025-01', null),
        ],
        education: '공간정보공학 전문학사', available_from: '2027-01-04', current_site_ends: null, overseas_ok: true, want_housing: true, desired_pay: 360,
        badges: [ID_OK, badge('course', '3D 스캐닝 & Scan-to-BIM 수료'), badge('career_proof', '경력증명서 확인', 'pending')],
        verify_status: 'requested', open_to_offers: true,
      },
    },
    {
      id: 'u-w09', name: '오승민', email: 'seungmin.oh@example.com', phone: '010-5550-0109', joined: '2026-06-22',
      p: {
        headline: '배관 Shop Drawing · 해외 현장 3년', birth_year: 1985, region: '경북 구미', trades: ['MEP 배관', 'Shop Drawing', '간섭검토'], sectors: ['반도체', '플랜트'],
        tools: tools(['Revit', '상'], ['AutoCAD', '상'], ['Navisworks', '상'], ['Smart Plant 3D', '중']),
        careers: [
          car('한울플랜트', '정유 플랜트 배관 설계', '', '플랜트', '배관 설계', '2013-03', '2014-12', true, false),
          car('이든테크', '구미 디스플레이 공장 배관 BIM', 'LG', '반도체', '배관 모델러', '2015-01', '2019-12'),
          car('도담엔지니어링', '베트남 박닌 공장 배관 Shop Drawing', '해외 현장', '반도체', '배관 파트 리더', '2020-01', '2023-06'),
          car('나래BIM', '평택 FAB 배관 Shop Drawing', '삼성', '반도체', '배관 파트 리더', '2023-07', '2026-10'),
        ],
        education: '화학공학 학사', available_from: '2027-01-04', current_site_ends: null, overseas_ok: true, want_housing: true, desired_pay: 700,
        intro: '베트남 현장에서 3년 반 근무했습니다. 현지 협력사와 영어로 업무할 수 있습니다.',
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', '삼성 현장 경험'), badge('client', '해외 현장 경험')],
        verify_status: 'verified', admin_grade: '고급', open_to_offers: true,
      },
    },
    {
      id: 'u-w10', name: '서하은', email: 'haeun.seo@example.com', phone: '010-5550-0110', joined: '2026-07-19',
      p: {
        headline: 'BIM 코디네이터 · 데이터센터 · 건축', birth_year: 1994, region: '경기 성남', trades: ['BIM 코디네이터', '건축', '간섭검토'], sectors: ['데이터센터', '건축'],
        tools: tools(['Revit', '상'], ['Navisworks', '중'], ['BIM 360/ACC', '상'], ['3ds Max', '상']),
        careers: [
          car('픽셀웍스', '모바일 게임 3D 배경 제작', '', '기타', '3D 배경 모델러', '2017-03', '2019-12', false, false),
          car('모아건축사사무소', '오피스·주거 BIM 설계', '', '건축', '건축 모델러', '2020-01', '2023-05'),
          car('세움건축', '용인 데이터센터 BIM 조정', '', '데이터센터', 'BIM 코디네이터', '2023-06', '2026-08'),
          car('다올테크 BIM', '판교 데이터센터 BIM 조정', '', '데이터센터', 'BIM 코디네이터', '2026-09', null),
        ],
        education: '실내건축학 학사', available_from: null, current_site_ends: '2027-06-30', overseas_ok: false, want_housing: false, desired_pay: 520,
        badges: [ID_OK, badge('portfolio', '포트폴리오 확인')], portfolio_url: 'https://example.com/portfolio/seohaeun',
        verify_status: 'verified', open_to_offers: true,
      },
    },
    {
      id: 'u-w11', name: '신동욱', email: 'dongwook.shin@example.com', phone: '010-5550-0111', joined: '2026-05-28',
      p: {
        headline: '플랜트·FAB BIM 매니저 20년', birth_year: 1979, region: '울산 남구', trades: ['BIM 매니저', 'MEP 배관', '간섭검토'], sectors: ['플랜트', '반도체'],
        tools: tools(['Smart Plant 3D', '상'], ['Revit', '상'], ['Navisworks', '상'], ['AutoCAD', '상']),
        careers: [
          car('한울플랜트', '석유화학 플랜트 배관 설계', '한화', '플랜트', '배관 설계', '2003-03', '2010-12', true, false),
          car('한울플랜트', '중동 가스 플랜트 3D 설계', '해외 현장', '플랜트', '3D 설계 리더', '2011-01', '2018-12'),
          car('나래BIM', '이천·청주 FAB 유틸리티 BIM 총괄', 'SK', '반도체', 'BIM 매니저', '2019-01', '2026-10'),
        ],
        education: '기계공학 학사', certs: [cert('플랜트엔지니어 1급', '한국플랜트산업협회', '2012-04')],
        available_from: '2027-01-04', current_site_ends: null, overseas_ok: true, want_housing: true, desired_pay: 950,
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', 'SK 현장 경험'), badge('client', '해외 현장 경험')],
        verify_status: 'verified', admin_grade: '특급', open_to_offers: true,
      },
    },
    {
      id: 'u-w12', name: '권나연', email: 'nayeon.kwon@example.com', phone: '010-5550-0112', joined: '2026-08-08',
      p: {
        headline: '디지털트윈 · Unity 시각화 · BIM 연계', birth_year: 1997, region: '서울 성동', trades: ['BIM 코디네이터', '건축'], sectors: ['디지털트윈', '데이터센터'],
        tools: tools(['Unity', '상'], ['3ds Max', '상'], ['Revit', '중'], ['Navisworks', '중']),
        careers: [
          car('코드마루', '웹 3D 뷰어 개발', '', '기타', '프런트엔드 개발', '2019-07', '2021-12', false, false),
          car('새벽디지털트윈', '스마트 공장 디지털트윈 구축', 'LG', '디지털트윈', '트윈 모델 담당', '2022-01', '2026-08'),
          car('다올테크 BIM', '판교 데이터센터 운영 모델', '', '데이터센터', 'BIM 코디네이터', '2026-09', null),
        ],
        education: '컴퓨터공학 학사', available_from: null, current_site_ends: '2027-06-30', overseas_ok: true, want_housing: false, desired_pay: 500,
        badges: [ID_OK, badge('client', 'LG 현장 경험'), badge('portfolio', '포트폴리오 확인')], portfolio_url: 'https://example.com/portfolio/kwonnayeon',
        verify_status: 'verified', open_to_offers: true,
      },
    },
    {
      id: 'u-w13', name: '황준호', email: 'junho.hwang@example.com', phone: '010-5550-0113', joined: '2026-10-20',
      p: {
        headline: 'MEP 전기 · 반도체 FAB 6년', birth_year: 1991, region: '경기 용인', trades: ['MEP 전기', '간섭검토'], sectors: ['반도체'],
        tools: tools(['Revit', '상'], ['Navisworks', '중'], ['AutoCAD', '상']),
        careers: [
          car('빛길전기설계', '공장·물류센터 전기 시공', '', '건축', '전기 시공 기사', '2018-03', '2020-02', true, false),
          car('도담엔지니어링', '평택 FAB 전기 BIM', '삼성', '반도체', '전기 모델러', '2020-03', null),
        ],
        education: '전기공학 학사', certs: [cert('전기공사기사', '한국산업인력공단', '2019-08')],
        available_from: '2027-02-01', current_site_ends: '2027-01-29', overseas_ok: true, want_housing: true, desired_pay: 520,
        badges: [ID_OK, badge('career_proof', '경력증명서 확인', 'pending'), badge('client', '삼성 현장 경험', 'pending')],
        verify_status: 'requested', open_to_offers: true,
      },
    },
    {
      id: 'u-w14', name: '안소희', email: 'sohee.ahn@example.com', phone: '010-5550-0114', joined: '2026-11-11',
      p: {
        headline: 'MEP 배관 모델러 2년 차', birth_year: 2000, region: '충남 천안', trades: ['MEP 배관'], sectors: ['반도체'],
        tools: tools(['Revit', '중'], ['AutoCAD', '중']),
        careers: [car('다솜디자인', '청주 FAB 배관 모델 보완', 'SK', '반도체', '배관 모델러', '2025-06', null)],
        education: '건축설비과 전문학사', available_from: '2027-01-25', current_site_ends: '2027-01-22', overseas_ok: false, want_housing: true, desired_pay: 350,
        badges: [ID_OK, badge('course', 'MEP 공종 BIM 기초 수료')], verify_status: 'none', open_to_offers: true, team_id: 'team-1',
      },
    },
    {
      id: 'u-w15', name: '송태양', email: 'taeyang.song@example.com', phone: '010-5550-0115', joined: '2026-07-07',
      p: {
        headline: '간섭검토 · 코디네이터 11년', birth_year: 1986, region: '서울 강서', trades: ['간섭검토', 'BIM 코디네이터', 'MEP 기계'], sectors: ['반도체', '건축', '데이터센터'],
        tools: tools(['Navisworks', '상'], ['Revit', '상'], ['BIM 360/ACC', '상'], ['Dynamo', '중']),
        careers: [
          car('바른종합건설', '병원 신축 기계설비 시공', '현대', '건축', '설비 시공 기사', '2013-01', '2015-06', true, false),
          car('이든테크', '파주 디스플레이 공장 통합 간섭검토', 'LG', '반도체', '간섭검토 담당', '2015-07', '2021-03'),
          car('세움건축', '데이터센터·연구소 BIM 조정', '현대', '데이터센터', 'BIM 코디네이터', '2021-04', null),
        ],
        education: '건축공학 학사', available_from: '2027-02-08', current_site_ends: '2027-02-05', overseas_ok: true, want_housing: false, desired_pay: 700,
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', 'LG 현장 경험'), badge('client', '현대 현장 경험')],
        verify_status: 'verified', open_to_offers: true,
      },
    },
    {
      id: 'u-w16', name: '전예린', email: 'yerin.jeon@example.com', phone: '010-5550-0116', joined: '2026-12-02',
      p: {
        headline: '신입 · Revit 집중 과정 수료', birth_year: 2001, region: '경기 수원', trades: ['MEP 배관', '건축'], sectors: ['반도체'],
        tools: tools(['Revit', '하'], ['AutoCAD', '중']),
        careers: [car('다솜디자인', '설비 도면 정리 인턴', '', '건축', '인턴', '2026-08', null)],
        education: '건축설비공학 학사 (2026 졸업)', available_from: '2027-01-04', current_site_ends: null, overseas_ok: true, want_housing: true, desired_pay: 300,
        intro: '현장 경험은 짧지만 더널리 Revit 집중 과정을 마쳤고 MEP 기초 과정을 듣고 있습니다.',
        badges: [badge('identity', '본인 확인', 'pending'), badge('course', 'Revit 집중 과정 수료')], verify_status: 'none', open_to_offers: true,
      },
    },
    {
      id: 'u-w17', name: '홍성민', email: 'sungmin.hong@example.com', phone: '010-5550-0117', joined: '2026-08-21',
      p: {
        headline: 'Scan to BIM · 구조 모델 9년', birth_year: 1993, region: '대구 수성', trades: ['Scan to BIM', '구조'], sectors: ['건축', '플랜트', '디지털트윈'],
        tools: tools(['InfiPoints', '상'], ['ReCap', '상'], ['Revit', '상'], ['Tekla', '중']),
        careers: [
          car('바른구조', '공장·창고 구조 BIM', '', '건축', '구조 모델러', '2018-02', '2021-12'),
          car('이든테크', '노후 플랜트 3D 스캔 · 역설계', '한화', '플랜트', '스캔 파트 리더', '2022-01', null),
        ],
        education: '건축공학 학사', available_from: '2027-03-01', current_site_ends: '2027-02-26', overseas_ok: false, want_housing: true, desired_pay: 520,
        badges: [ID_OK, badge('client', '한화 현장 경험')], verify_status: 'verified', open_to_offers: true, team_id: 'team-2',
      },
    },
    {
      id: 'u-w18', name: '문가은', email: 'gaeun.moon@example.com', phone: '010-5550-0118', joined: '2026-06-30',
      p: {
        headline: 'MEP 기계 · 미국 FAB 4년 · 영어 업무 가능', birth_year: 1989, region: '경기 평택', trades: ['MEP 기계', 'MEP 배관', 'BIM 코디네이터'], sectors: ['반도체'],
        tools: tools(['Revit', '상'], ['Navisworks', '상'], ['BIM 360/ACC', '상'], ['AutoCAD', '중']),
        careers: [
          car('도담엔지니어링', '화성 FAB 덕트 BIM', '삼성', '반도체', 'MEP 모델러', '2013-03', '2017-12'),
          car('도담엔지니어링', '미국 텍사스 FAB MEP BIM', '해외 현장', '반도체', 'MEP 코디네이터', '2018-01', '2022-06'),
          car('나래BIM', '평택 FAB MEP BIM', '삼성', '반도체', 'MEP 파트 리더', '2022-07', '2026-11'),
        ],
        education: '건축설비공학 학사', available_from: '2027-01-04', current_site_ends: null, overseas_ok: true, want_housing: true, desired_pay: 720,
        badges: [ID_OK, badge('career_proof', '경력증명서 확인'), badge('client', '삼성 현장 경험'), badge('client', '해외 현장 경험')],
        verify_status: 'verified', open_to_offers: true,
      },
    },
    {
      id: 'u-w19', name: '배준영', email: 'junyoung.bae@example.com', phone: '010-5550-0119', joined: '2026-11-24',
      p: {
        headline: '건축·구조 모델러 · 시공 경험', birth_year: 1997, region: '광주 서구', trades: ['건축', '구조'], sectors: ['건축'],
        tools: tools(['Revit', '중'], ['AutoCAD', '상'], ['Tekla', '하']),
        careers: [
          car('온새미인테리어', '상업시설 인테리어 시공', '', '건축', '시공 관리', '2022-09', '2025-06', true, false),
          car('바른구조', '물류센터 건축·구조 BIM', '', '건축', '모델러', '2025-07', null),
        ],
        education: '건축학 전문학사', available_from: '2027-02-01', current_site_ends: '2027-01-29', overseas_ok: false, want_housing: true, desired_pay: 370,
        badges: [ID_OK, badge('career_proof', '경력증명서 확인', 'pending')], verify_status: 'requested', open_to_offers: true, team_id: 'team-2',
      },
    },
  ]
}

// ───────── 현장 ─────────
function sites(): Site[] {
  const base = { reject_reason: null, ad_tier: 'none', ad_until: null, required_docs: [] as string[], required_course_ids: [] as string[], preferred_clients: [] as string[] } as const
  return [
    // co-1 한결이앤씨 BIM센터 (데모 기업 계정)
    {
      ...base, id: 's-1', company_id: 'co-1', title: '청주 반도체 FAB 증설 · MEP BIM 모델러', sector: '반도체', trades: ['MEP 배관', 'MEP 기계'], tools: ['Revit', 'Navisworks'],
      client_tag: 'SK', preferred_clients: ['삼성', 'SK'], country: '대한민국', region: '충북 청주', overseas: false,
      start_date: '2027-02-01', end_date: '2028-01-31', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [pos('초급', 2, 350, 400), pos('중급', 3, 450, 500), pos('고급', 1, 600, 660)],
      benefits: ben({ housing: 'single_room', housing_note: '현장 15분 · 3룸 아파트 1인 1실', meals: 'allowance', meal_note: '식대 월 20만', pc: true, license: true, insurance4: true, pre_training: true, incentive: true }),
      pay_day: '익월 15일', description: 'FAB 증설 구간 배관·덕트 BIM 모델의 수정·보완과 주간 간섭검토 보조. 협력사 Shop Drawing 을 받아 통합 모델에 반영합니다. 투입 전 1주 현장 표준 교육이 있습니다.',
      required_course_ids: ['course-navis'], deadline: '2027-01-20', status: 'open', ad_tier: 'top', ad_until: '2027-02-19', views: 428, created_at: at('2026-12-08', 2),
    },
    {
      ...base, id: 's-2', company_id: 'co-1', title: '평택 FAB · 통합 간섭검토 담당 (추가 모집)', sector: '반도체', trades: ['간섭검토', 'BIM 코디네이터'], tools: ['Navisworks', 'Revit', 'BIM 360/ACC'],
      client_tag: '삼성', preferred_clients: ['삼성'], country: '대한민국', region: '경기 평택', overseas: false,
      start_date: '2027-01-18', end_date: '2027-09-30', work_pattern: '주 5일 · 08–17시 · 상주 (월 1회 토요 조정 회의)',
      positions: [pos('중급', 2, 480, 530), pos('고급', 1, 650, 700), pos('특급', 1, 880, null)],
      benefits: ben({ housing: 'shared', housing_note: '현장 셔틀 10분 · 2인 1실 오피스텔', meals: 'one', meal_note: '중식 현장 식당', car: true, pc: true, license: true, insurance4: true, incentive: true }),
      pay_day: '익월 10일', description: '공종별 모델을 모아 주간 간섭 리포트를 내고 조정 회의를 운영합니다. 2026년 10월부터 진행 중인 현장으로, 2차 인원을 추가로 모집합니다.',
      required_course_ids: ['course-navis'], deadline: '2027-01-10', status: 'open', ad_tier: 'badge', ad_until: '2027-02-08', views: 312, created_at: at('2026-12-10', 1),
    },
    {
      ...base, id: 's-3', company_id: 'co-1', title: '베트남 하노이 · 전자 공장 MEP BIM (호텔 · 항공 제공)', sector: '반도체', trades: ['MEP 배관', 'MEP 전기', 'Shop Drawing'], tools: ['Revit', 'Navisworks', 'AutoCAD'],
      client_tag: '삼성', preferred_clients: ['삼성', '해외 현장'], country: '베트남', region: '하노이', overseas: true,
      start_date: '2027-02-15', end_date: '2027-11-30', work_pattern: '주 6일 · 07–17시 · 상주 (4개월마다 귀국 휴가 7일)',
      positions: [pos('중급', 3, 600, null), pos('고급', 2, 780, null), pos('특급', 1, 1000, null)],
      benefits: ben({ housing: 'hotel', housing_note: '현장 20분 · 4성급 호텔 1인 1실', meals: 'three', meal_note: '호텔 조식 · 현장 한식 중·석식', car: true, flight: true, pc: true, license: true, insurance4: true, visa: true, pre_training: true, incentive: true }),
      pay_day: '익월 15일 (원화 지급)', description: '하노이 인근 전자 공장 신축 현장의 배관·전기 BIM 과 Shop Drawing. 비자·노동허가는 회사가 대행하며, 왕복 항공권과 귀국 휴가 항공권을 제공합니다.',
      required_docs: OVERSEAS_DOCS, deadline: '2027-01-15', status: 'open', ad_tier: 'banner', ad_until: '2027-01-23', views: 691, created_at: at('2026-12-01', 3),
    },
    {
      ...base, id: 's-4', company_id: 'co-1', title: '용인 반도체 클러스터 · 배관 Shop Drawing', sector: '반도체', trades: ['Shop Drawing', 'MEP 배관'], tools: ['Revit', 'AutoCAD'],
      client_tag: 'SK', preferred_clients: ['SK', '삼성'], country: '대한민국', region: '경기 용인', overseas: false,
      start_date: '2027-03-02', end_date: '2028-02-29', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [pos('초급', 3, 360, 410), pos('중급', 4, 470, 520), pos('고급', 1, 620, 680)],
      benefits: ben({ housing: 'single_room', housing_note: '현장 20분 · 원룸 1인 1실', meals: 'allowance', meal_note: '식대 월 25만', pc: true, license: true, insurance4: true, pre_training: true }),
      pay_day: '익월 15일', description: '클러스터 1기 유틸리티 배관의 스풀 도면·Shop Drawing 작성. 승인 후 바로 모집을 시작합니다.',
      deadline: '2027-02-10', status: 'review', views: 0, created_at: at('2026-12-28', 5),
    },
    {
      ...base, id: 's-5', company_id: 'co-1', title: '화성 FAB · 구조 BIM 모델러 (작성 중)', sector: '반도체', trades: ['구조'], tools: ['Revit', 'Tekla'],
      client_tag: '삼성', country: '대한민국', region: '경기 화성', overseas: false,
      start_date: '2027-04-01', end_date: '2027-12-31', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [pos('중급', 2, 470, 520)],
      benefits: ben({ meals: 'one', meal_note: '중식 제공', pc: true, license: true, insurance4: true }),
      pay_day: '익월 15일', description: '', deadline: '2027-03-10', status: 'draft', views: 0, created_at: at('2026-12-29', 6),
    },
    {
      ...base, id: 's-6', company_id: 'co-1', title: '청주 FAB 증설 1차 · 간섭검토 · 배관 BIM', sector: '반도체', trades: ['간섭검토', 'MEP 배관'], tools: ['Navisworks', 'Revit'],
      client_tag: 'SK', preferred_clients: ['SK'], country: '대한민국', region: '충북 청주', overseas: false,
      start_date: '2026-07-01', end_date: '2027-01-31', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [pos('중급', 3, 480, 530)],
      benefits: ben({ housing: 'single_room', housing_note: '현장 15분 · 3룸 아파트 1인 1실', meals: 'allowance', meal_note: '식대 월 20만', pc: true, license: true, insurance4: true, incentive: true }),
      pay_day: '익월 15일', description: '증설 1차 구간 간섭검토와 배관 모델 보완. 모집을 마치고 수행 중인 현장입니다.',
      deadline: '2026-06-20', status: 'closed', views: 540, created_at: at('2026-05-25', 2),
    },
    // co-2 다올테크 BIM
    {
      ...base, id: 's-7', company_id: 'co-2', title: '화성 FAB · MEP 전기 BIM (트레이 · 버스덕트)', sector: '반도체', trades: ['MEP 전기'], tools: ['Revit', 'Navisworks'],
      client_tag: '삼성', preferred_clients: ['삼성'], country: '대한민국', region: '경기 화성', overseas: false,
      start_date: '2027-02-08', end_date: '2027-12-31', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [pos('초급', 2, 340, 380), pos('중급', 2, 460, 500)],
      benefits: ben({ housing: 'shared', housing_note: '동탄 2인 1실 오피스텔', meals: 'one', meal_note: '중식 제공', car: true, pc: true, license: true, insurance4: true }),
      pay_day: '익월 10일', description: '케이블 트레이·버스덕트 모델링과 타 공종 간섭 조정.',
      deadline: '2027-01-25', status: 'open', views: 187, created_at: at('2026-12-15', 4),
    },
    {
      ...base, id: 's-8', company_id: 'co-2', title: '미국 텍사스 · 반도체 FAB MEP BIM 코디네이터', sector: '반도체', trades: ['MEP 기계', 'MEP 배관', 'BIM 코디네이터'], tools: ['Revit', 'Navisworks', 'BIM 360/ACC'],
      client_tag: '삼성', preferred_clients: ['삼성', '해외 현장'], country: '미국', region: '텍사스 테일러', overseas: true,
      start_date: '2027-03-01', end_date: '2028-02-29', work_pattern: '주 5일 · 07–16시 · 상주 (6개월마다 귀국 휴가 10일)',
      positions: [pos('고급', 2, 950, null), pos('특급', 1, 1200, null)],
      benefits: ben({ housing: 'hotel', housing_note: '장기 투숙 호텔 1인 1실 (주방 포함)', meals: 'three', meal_note: '조식 호텔 · 중식 현장 · 석식 식대', car: true, flight: true, pc: true, license: true, insurance4: true, visa: true, incentive: true }),
      pay_day: '익월 10일 (원화 지급)', description: '현지 시공사·협력사와 영어로 조정 회의를 진행합니다. 비자 발급에 6주가량 걸리므로 서류를 빨리 낼 수 있는 분을 우대합니다.',
      required_docs: [...OVERSEAS_DOCS, '영문 경력증명서'], deadline: '2027-01-31', status: 'open', ad_tier: 'top', ad_until: '2027-01-27', views: 503, created_at: at('2026-12-20', 2),
    },
    {
      ...base, id: 's-9', company_id: 'co-2', title: '판교 데이터센터 · BIM 코디네이터 (추가 모집)', sector: '데이터센터', trades: ['BIM 코디네이터', 'MEP 기계'], tools: ['Revit', 'Navisworks', 'BIM 360/ACC'],
      client_tag: '', country: '대한민국', region: '경기 성남', overseas: false,
      start_date: '2027-01-11', end_date: '2027-06-30', work_pattern: '주 5일 · 09–18시 · 상주',
      positions: [pos('중급', 2, 500, null), pos('고급', 1, 680, null)],
      benefits: ben({ meals: 'allowance', meal_note: '식대 월 20만', pc: true, license: true, insurance4: true }),
      pay_day: '당월 25일', description: '데이터센터 기계·전기실 모델 조정과 운영 인계용 모델 정리. 2026년 9월부터 진행 중이며 숙소는 제공하지 않습니다.',
      deadline: '2027-01-08', status: 'open', views: 164, created_at: at('2026-12-12', 1),
    },
    {
      ...base, id: 's-10', company_id: 'co-2', title: '싱가포르 · 데이터센터 MEP BIM 리드', sector: '데이터센터', trades: ['MEP 기계', 'MEP 전기', '간섭검토'], tools: ['Revit', 'Navisworks', 'Dynamo'],
      client_tag: '', preferred_clients: ['해외 현장'], country: '싱가포르', region: '주롱', overseas: true,
      start_date: '2027-03-15', end_date: '2027-12-15', work_pattern: '주 5.5일 · 08–18시 · 상주',
      positions: [pos('고급', 2, 900, null), pos('특급', 1, 1150, null)],
      benefits: ben({ housing: 'hotel', housing_note: '서비스 아파트 1인 1실', meals: 'allowance', meal_note: '식대 월 80만', flight: true, pc: true, license: true, insurance4: true, visa: true }),
      pay_day: '익월 10일 (원화 지급)', description: '하이퍼스케일 데이터센터 MEP 통합 모델 리드. 현지 컨설턴트 기준(영문 BEP)에 맞춰 납품합니다.',
      required_docs: OVERSEAS_DOCS, deadline: '2027-02-05', status: 'open', views: 221, created_at: at('2026-12-18', 3),
    },
    {
      ...base, id: 's-11', company_id: 'co-2', title: '용인 FAB · BIM 인력 급구', sector: '반도체', trades: ['MEP 배관'], tools: ['Revit'],
      client_tag: 'SK', country: '대한민국', region: '경기 용인', overseas: false,
      start_date: '2027-01-11', end_date: '2027-06-30', work_pattern: '협의',
      positions: [pos('초급', 5, 300, null, [0, 0])],
      benefits: ben({ insurance4: true }),
      pay_day: '협의', description: '급하게 구합니다. 자세한 내용은 전화로 안내합니다.',
      deadline: '2027-01-08', status: 'rejected', reject_reason: '근무 시간·급여일·업무 내용이 비어 있습니다. 세 항목을 채워 다시 올려 주세요.', views: 0, created_at: at('2026-12-22', 7),
    },
    {
      ...base, id: 's-16', company_id: 'co-2', title: '부산 업무시설 신축 · 건축 BIM · 코디네이터', sector: '건축', trades: ['건축', 'BIM 코디네이터'], tools: ['Revit', 'Navisworks'],
      client_tag: '현대', preferred_clients: ['현대'], country: '대한민국', region: '부산 해운대', overseas: false,
      start_date: '2027-02-15', end_date: '2027-10-31', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [pos('초급', 2, 330, 370), pos('중급', 1, 450, 490)],
      benefits: ben({ housing: 'shared', housing_note: '현장 도보 10분 · 2인 1실', meals: 'one', meal_note: '중식 제공', pc: true, license: true, insurance4: true, pre_training: true }),
      pay_day: '익월 10일', description: '지상 32층 업무시설의 시공 BIM. 건축 모델 갱신과 공종 조정 회의 자료 작성.',
      required_course_ids: ['course-revit'], deadline: '2027-02-01', status: 'open', views: 96, created_at: at('2026-12-23', 2),
    },
    // co-3 누리플랜트엔지니어링
    {
      ...base, id: 's-12', company_id: 'co-3', title: '중국 시안 · 반도체 FAB 배관 BIM', sector: '반도체', trades: ['MEP 배관', '간섭검토'], tools: ['Revit', 'Navisworks'],
      client_tag: '삼성', preferred_clients: ['삼성', '해외 현장'], country: '중국', region: '시안', overseas: true,
      start_date: '2027-03-01', end_date: '2027-12-31', work_pattern: '주 6일 · 08–18시 · 상주 (3개월마다 귀국 휴가 7일)',
      positions: [pos('중급', 2, 620, null), pos('고급', 2, 800, null)],
      benefits: ben({ housing: 'hotel', housing_note: '현장 15분 · 비즈니스 호텔 1인 1실', meals: 'three', meal_note: '한식 3끼 제공', car: true, flight: true, pc: true, license: true, insurance4: true, visa: true, incentive: true }),
      pay_day: '익월 15일 (원화 지급)', description: 'FAB 유틸리티 배관 BIM 과 간섭검토. 거류 허가는 회사가 대행합니다.',
      required_docs: OVERSEAS_DOCS, deadline: '2027-02-10', status: 'open', views: 275, created_at: at('2026-12-16', 2),
    },
    {
      ...base, id: 's-13', company_id: 'co-3', title: '울산 석유화학 플랜트 · 배관 3D 설계 · 구조 BIM', sector: '플랜트', trades: ['MEP 배관', '구조'], tools: ['Smart Plant 3D', 'Tekla', 'Navisworks'],
      client_tag: '한화', preferred_clients: ['한화', '현대'], country: '대한민국', region: '울산 남구', overseas: false,
      start_date: '2027-02-22', end_date: '2028-02-21', work_pattern: '주 5일 · 08–17시 · 상주',
      positions: [pos('중급', 2, 500, 560), pos('고급', 2, 680, 740), pos('특급', 1, 900, 960)],
      benefits: ben({ housing: 'single_room', housing_note: '사택 원룸 1인 1실', meals: 'three', meal_note: '현장 식당 3끼', car: true, pc: true, license: true, insurance4: true, incentive: true }),
      pay_day: '익월 5일', description: '증설 공정의 배관 3D 설계와 파이프랙 철골 BIM. Smart Plant 3D 경험자를 찾습니다.',
      deadline: '2027-02-12', status: 'open', views: 143, created_at: at('2026-12-19', 5),
    },
    {
      ...base, id: 's-14', company_id: 'co-3', title: '서울 · 스마트 공장 디지털트윈 구축 (BIM 연계)', sector: '디지털트윈', trades: ['BIM 코디네이터', '건축'], tools: ['Unity', 'Revit', '3ds Max'],
      client_tag: 'LG', preferred_clients: ['LG'], country: '대한민국', region: '서울 금천', overseas: false,
      start_date: '2027-02-01', end_date: '2027-07-31', work_pattern: '주 5일 · 10–19시 · 주 2일 재택',
      positions: [pos('초급', 1, 360, null), pos('중급', 2, 520, null)],
      benefits: ben({ meals: 'allowance', meal_note: '식대 월 20만', pc: true, license: true, insurance4: true }),
      pay_day: '당월 25일', description: 'BIM 모델을 경량화해 Unity 기반 운영 화면에 올리는 일. 설비 태그와 센서 데이터 연결을 함께 봅니다.',
      deadline: '2027-01-22', status: 'open', views: 208, created_at: at('2026-12-17', 4),
    },
    {
      ...base, id: 's-15', company_id: 'co-3', title: '구미 노후 공장 리모델링 · Scan to BIM', sector: '건축', trades: ['Scan to BIM', '구조'], tools: ['InfiPoints', 'ReCap', 'Revit'],
      client_tag: '', country: '대한민국', region: '경북 구미', overseas: false,
      start_date: '2027-03-08', end_date: '2027-08-31', work_pattern: '주 5일 · 08–17시 · 스캔 기간 현장 상주',
      positions: [pos('초급', 2, 350, 390), pos('중급', 1, 480, 520)],
      benefits: ben({ housing: 'shared', housing_note: '현장 인근 2인 1실', meals: 'one', meal_note: '중식 제공', car: true, pc: true, license: true, insurance4: true, pre_training: true }),
      pay_day: '익월 10일', description: '가동 중인 공장을 스캔해 점군을 정합하고 구조·설비 현황 모델을 만듭니다.',
      required_course_ids: ['course-scan'], deadline: '2027-02-20', status: 'review', views: 0, created_at: at('2026-12-29', 3),
    },
  ]
}

// ───────── 지원 ─────────
const MSG = [
  '공고의 공종과 제 경력이 맞아 지원합니다. 시작일에 맞춰 투입할 수 있습니다.',
  '같은 발주처 현장에서 같은 업무를 했습니다. 바로 일할 수 있습니다.',
  '',
  '숙소 제공 조건으로 지원합니다. 면담 가능한 시간은 평일 18시 이후입니다.',
  '팀으로 함께 지원합니다. 리더와 같은 현장에 배치되면 좋겠습니다.',
  '경력은 기준에 조금 못 미치지만 관련 교육을 수료했습니다. 검토 부탁드립니다.',
]
const FLOW: Record<AppStage, AppStage[]> = {
  applied: ['applied'], reviewing: ['applied', 'reviewing'], picked: ['applied', 'reviewing', 'picked'],
  confirmed: ['applied', 'reviewing', 'picked', 'confirmed'], rejected: ['applied', 'reviewing', 'rejected'], withdrawn: ['applied', 'withdrawn'],
}

export function seed(): { tables: SeedTables; auth: Record<string, { password: string; id: string }> } {
  const ws = workers()
  const siteRows = sites()
  const siteCo = Object.fromEntries(siteRows.map((s) => [s.id, s.company_id]))

  // 계정
  const bizUsers: (User & Contact)[] = [
    { id: 'u-biz', role: 'company', name: '박현장', status: 'active', created_at: at('2026-05-02'), phone: '010-0000-2222', email: 'biz@hibim.kr' },
    { id: 'u-biz2', role: 'company', name: '조은별', status: 'active', created_at: at('2026-06-15'), phone: '010-5551-0202', email: 'manager@daoltech.example.com' },
    { id: 'u-biz3', role: 'company', name: '남기훈', status: 'active', created_at: at('2026-08-04'), phone: '010-5551-0203', email: 'hr@nuriplant.example.com' },
    { id: 'u-biz4', role: 'company', name: '유다인', status: 'active', created_at: at('2026-12-27'), phone: '010-5551-0204', email: 'contact@saebyeoktwin.example.com' },
    { id: 'u-biz5', role: 'company', name: '곽민재', status: 'active', created_at: at('2026-12-14'), phone: '010-5551-0205', email: 'info@moainryeok.example.com' },
  ]
  const users: User[] = [
    ...ws.map((w): User => ({ id: w.id, role: 'worker', name: w.name, status: 'active', created_at: at(w.joined) })),
    ...bizUsers.map(({ phone: _p, email: _e, ...u }): User => u),
    { id: 'u-admin', role: 'admin', name: '운영자', status: 'active', created_at: at('2026-05-01') },
  ]
  const contacts: Contact[] = [
    ...ws.map((w): Contact => ({ id: w.id, phone: w.phone, email: w.email })),
    ...bizUsers.map((b): Contact => ({ id: b.id, phone: b.phone, email: b.email })),
    { id: 'u-admin', phone: '010-0000-3333', email: 'admin@hibim.kr' },
  ]
  const worker_profiles: WorkerProfile[] = ws.map((w, i): WorkerProfile => ({
    intro: '', resume_file: null, portfolio_url: null, certs: [], admin_grade: null, team_id: null,
    ...w.p, id: w.id, updated_at: at(addDays('2026-12-29', -i * 2), 3),
  }))

  const teams: Team[] = [
    { id: 'team-1', leader_id: 'u-w01', name: 'MEP 배관 3인 팀', member_ids: ['u-w01', 'u-w02', 'u-w14'], intro: '반도체 FAB 배관·덕트를 함께 해 온 3명. 리더 1명(고급)과 모델러 2명이 같은 현장으로 움직입니다.', created_at: at('2026-11-15') },
    { id: 'team-2', leader_id: 'u-w07', name: '구조 · 스캔 팀', member_ids: ['u-w07', 'u-w17', 'u-w19'], intro: '현장 스캔부터 구조 모델까지 한 팀으로 맡습니다. Tekla · InfiPoints 사용.', created_at: at('2026-12-03') },
  ]

  const companies: Company[] = [
    { id: 'co-1', owner_id: 'u-biz', name: '한결이앤씨 BIM센터', biz_no: '123-45-67890', kind: '협력사', manager_name: '박현장', intro: '반도체·하이테크 현장 BIM 수행사. 청주·평택·하노이 현장을 운영합니다.', verified: 'approved', reject_reason: null, talent_pass_until: '2027-12-31', created_at: at('2026-05-02') },
    { id: 'co-2', owner_id: 'u-biz2', name: '다올테크 BIM', biz_no: '214-81-00002', kind: '엔지니어링', manager_name: '조은별', intro: 'FAB·데이터센터 MEP BIM 전문. 국내와 미국·싱가포르 현장을 수행합니다.', verified: 'approved', reject_reason: null, talent_pass_until: null, created_at: at('2026-06-15') },
    { id: 'co-3', owner_id: 'u-biz3', name: '누리플랜트엔지니어링', biz_no: '610-86-00003', kind: '엔지니어링', manager_name: '남기훈', intro: '플랜트 3D 설계와 Scan to BIM, 디지털트윈 구축.', verified: 'approved', reject_reason: null, talent_pass_until: '2026-12-15', created_at: at('2026-08-04') },
    { id: 'co-4', owner_id: 'u-biz4', name: '새벽디지털트윈', biz_no: '120-87-00004', kind: '설계사', manager_name: '유다인', intro: '스마트 공장 디지털트윈 스타트업. 사업자등록증을 올리고 심사를 기다리는 중입니다.', verified: 'pending', reject_reason: null, talent_pass_until: null, created_at: at('2026-12-27', 4) },
    { id: 'co-5', owner_id: 'u-biz5', name: '모아인력개발', biz_no: '000-00-00005', kind: '기타', manager_name: '곽민재', intro: '건설 인력 공급.', verified: 'rejected', reject_reason: '사업자등록번호가 확인되지 않습니다. 사업자등록증 사본을 다시 올려 주세요.', talent_pass_until: null, created_at: at('2026-12-14', 2) },
  ]

  // [site, worker, grade, stage, fit, 지원일, 메시지 번호, 팀]
  type A = [string, string, Grade, AppStage, number, string, number?, string?]
  const appDefs: A[] = [
    // s-1 청주 (co-1)
    ['s-1', 'u-worker', '중급', 'reviewing', 97, '2026-12-22', 1],
    ['s-1', 'u-w01', '고급', 'picked', 97, '2026-12-12', 4, 'team-1'],
    ['s-1', 'u-w02', '중급', 'confirmed', 88, '2026-12-12', 4, 'team-1'],
    ['s-1', 'u-w14', '초급', 'applied', 78, '2026-12-28', 4, 'team-1'],
    ['s-1', 'u-w18', '고급', 'picked', 97, '2026-12-15', 1],
    ['s-1', 'u-w13', '중급', 'reviewing', 75, '2026-12-23', 0],
    ['s-1', 'u-w04', '초급', 'applied', 60, '2026-12-27', 3],
    ['s-1', 'u-w06', '초급', 'applied', 65, '2026-12-29', 2],
    ['s-1', 'u-w16', '초급', 'rejected', 60, '2026-12-14', 5],
    // s-2 평택 (co-1)
    ['s-2', 'u-worker', '중급', 'picked', 82, '2026-12-13', 0],
    ['s-2', 'u-w05', '특급', 'confirmed', 94, '2026-12-11', 1],
    ['s-2', 'u-w15', '고급', 'reviewing', 87, '2026-12-21', 0],
    ['s-2', 'u-w12', '중급', 'reviewing', 60, '2026-12-24', 2],
    ['s-2', 'u-w10', '중급', 'applied', 79, '2026-12-28', 3],
    ['s-2', 'u-w17', '중급', 'applied', 60, '2026-12-29', 2],
    ['s-2', 'u-w08', '중급', 'rejected', 60, '2026-12-16', 5],
    // s-3 하노이 (co-1)
    ['s-3', 'u-w11', '특급', 'confirmed', 83, '2026-12-03', 1],
    ['s-3', 'u-w13', '중급', 'confirmed', 83, '2026-12-05', 0],
    ['s-3', 'u-w09', '고급', 'picked', 92, '2026-12-09', 1],
    ['s-3', 'u-w01', '고급', 'reviewing', 83, '2026-12-20', 2],
    ['s-3', 'u-w18', '고급', 'applied', 83, '2026-12-27', 0],
    ['s-3', 'u-w07', '고급', 'applied', 70, '2026-12-28', 2],
    ['s-3', 'u-w04', '중급', 'rejected', 60, '2026-12-06', 3],
    ['s-3', 'u-w10', '중급', 'withdrawn', 60, '2026-12-08', 2],
    // s-6 청주 1차 (co-1, 수행 중)
    ['s-6', 'u-worker', '중급', 'confirmed', 94, '2026-06-02', 1],
    ['s-6', 'u-w02', '중급', 'confirmed', 82, '2026-06-03', 0],
    ['s-6', 'u-w03', '중급', 'confirmed', 82, '2026-06-05', 1],
    ['s-6', 'u-w14', '중급', 'rejected', 60, '2026-06-10', 5],
    // co-2
    ['s-7', 'u-worker', '중급', 'applied', 75, '2026-12-26', 3],
    ['s-7', 'u-w06', '초급', 'reviewing', 90, '2026-12-18', 1],
    ['s-7', 'u-w13', '중급', 'applied', 97, '2026-12-27', 1],
    ['s-8', 'u-worker', '고급', 'rejected', 77, '2026-12-21', 0],
    ['s-8', 'u-w18', '고급', 'picked', 97, '2026-12-21', 1],
    ['s-8', 'u-w09', '고급', 'applied', 76, '2026-12-28', 0],
    ['s-9', 'u-w10', '중급', 'confirmed', 82, '2026-12-13', 1],
    ['s-9', 'u-w12', '중급', 'confirmed', 75, '2026-12-13', 0],
    ['s-9', 'u-w16', '중급', 'applied', 60, '2026-12-29', 5],
    ['s-10', 'u-w05', '특급', 'applied', 70, '2026-12-24', 2],
    ['s-10', 'u-w15', '고급', 'reviewing', 85, '2026-12-20', 0],
    ['s-16', 'u-w04', '초급', 'reviewing', 78, '2026-12-24', 1],
    ['s-16', 'u-w19', '초급', 'applied', 71, '2026-12-28', 3],
    ['s-16', 'u-w10', '중급', 'applied', 87, '2026-12-29', 2],
    // co-3
    ['s-12', 'u-w01', '고급', 'applied', 97, '2026-12-26', 2],
    ['s-12', 'u-w09', '고급', 'reviewing', 97, '2026-12-19', 1],
    ['s-13', 'u-w07', '고급', 'reviewing', 75, '2026-12-22', 1],
    ['s-13', 'u-w11', '특급', 'applied', 81, '2026-12-27', 0],
    ['s-14', 'u-w12', '중급', 'picked', 94, '2026-12-19', 1],
    ['s-14', 'u-w08', '초급', 'applied', 60, '2026-12-28', 5],
  ]
  const appId = (site: string, worker: string) => `app-${site.slice(2)}-${worker.slice(2)}`
  const applications: Application[] = appDefs.map(([site_id, worker_id, grade, stage, fit, date, msg = 2, team]): Application => {
    // 수행 중인 현장(s-6, s-2 강도현, s-9)은 예전에 확정된 건이다
    const gap = [0, 2, 4, 6]
    const history = FLOW[stage].map((st, i) => ({ stage: st, at: at(addDays(date, gap[i]), 2 + i, 10 * i) }))
    return {
      id: appId(site_id, worker_id), site_id, company_id: siteCo[site_id], worker_id, grade, stage, fit, message: MSG[msg],
      team_id: team ?? null, history, created_at: history[0].at, updated_at: history[history.length - 1].at,
    }
  })
  // 수행 중 현장의 확정 건은 실제 투입 시점에 맞춰 날짜를 당긴다
  const backdate = (id: string, date: string) => {
    const a = applications.find((x) => x.id === id)!
    const gap = [0, 2, 4, 6]
    a.history = a.history.map((h, i) => ({ ...h, at: at(addDays(date, gap[i]), 2 + i) }))
    a.created_at = a.history[0].at; a.updated_at = a.history[a.history.length - 1].at
  }
  backdate(appId('s-2', 'u-w05'), '2026-09-14')
  backdate(appId('s-9', 'u-w10'), '2026-08-17')
  backdate(appId('s-9', 'u-w12'), '2026-08-18')

  const offers: Offer[] = [
    { id: 'of-1', site_id: 's-12', company_id: 'co-3', worker_id: 'u-worker', message: '시안 FAB 배관 BIM 중급 자리를 제안드립니다. 삼성 현장 경험과 간섭검토 경력이 저희 조건에 맞습니다. 호텔 1인 1실·한식 3끼·항공 제공입니다.', status: 'sent', created_at: at('2026-12-28', 6) },
    { id: 'of-2', site_id: 's-9', company_id: 'co-2', worker_id: 'u-worker', message: '판교 데이터센터 코디네이터 자리가 있습니다. 숙소는 없지만 재택 1일이 가능합니다.', status: 'declined', created_at: at('2026-12-14', 4) },
    { id: 'of-3', site_id: 's-1', company_id: 'co-1', worker_id: 'u-w18', message: '청주 FAB 증설 고급 포지션을 제안드립니다. 프로필의 MEP 파트 리더 경험을 보고 연락드렸습니다.', status: 'accepted', created_at: at('2026-12-13', 5) },
    { id: 'of-4', site_id: 's-3', company_id: 'co-1', worker_id: 'u-w11', message: '하노이 현장 특급(BIM 매니저) 자리를 제안드립니다. 해외 플랜트 경험이 꼭 필요한 자리입니다.', status: 'accepted', created_at: at('2026-12-02', 3) },
    { id: 'of-5', site_id: 's-3', company_id: 'co-1', worker_id: 'u-w15', message: '하노이 현장 고급 포지션에 관심 있으시면 지원 부탁드립니다. 2월 중순 출국 일정입니다.', status: 'sent', created_at: at('2026-12-26', 2) },
  ]

  const TERMS = '1. 업무: 공고에 적힌 BIM 업무.\n2. 대금: 월 정액, 세전. 출근일이 근무일수에 못 미치면 일할 계산.\n3. 지급일: 공고의 급여일.\n4. 숙소·식사 등 지원 조건은 공고 내용을 따른다.\n5. 어느 한쪽이 그만두려면 30일 전에 알린다.'
  const contracts: Contract[] = [
    { id: 'ct-1', application_id: appId('s-6', 'u-worker'), site_id: 's-6', company_id: 'co-1', worker_id: 'u-worker', kind: '기술용역', pay: 480, start_date: '2026-07-01', end_date: '2027-01-31', terms: TERMS, company_signed_at: at('2026-06-10', 2), worker_signed_at: at('2026-06-11', 9), created_at: at('2026-06-10', 1) },
    { id: 'ct-2', application_id: appId('s-2', 'u-worker'), site_id: 's-2', company_id: 'co-1', worker_id: 'u-worker', kind: '기술용역', pay: 480, start_date: '2027-02-01', end_date: '2027-09-30', terms: TERMS + '\n6. 시작일은 현재 현장 종료 다음 날(2027-02-01)로 한다.', company_signed_at: at('2026-12-24', 4), worker_signed_at: null, created_at: at('2026-12-24', 3) },
    { id: 'ct-3', application_id: appId('s-3', 'u-w13'), site_id: 's-3', company_id: 'co-1', worker_id: 'u-w13', kind: '근로계약', pay: 600, start_date: '2027-02-15', end_date: '2027-11-30', terms: TERMS + '\n6. 왕복 항공권·비자 비용은 회사가 부담한다.', company_signed_at: null, worker_signed_at: null, created_at: at('2026-12-29', 2) },
  ]

  // 해외 현장(s-3) 확정·픽 인원의 서류 체크리스트
  const docStatus: Record<string, DocItem['status'][]> = {
    'u-w11': ['approved', 'approved', 'uploaded', 'approved', 'missing'],
    'u-w13': ['uploaded', 'missing', 'missing', 'rejected', 'missing'],
    'u-w09': ['uploaded', 'missing', 'missing', 'missing', 'missing'],
  }
  const documents: DocItem[] = Object.entries(docStatus).flatMap(([wid, sts]) =>
    OVERSEAS_DOCS.map((name, i): DocItem => ({
      id: `doc-${wid.slice(2)}-${i + 1}`, application_id: appId('s-3', wid), worker_id: wid, company_id: 'co-1', name, status: sts[i],
      file_name: sts[i] === 'missing' ? null : `${name.split(' ')[0]}_${ws.find((w) => w.id === wid)!.name}.pdf`, updated_at: at(addDays('2026-12-20', i * 2), 5),
    })))

  // 출역: 2026-11 근무일 21일, 2026-12 근무일 22일
  type T = [string, string, number, Attendance['status'], number, Attendance['status'], string?]
  const attDefs: T[] = [ // [site, worker, 11월 출근, 11월 상태, 12월 출근, 12월 상태, 12월 메모]
    ['s-6', 'u-worker', 21, 'settled', 22, 'submitted'],
    ['s-6', 'u-w02', 20, 'settled', 22, 'worker_ok'],
    ['s-6', 'u-w03', 21, 'settled', 19, 'disputed', '12/14–16 연차 3일이 결근으로 잡혔습니다. 확인 부탁드립니다.'],
    ['s-2', 'u-w05', 21, 'settled', 21, 'submitted', '12/24 반차 2회 합산 1일 공제'],
    ['s-9', 'u-w10', 21, 'settled', 22, 'worker_ok'],
    ['s-9', 'u-w12', 19, 'settled', 22, 'submitted'],
  ]
  const payOf = (site: string, worker: string) => {
    const a = applications.find((x) => x.id === appId(site, worker))!
    return siteRows.find((s) => s.id === site)!.positions.find((p) => p.grade === a.grade)!.pay
  }
  const attendance: Attendance[] = attDefs.flatMap(([site, w, d11, s11, d12, s12, note]): Attendance[] => {
    const common = { application_id: appId(site, w), site_id: site, company_id: siteCo[site], worker_id: w, monthly_pay: payOf(site, w) }
    return [
      { ...common, id: `att-${site.slice(2)}-${w.slice(2)}-11`, month: '2026-11', work_days: d11, total_days: 21, status: s11, note: d11 < 21 ? '무급 휴가 제외' : '', created_at: at('2026-12-01', 2) },
      { ...common, id: `att-${site.slice(2)}-${w.slice(2)}-12`, month: '2026-12', work_days: d12, total_days: 22, status: s12, note: note ?? '', created_at: at('2026-12-29', 7) },
    ]
  })

  const site_reviews: SiteReview[] = [
    { id: 'rv-1', site_id: 's-6', company_id: 'co-1', worker_id: 'u-worker', rating: 5, text: '숙소가 공고 그대로 1인 1실이었고 급여가 날짜에 맞춰 들어왔습니다. 간섭 회의가 많아 바쁘지만 배울 게 많습니다.', created_at: at('2026-10-05', 11) },
    { id: 'rv-2', site_id: 's-6', company_id: 'co-1', worker_id: 'u-w02', rating: 4, text: '업무 범위가 처음 설명과 같았습니다. 식대가 조금 아쉽습니다.', created_at: at('2026-10-20', 12) },
    { id: 'rv-3', site_id: 's-6', company_id: 'co-1', worker_id: 'u-w03', rating: 4, text: '담당자 응답이 빠릅니다. 12월 출역 집계에 착오가 있어 정정을 요청해 둔 상태입니다.', created_at: at('2026-12-29', 10) },
    { id: 'rv-4', site_id: 's-2', company_id: 'co-1', worker_id: 'u-w05', rating: 5, text: '셔틀과 PC·라이선스가 첫날 준비돼 있었습니다. 토요 회의는 월 1회로 지켜집니다.', created_at: at('2026-11-18', 9) },
    { id: 'rv-5', site_id: 's-9', company_id: 'co-2', worker_id: 'u-w10', rating: 4, text: '숙소는 없지만 판교라 출퇴근이 편합니다. 급여일이 당월 25일이라 좋습니다.', created_at: at('2026-11-02', 8) },
    { id: 'rv-6', site_id: 's-9', company_id: 'co-2', worker_id: 'u-w12', rating: 3, text: '초반에 모델 기준이 자주 바뀌어 재작업이 있었습니다. 지금은 안정됐습니다.', created_at: at('2026-11-25', 13) },
  ]
  const worker_evals: WorkerEval[] = [
    { id: 'ev-1', application_id: appId('s-6', 'u-worker'), company_id: 'co-1', worker_id: 'u-worker', score: 5, rehire: true, comment: '주간 간섭 리포트를 혼자 맡아 마감일을 한 번도 넘기지 않았습니다. 다음 현장도 함께하고 싶습니다.', created_at: at('2026-12-20', 5) },
    { id: 'ev-2', application_id: appId('s-6', 'u-w02'), company_id: 'co-1', worker_id: 'u-w02', score: 4, rehire: true, comment: '배관 모델 속도가 빠르고 수정 요청 반영이 정확합니다.', created_at: at('2026-12-20', 5, 20) },
    { id: 'ev-3', application_id: appId('s-6', 'u-w03'), company_id: 'co-1', worker_id: 'u-w03', score: 4, rehire: true, comment: '조정 회의 진행이 매끄럽습니다. 문서 정리가 조금 늦는 편입니다.', created_at: at('2026-12-20', 5, 40) },
    { id: 'ev-4', application_id: appId('s-9', 'u-w12'), company_id: 'co-2', worker_id: 'u-w12', score: 3, rehire: false, comment: '시각화는 뛰어나지만 MEP 조정 경험이 더 필요합니다.', created_at: at('2026-12-18', 6) },
  ]

  const course = (c: Omit<Course, 'provider' | 'status' | 'external_url' | 'created_at'> & Partial<Course>): Course =>
    ({ provider: '더널리', status: 'open', external_url: 'https://thenulli.com', created_at: at('2026-11-01'), ...c })
  const courses: Course[] = [
    course({ id: 'course-scan', title: '3D 스캐닝 & Scan-to-BIM', format: '오프라인', duration: '2일', price: 320000, skills: ['InfiPoints', 'ReCap'], next_date: '2027-01-23', seats: 12, summary: '스캐너 운용, 점군 정합, InfiPoints 로 배관·구조 자동 추출 후 Revit 모델로 넘기기까지.' }),
    course({ id: 'course-auto', title: 'Scan to Automation (자동 설계)', format: '혼합', duration: '3일', price: 450000, skills: ['InfiPoints', 'Dynamo'], next_date: '2027-02-06', seats: 10, summary: '스캔 데이터에서 자동 모델링·자동 도면화로 이어지는 작업 흐름을 Dynamo 스크립트로 직접 만들어 봅니다.' }),
    course({ id: 'course-navis', title: 'Navisworks 간섭검토 실무', format: '오프라인', duration: '1일', price: 150000, skills: ['Navisworks'], next_date: '2027-01-16', seats: 20, summary: '통합 모델 구성부터 Clash Detective 규칙, 간섭 리포트 작성과 조정 회의 운영까지.' }),
    course({ id: 'course-onair', title: 'ON-air 7일 온라인 과정', format: '온라인', duration: '7일', price: 99000, skills: ['Revit', 'Navisworks'], next_date: '2027-01-11', seats: 100, summary: '퇴근 후 하루 1시간. Revit 기본 모델링과 Navisworks 검토를 7일 동안 실시간 온라인으로 배웁니다.' }),
    course({ id: 'course-revit', title: '현장 투입 전 Revit 집중 과정(1주)', format: '오프라인', duration: '5일', price: 390000, skills: ['Revit'], next_date: '2027-01-18', seats: 16, summary: '현장 템플릿·패밀리·공유 좌표·워크셋 등 투입 첫 주에 바로 쓰는 내용만 모았습니다.' }),
    course({ id: 'course-mep', title: 'MEP 공종 BIM 기초', format: '혼합', duration: '3일', price: 240000, skills: ['Revit', 'AutoCAD'], next_date: '2027-02-01', seats: 20, summary: '배관·덕트·전기 트레이의 도면 읽기와 Revit MEP 모델링 기초. 설비 비전공자도 들을 수 있습니다.' }),
  ]
  const enr = (n: number, course_id: string, worker_id: string, date: string, done: string | null): Enrollment =>
    ({ id: 'en-' + n, course_id, worker_id, status: done ? 'completed' : 'enrolled', completed_at: done ? at(done, 9) : null, created_at: at(date, 3) })
  const enrollments: Enrollment[] = [
    enr(1, 'course-navis', 'u-worker', '2026-10-28', '2026-11-14'),
    enr(2, 'course-scan', 'u-worker', '2026-12-26', null),
    enr(3, 'course-revit', 'u-w16', '2026-11-20', '2026-12-11'),
    enr(4, 'course-mep', 'u-w16', '2026-12-18', null),
    enr(5, 'course-scan', 'u-w08', '2026-10-30', '2026-11-22'),
    enr(6, 'course-mep', 'u-w14', '2026-11-02', '2026-11-27'),
    enr(7, 'course-onair', 'u-w04', '2026-12-27', null),
    enr(8, 'course-navis', 'u-w06', '2026-12-28', null),
  ]

  // 금액은 lib/format.ts productPrice() 와 같게: 배지 1만/일, 상단 3만/일, 배너 7만/일, 열람권 30만(30일)
  const PRICE: Record<ProductKind, (d: number) => number> = { ad_badge: (d) => 10000 * d, ad_top: (d) => 30000 * d, ad_banner: (d) => 70000 * d, talent_pass: () => 300000, success_fee: () => 0 }
  const ord = (n: number, company_id: string, site_id: string | null, product: ProductKind, days: number, status: Order['status'], date: string, memo = '', tax_invoice = true): Order =>
    ({ id: 'or-' + n, company_id, site_id, product, days, amount: PRICE[product](days), status, tax_invoice, memo, created_at: at(date, 4), paid_at: status === 'paid' ? at(date, 8) : null })
  const orders: Order[] = [
    ord(1, 'co-1', 's-1', 'ad_top', 60, 'paid', '2026-12-21', '청주 현장 상단 고정 60일'),
    ord(2, 'co-1', 's-2', 'ad_badge', 60, 'paid', '2026-12-10'),
    ord(3, 'co-1', 's-3', 'ad_banner', 30, 'paid', '2026-12-24', '하노이 현장 메인 배너'),
    ord(4, 'co-1', null, 'talent_pass', 30, 'paid', '2026-12-05', '연간 계약분 (만료일 2027-12-31)'),
    ord(5, 'co-2', 's-8', 'ad_top', 30, 'paid', '2026-12-28'),
    ord(6, 'co-2', null, 'talent_pass', 30, 'pending', '2026-12-29', '입금 예정일 12/31', true),
    ord(7, 'co-1', 's-4', 'ad_badge', 14, 'pending', '2026-12-28', '공고 승인 후 시작', false),
    ord(8, 'co-3', 's-13', 'ad_badge', 7, 'cancelled', '2026-12-20', '기업 요청으로 취소', false),
  ]

  let nSeq = 0
  const noti = (user_id: string, title: string, body: string, link: string, date: string, hour: number, read = false): Notification =>
    ({ id: 'nt-' + ++nSeq, user_id, title, body, link, read, created_at: at(date, hour) })
  const notifications: Notification[] = [
    // 인력
    noti('u-worker', '픽 되었습니다', '한결이앤씨 BIM센터가 "평택 FAB · 통합 간섭검토 담당"에서 회원님을 픽했습니다. 계약서를 확인해 주세요.', '/me/applications', '2026-12-24', 4),
    noti('u-worker', '새 제안이 도착했습니다', '누리플랜트엔지니어링 · 중국 시안 · 반도체 FAB 배관 BIM', '/me/offers', '2026-12-28', 6),
    noti('u-worker', '12월 출역 내역을 확인해 주세요', '청주 FAB 증설 1차 · 22일 중 22일 출근. 맞으면 확인을 눌러 주세요.', '/me/applications', '2026-12-29', 7),
    noti('u-worker', '지원이 검토 중입니다', '청주 반도체 FAB 증설 · MEP BIM 모델러', '/sites/s-1', '2026-12-24', 2, true),
    noti('u-worker', '아쉽지만 이번에는 함께하지 못합니다', '미국 텍사스 · 반도체 FAB MEP BIM 코디네이터 — 고급 기준 경력에 조금 못 미쳤습니다.', '/me/applications', '2026-12-25', 3, true),
    noti('u-worker', '경력 검증이 끝났습니다', '경력증명서 확인 · 삼성 현장 경험 · SK 현장 경험 배지가 붙었습니다.', '/me/applications', '2026-11-20', 5, true),
    // 기업
    noti('u-biz', '새 지원 1건', '윤서연(초급)님이 "청주 반도체 FAB 증설 · MEP BIM 모델러"에 지원했습니다.', '/biz/sites/s-1', '2026-12-29', 2),
    noti('u-biz', '새 지원 2건', '"평택 FAB · 통합 간섭검토 담당"에 새 지원자가 있습니다.', '/biz/sites/s-2', '2026-12-29', 3),
    noti('u-biz', '출역 이의가 접수됐습니다', '최민수님이 12월 출역 내역에 이의를 냈습니다: 연차 3일이 결근으로 집계됨.', '/biz/sites/s-6', '2026-12-29', 10),
    noti('u-biz', '서류가 올라왔습니다', '황준호님이 여권 사본을 올렸습니다. 하노이 현장 서류 5개 중 1개 제출.', '/biz/sites/s-3', '2026-12-26', 5, true),
    noti('u-biz', '공고 심사 중', '"용인 반도체 클러스터 · 배관 Shop Drawing" — 보통 1영업일 안에 결과를 알려드립니다.', '/biz/sites/s-4', '2026-12-28', 5, true),
    noti('u-biz', '결제가 확인됐습니다', '메인 배너 30일 · 2,100,000원 (VAT 별도). 하노이 현장에 적용됐습니다.', '/biz/sites/s-3', '2026-12-24', 8, true),
    // 운영자
    noti('u-admin', '기업 가입 심사 요청', '새벽디지털트윈 (설계사) — 사업자등록증 확인이 필요합니다.', '/admin/companies', '2026-12-27', 4),
    noti('u-admin', '공고 심사 요청 2건', '용인 반도체 클러스터 · 배관 Shop Drawing 외 1건', '/admin/sites', '2026-12-29', 3),
    noti('u-admin', '경력 검증 요청 4건', '윤서연 · 한지우 · 황준호 · 배준영', '/admin/verify', '2026-12-28', 2),
    noti('u-admin', '입금 확인 필요', '다올테크 BIM · 인재풀 열람권 300,000원 (입금 예정 12/31)', '/admin/companies', '2026-12-29', 4, true),
    noti('u-admin', '신고 접수', '공고 "용인 FAB · BIM 인력 급구"에 신고가 들어왔습니다.', '/admin/sites', '2026-12-23', 6, true),
    // 그 밖의 사용자
    noti('u-w13', '확정되었습니다', '베트남 하노이 현장 확정. 출국 서류 5개를 올려 주세요.', '/me/applications', '2026-12-11', 5),
    noti('u-biz2', '새 지원 1건', '황준호(중급)님이 "화성 FAB · MEP 전기 BIM"에 지원했습니다.', '/biz/sites/s-7', '2026-12-27', 2),
  ]

  const reports: Report[] = [
    { id: 'rp-1', reporter_id: 'u-worker', target_type: 'site', target_id: 's-11', reason: '급여일과 근무 시간이 적혀 있지 않고 전화로만 안내한다고 합니다.', status: 'resolved', resolution: '공고를 반려하고 기업에 보완을 요청했습니다.', created_at: at('2026-12-23', 6) },
    { id: 'rp-2', reporter_id: 'u-w04', target_type: 'company', target_id: 'co-5', reason: '가입 전 상담에서 소개 수수료를 인력에게 요구했습니다.', status: 'open', resolution: '', created_at: at('2026-12-26', 9) },
    { id: 'rp-3', reporter_id: 'u-biz', target_type: 'worker', target_id: 'u-w16', reason: '면담 약속 시간에 두 번 연락 없이 나타나지 않았습니다.', status: 'open', resolution: '', created_at: at('2026-12-28', 8) },
  ]

  for (const s of siteRows) if (['s-2', 's-8', 's-12'].includes(s.id)) s.pay_negotiable = true
  // 확정된 지원은 확정 당시 조건을 굳혀 둔다 (lib/terms.ts 의 snapshotTerms 와 같은 형태)
  for (const a of applications) {
    const s = siteRows.find((x) => x.id === a.site_id)
    const pos = s?.positions.find((p) => p.grade === a.grade)
    a.agreed = a.stage === 'confirmed' && s ? {
      pay: pos?.pay ?? 0, pay_no_housing: pos?.pay_no_housing ?? null, benefits: s.benefits, pay_day: s.pay_day,
      work_pattern: s.work_pattern, start_date: s.start_date, end_date: s.end_date, at: a.updated_at,
    } : null
  }

  const tables: SeedTables = {
    users, contacts, worker_profiles, teams, companies, sites: siteRows, applications, offers, contracts, documents, attendance,
    site_reviews, worker_evals, courses, enrollments, orders, notifications, reports,
  }
  const auth: Record<string, { password: string; id: string }> = {}
  for (const c of contacts) auth[c.email] = { password: DEMO_PASSWORD, id: c.id }
  return { tables, auth }
}

