# 하이빔 백엔드 (Supabase)

환경변수 `VITE_SUPABASE_URL` 과 `VITE_SUPABASE_ANON_KEY` 가 둘 다 있으면 실서버(`src/api/supabase.ts`), 없으면 데모 모드(`src/api/demo.ts`, 브라우저 저장소)로 돈다.

**반드시 하이빔 전용 새 프로젝트에 올린다.** 다른 서비스가 쓰는 기존 프로젝트에 적용하지 않는다(`public.users` 등 흔한 이름의 테이블을 만든다).

## 올리는 순서

1. Supabase 에서 새 프로젝트를 만든다(리전: Seoul).
2. **스키마 적용** — SQL Editor 에 `supabase/migrations/0001_init.sql` 전체를 붙여 실행한다. (CLI: `supabase link --project-ref <ref>` → `supabase db push`)
3. **기본 데이터** — `supabase/seed.sql` 을 실행한다. 더널리 교육 과정 6개만 들어간다. 여러 번 실행해도 된다.
4. **Auth 설정** (Authentication → Sign In / Providers, URL Configuration)
   - Email 로그인 켜기. 비밀번호 최소 6자.
   - *Confirm email*: 처음 시험할 때는 **끄면** 가입 즉시 로그인된다. 운영에서는 **켠다** — 이때 가입 화면은 "가입 확인 메일을 보냈습니다…" 안내를 보여주고, 메일의 링크를 누른 뒤 로그인한다.
   - *Site URL* 과 *Redirect URLs* 에 배포 주소(예: `https://hibim.kr`, 개발용 `http://localhost:5173`)를 넣는다. 확인 메일의 링크가 이 주소로 돌아온다.
   - 운영 전에 SMTP 를 직접 연결한다(기본 발송은 시간당 몇 통으로 제한된다).
5. **관리자 계정** — 앱에서 운영자 이메일로 일반 가입한 뒤 SQL Editor 에서:
   ```sql
   update public.users set role = 'admin'
   where id = (select id from auth.users where email = '운영자@이메일');
   ```
   관리자 역할은 가입 화면이나 API 로는 얻을 수 없다.
6. **환경변수** — Project Settings → API 의 값을 배포 환경(Vercel 등)과 로컬 `.env.local` 에 넣고 다시 빌드한다.
   ```
   VITE_SUPABASE_URL=https://<ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon(publishable) key>
   ```
   `service_role` 키는 프런트에 넣지 않는다.
7. 확인: 인력·기업으로 각각 가입 → 기업 정보 등록 → 관리자로 기업 승인 → 공고 심사 요청 → 관리자 승인 → 인력 지원 → 기업 픽.

## 구조

- 테이블 18개는 `src/types.ts` 의 `Tables` 와 이름·컬럼이 같다. 배열·중첩 값은 `jsonb`, `YYYY-MM-DD` 는 `date`, 시각은 `timestamptz`.
- `users` / `contacts` 는 가입 트리거(`handle_new_user`)가 `auth.users` 의 메타데이터(name, phone, role)로 채운다.
- 행 단위 권한은 RLS, "이 컬럼은 관리자만" 같은 규칙은 `*_guard` 트리거가 맡는다.
- RPC: `get_contact(target)` 연락처 열람, `bump_site_views(sid)` 조회수 +1. 어댑터가 알아서 부른다.
- 후기는 `site_reviews_public` 뷰로 읽는다(작성자 본인·관리자 외에는 `worker_id` 가 빈 문자열).
- 파일은 비공개 버킷 `files` 의 `<uid>/<folder>/<시각>-<이름>` 에 올리고 7일짜리 서명 URL 을 돌려준다.

## RLS 요약

| 테이블 | 읽기 | 쓰기 |
|---|---|---|
| users | 로그인 사용자 전부(이름·역할뿐) | 본인 이름. 역할·정지는 관리자 |
| contacts | 본인·관리자. 기업은 자기 회사 지원이 픽·확정인 인력, 인력은 자기 지원이 확정된 회사 담당자 | 본인 |
| worker_profiles | 본인·관리자·같은 팀. 기업은 지원·제안 관계가 있는 인력, 또는 열람권이 유효할 때 제안 받기를 켠 인력 | 본인. 확정 등급·확인 배지·검증 완료는 관리자 |
| teams | 로그인 사용자 | 리더 |
| companies | 승인된 회사는 누구나. 소유자는 자기 것 | 소유자. 승인·반려·열람권은 관리자(소유자는 재심사 요청만) |
| sites | 공개(open)는 누구나. 소유 기업, 지원·제안 당사자 | 소유 기업은 임시 저장·심사 요청·마감. 공개·반려·광고·조회수는 관리자 |
| applications | 지원자 본인, 해당 기업 | 본인: 지원·취소·다시 지원·제안 수락. 기업: 단계 변경. 한 현장에 한 번 |
| offers | 받은 인력, 보낸 기업 | 기업이 보내고 인력은 수락·거절만 |
| contracts | 당사자 | 기업이 만들고 인력은 자기 서명만. 인력 서명 뒤 조건 수정 불가 |
| documents | 당사자 | 기업이 목록 생성·승인·반려, 인력은 올리기 |
| attendance | 당사자 | 기업이 입력·정산, 인력은 확인·이의 |
| worker_evals | 평가받은 인력, 쓴 기업 | 기업 |
| site_reviews | 누구나(뷰, 작성자 가림) | 그 현장에 확정된 인력, 현장당 1건 |
| courses | 누구나 | 관리자 |
| enrollments | 본인. 프로필을 볼 수 있는 기업 | 본인 신청·취소. 수료는 관리자 |
| orders | 해당 기업 | 기업은 대기 주문 생성(금액은 서버가 정가로 계산)·취소. 결제 확인은 관리자 |
| notifications | 본인 | 로그인 사용자 누구나 보내기. 본인은 읽음 처리 |
| reports | 작성자 | 작성. 처리는 관리자 |
| storage `files` | 본인 폴더, 관리자 | 본인 폴더 |

관리자는 모든 테이블을 읽고 쓴다. 비로그인은 companies(승인)·sites(공개)·courses·site_reviews_public 만 읽는다.

정가를 바꾸면 `src/lib/format.ts` 의 `PRODUCTS` 와 SQL 함수 `product_price()` 를 같이 고친다.

## 데모와 다른 점 (화면에서 손봐야 할 곳)

데모 백엔드는 권한 검사 없이 모든 행을 돌려준다. 실서버에서는 아래 조회가 줄어든다.

- 인력 화면의 "남은 자리": 다른 사람의 확정 지원을 읽을 수 없어 항상 전체 인원으로 보인다. 현장별 확정 인원 수만 주는 뷰를 추가하고 화면이 그것을 읽게 바꿔야 한다.
- 기업 화면의 다른 회사 평가·다른 회사 지원 이력: 자기 회사 것만 보인다. 평판을 공유하려면 `worker_evals_select` 정책에 `company_linked_to_worker(worker_id)` 를 더한다(정책 결정 필요).
- 기업이 올린 서류·이력서 파일을 상대방이 여는 기능은 없다. 지금은 파일 이름만 저장한다.

## 아직 없는 것과 붙일 지점

| 기능 | 붙일 지점 |
|---|---|
| 카카오 로그인 | Supabase Auth 의 Kakao provider 를 켜고 `api.auth` 에 `signInWithOAuth` 를 추가. 가입 트리거가 role 을 모르면 worker 로 만들므로, 첫 로그인 때 역할을 고르는 화면이 필요 |
| 휴대폰 본인 인증 | 인증 업체(PASS·KCP 등) 결과를 Edge Function 이 검증하고 `worker_profiles.badges` 의 본인 확인 배지를 붙인다(배지 확정은 서버 권한으로만 가능) |
| 알림톡 | `notifications` insert 에 Database Webhook → Edge Function → 알림톡 발송 업체 API. 수신 번호는 함수가 `contacts` 에서 읽는다 |
| PG 결제 | 지금은 계좌 입금 후 관리자가 `orders` 를 paid 로 바꾼다. PG 를 붙이면 결제 승인 웹훅을 받는 Edge Function 이 `orders`·`sites.ad_*`·`companies.talent_pass_until` 을 service_role 로 갱신 |
| 이메일 발송(심사 결과 등) | 알림톡과 같은 웹훅 경로 |
| 정지 계정 차단 | 지금은 로그인 때만 막는다. 강제하려면 RLS 도우미에 `status = 'active'` 조건을 더한다 |

## 검증한 것

마이그레이션과 seed.sql 은 PGlite(브라우저용 Postgres)에 `auth`·`storage` 스텁을 두고 적용했고, 역할을 바꿔 가며 RLS·트리거 101개 항목을 시험했다. 실제 Supabase 프로젝트에는 적용한 적이 없다 — 처음 올릴 때 위 7번 순서로 한 번 확인한다.
