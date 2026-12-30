// 준비 중인 현장. 아직 공고가 열리지 않아 지원할 수 없고, 지역·분야만 미리 보여 준다.
// 지역과 분야는 2026–2028년에 공사가 진행·예정된 곳을 기준으로 골랐다. 발주처·회사 이름은 넣지 않는다.
import type { Sector } from '@/types'

export interface UpcomingSite {
  id: string
  country: string
  region: string
  overseas: boolean
  sector: Sector
  title: string
  /** 스캔 현장이면 true — 카드에 Scan to BIM 표지를 붙인다 */
  scan?: boolean
}

const kr = (id: string, region: string, sector: Sector, title: string, scan = false): UpcomingSite =>
  ({ id, country: '대한민국', region, overseas: false, sector, title, scan })
const ov = (id: string, country: string, region: string, sector: Sector, title: string, scan = false): UpcomingSite =>
  ({ id, country, region, overseas: true, sector, title, scan })

export const UPCOMING: UpcomingSite[] = [
  // 국내
  kr('up-kr-1', '경기 용인', '반도체', '용인 반도체 클러스터 · FAB MEP BIM'),
  kr('up-kr-2', '경기 평택', '반도체', '평택 FAB 신규 라인 · 간섭검토'),
  kr('up-kr-3', '충북 청주', '반도체', '청주 패키징 공장 · 배관 BIM'),
  kr('up-kr-4', '경기 화성', '반도체', '화성 연구동 · 건축 · 구조 BIM'),
  kr('up-kr-5', '울산', '데이터센터', '울산 AI 데이터센터 · MEP BIM'),
  kr('up-kr-6', '전남 해남', '데이터센터', '해남 AI 컴퓨팅센터 · BIM 코디네이터'),
  kr('up-kr-7', '인천 송도', '플랜트', '송도 바이오 공장 · 클린룸 MEP BIM'),
  kr('up-kr-8', '전북 군산', '플랜트', '새만금 이차전지 소재 공장 · 배관 BIM'),
  kr('up-kr-9', '경북 구미', '플랜트', '구미 노후 공장 · 개선 공사 스캔', true),
  kr('up-kr-10', '경남 창원', '디지털트윈', '창원 기계 공장 · 자동화 전환 스캔', true),
  kr('up-kr-11', '경기 안산', '플랜트', '반월·시화 공장 · 증설 전 현황 스캔', true),
  kr('up-kr-12', '경기 평택', '반도체', '시공 중 현장 · 월 단위 공정 기록 스캔', true),
  // 해외
  ov('up-ov-1', '싱가포르', '우드랜즈', '반도체', '싱가포르 반도체 FAB · MEP BIM'),
  ov('up-ov-2', '싱가포르', '주롱', '데이터센터', '싱가포르 데이터센터 · MEP BIM'),
  ov('up-ov-3', '말레이시아', '조호르', '데이터센터', '조호르 데이터센터 캠퍼스 · BIM 코디네이터'),
  ov('up-ov-4', '말레이시아', '페낭', '반도체', '페낭 패키징 공장 · 배관 BIM'),
  ov('up-ov-5', '베트남', '박닌', '반도체', '박닌 패키징 공장 증설 · MEP BIM'),
  ov('up-ov-6', '베트남', '호치민', '데이터센터', '호치민 데이터센터 · MEP BIM'),
  ov('up-ov-7', '일본', '구마모토', '반도체', '구마모토 FAB · 간섭검토'),
  ov('up-ov-8', '일본', '홋카이도 치토세', '반도체', '홋카이도 FAB · MEP BIM'),
  ov('up-ov-9', '대만', '가오슝', '반도체', '가오슝 FAB · 배관 Shop Drawing'),
  ov('up-ov-10', '인도', '구자라트', '반도체', '구자라트 FAB · BIM 코디네이터'),
  ov('up-ov-11', '미국', '텍사스', '반도체', '텍사스 FAB 2단계 · MEP BIM'),
  ov('up-ov-12', '미국', '인디애나', '반도체', '인디애나 패키징 공장 · MEP BIM'),
  ov('up-ov-13', '미국', '애리조나', '반도체', '애리조나 FAB · 간섭검토'),
  ov('up-ov-14', '독일', '드레스덴', '반도체', '드레스덴 FAB · MEP BIM'),
  ov('up-ov-15', '헝가리', '데브레첸', '플랜트', '헝가리 배터리 공장 · 배관 · 전기 BIM'),
  ov('up-ov-16', '폴란드', '브로츠와프', '플랜트', '폴란드 배터리 공장 라인 전환 · 현황 스캔', true),
  ov('up-ov-17', '사우디아라비아', '주바일', '플랜트', '주바일 화학 플랜트 · 배관 3D 설계'),
  ov('up-ov-18', '아랍에미리트', '아부다비', '데이터센터', '아부다비 AI 데이터센터 · MEP BIM'),
  ov('up-ov-19', '카타르', '라스라판', '플랜트', '라스라판 가스 플랜트 · 배관 BIM'),
  ov('up-ov-20', '인도네시아', '바탐', '데이터센터', '바탐 데이터센터 · BIM 코디네이터'),
  ov('up-ov-21', '인도네시아', '카라왕', '플랜트', '카라왕 배터리 공장 · 증설 전 현황 스캔', true),
  ov('up-ov-22', '베트남', '하노이', '디지털트윈', '하노이 전자 공장 · 디지털 전환 스캔', true),
]
