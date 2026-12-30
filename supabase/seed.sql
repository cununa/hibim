-- 하이빔 기본 데이터: 더널리 교육 과정 6개.
-- 인증 사용자가 필요한 데이터(기업·현장·지원 등)는 넣지 않는다. 마이그레이션 적용 뒤 SQL Editor 에서 한 번 실행한다.

insert into public.courses (id, title, provider, format, duration, price, skills, next_date, seats, summary, external_url, status) values
  ('00000000-0000-4000-8000-000000000001', '3D 스캐닝 & Scan-to-BIM', '더널리', '오프라인', '2일', 320000, '["InfiPoints","ReCap"]', '2027-01-23', 12,
   '스캐너 운용, 점군 정합, InfiPoints 로 배관·구조 자동 추출 후 Revit 모델로 넘기기까지.', 'https://thenulli.com', 'open'),
  ('00000000-0000-4000-8000-000000000002', 'Scan to Automation (자동 설계)', '더널리', '혼합', '3일', 450000, '["InfiPoints","Dynamo"]', '2027-02-06', 10,
   '스캔 데이터에서 자동 모델링·자동 도면화로 이어지는 작업 흐름을 Dynamo 스크립트로 직접 만들어 봅니다.', 'https://thenulli.com', 'open'),
  ('00000000-0000-4000-8000-000000000003', 'Navisworks 간섭검토 실무', '더널리', '오프라인', '1일', 150000, '["Navisworks"]', '2027-01-16', 20,
   '통합 모델 구성부터 Clash Detective 규칙, 간섭 리포트 작성과 조정 회의 운영까지.', 'https://thenulli.com', 'open'),
  ('00000000-0000-4000-8000-000000000004', 'ON-air 7일 온라인 과정', '더널리', '온라인', '7일', 99000, '["Revit","Navisworks"]', '2027-01-11', 100,
   '퇴근 후 하루 1시간. Revit 기본 모델링과 Navisworks 검토를 7일 동안 실시간 온라인으로 배웁니다.', 'https://thenulli.com', 'open'),
  ('00000000-0000-4000-8000-000000000005', '현장 투입 전 Revit 집중 과정(1주)', '더널리', '오프라인', '5일', 390000, '["Revit"]', '2027-01-18', 16,
   '현장 템플릿·패밀리·공유 좌표·워크셋 등 투입 첫 주에 바로 쓰는 내용만 모았습니다.', 'https://thenulli.com', 'open'),
  ('00000000-0000-4000-8000-000000000006', 'MEP 공종 BIM 기초', '더널리', '혼합', '3일', 240000, '["Revit","AutoCAD"]', '2027-02-01', 20,
   '배관·덕트·전기 트레이의 도면 읽기와 Revit MEP 모델링 기초. 설비 비전공자도 들을 수 있습니다.', 'https://thenulli.com', 'open')
on conflict (id) do nothing;

-- ───────── 관리자 계정 승격 ─────────
-- 1) 앱에서 운영자 이메일로 일반 회원가입을 한다(인력으로 가입해도 된다).
-- 2) SQL Editor 에서 아래를 실행한다. admin 역할은 가입 화면이나 API 로는 얻을 수 없다.
--
--   update public.users set role = 'admin'
--   where id = (select id from auth.users where email = '운영자@이메일');
