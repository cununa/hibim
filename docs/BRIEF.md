# 하이빔(HiBIM) 개발 브리프 — 모든 담당 공통

## 제품
BIM 인력과 반도체·건설 현장을 잇는 한국어 채용 포털. "사람인의 지원·광고 구조 + 숙박 앱의 방 고르기 화면 + 파견 현장 운영 노하우".
현장(공고) 하나가 숙박 앱의 방 하나처럼 카드로 보인다: 급여, 남은 자리, 숙소·식사·차량·항공·PC 같은 지원 조건 표지.
인력은 한 번 눌러 지원, 기업은 보드에서 바로 픽. 원칙은 "쉽고, 간편하게, 빠르게". 모바일 우선.

세 사용자: 인력(worker) · 기업(company, 경로 `/biz/*`) · 운영자(admin, 경로 `/admin/*`).

## 기술과 규칙 (반드시 지킬 것)
- Vite + React 18 + TypeScript + react-router-dom 6. 작업 폴더 `/home/user/hibim`.
- 먼저 읽을 파일: `src/types.ts`(도메인 타입·테이블 맵), `src/api/types.ts`(Api 인터페이스), `src/ui/index.tsx`(공용 부품), `src/styles/app.css`(토큰·클래스), `src/lib/*.ts(x)`(grade, fit, format, notify, auth, useQuery), `src/App.tsx`(틀).
- 데이터는 전부 `import { api } from '@/api'` 의 `api.db.list/get/insert/update/remove`, `api.auth`, `api.contact`, `api.files` 로만. localStorage 직접 사용 금지. 조인이 필요하면 여러 테이블을 읽어 화면에서 합친다(데이터 규모 작음).
- 다른 사용자에게 알릴 일(지원, 단계 변경, 제안, 승인 등)은 `notify(userId, title, body, link)` 호출.
- 등급·경력 계산은 `lib/grade.ts`, 적합도는 `lib/fit.ts`, 금액·날짜·상품가격은 `lib/format.ts` 를 쓴다. 같은 계산을 새로 만들지 말 것.
- 스타일: `app.css` 의 토큰(CSS 변수)과 클래스, `ui` 부품을 쓴다. 영역 전용 스타일이 꼭 필요하면 자기 폴더에 `*.css` 를 두고 클래스에 영역 접두어(`w-`, `b-`, `a-`)를 붙인다. 새 색을 하드코딩하지 말고 토큰을 쓴다. 이모지를 아이콘으로 쓰지 않는다.
- **자기 폴더만 수정한다.** 공용 파일(`src/types.ts`, `src/api/types.ts`, `src/ui`, `src/lib`, `src/styles`, `src/App.tsx`, `package.json`)은 수정 금지. 꼭 필요한 변경은 하지 말고 최종 보고에 "공용 변경 요청"으로 적는다. 새 npm 패키지 추가 금지.
- 여러 담당이 같은 폴더에서 동시에 작업한다. `git` 명령(add/commit/checkout/stash 등)을 쓰지 않는다. 다른 담당 폴더의 타입 오류는 무시하고 자기 폴더 오류만 고친다: `npx tsc --noEmit 2>&1 | grep "src/<내폴더>/"`.
- 문구: 한국어, 짧고 직접적으로. 버튼은 일어나는 일을 그대로("바로 지원", "픽하기"). 오류 문구는 무엇이 잘못됐고 어떻게 고치는지. 금액은 만원 단위 월급(`pay()`), 결제 금액은 원(`won()`).
- 모든 화면은 로딩·빈 상태·오류 상태를 갖춘다(`Loading`, `Empty`, `ErrorBox`). 폼 입력에는 `id` 를 준다.
- 개인정보: 인력의 전화·이메일은 `contacts` 에 따로 있고 `api.contact.get()` 이 권한 없으면 null 을 준다. 기업 화면에서 픽 전에는 이름을 `maskName()` 으로 가리고 연락처를 보여주지 않는다. 주민등록번호는 어디서도 받지 않는다.
- 법적 표현: 현장 계약 형태는 "기술용역" 또는 "근로계약(직접 고용)". "파견"이라는 말을 화면에 쓰지 않는다.
- 발주처 키워드(삼성, SK 등)는 "삼성 현장 경험"처럼 경력 사실 표시로만. 로고·제휴처럼 보이게 하지 않는다.

## 데모 계정 (비밀번호 공통 `hibim1234`)
`worker@hibim.kr`(인력) · `biz@hibim.kr`(기업) · `admin@hibim.kr`(운영자). 데모 백엔드는 `src/api/demo.ts`, 시드는 `src/api/seed.ts`(백엔드 담당이 풍부한 데이터로 교체 중 — 형태는 같다).

## 확인 방법
- 타입: 위 grep 명령.
- 화면: 자기 포트로 `npx vite --port <포트> --strictPort` 를 백그라운드로 띄우고 Playwright(`require('playwright')`, 사전 설치됨, `chromium.launch()` 옵션 없이)로 핵심 흐름을 한 번 돌려 본다. 모바일(390×844)과 PC(1280×800) 각각 스크린샷 1~2장만 보고 깨진 곳을 고친다. 끝나면 띄운 서버는 자기가 띄운 프로세스 id 로만 종료한다.
- 스크립트·스크린샷은 `/tmp/claude-0/s/308946313319/scratchpad/<내이름>/` 에 둔다.

## 최종 보고 형식
1) 만든 화면과 경로 목록 2) 직접 돌려 본 흐름과 결과(안 돌려 본 것은 그렇다고) 3) 미완성·알려진 문제 4) 공용 변경 요청.
