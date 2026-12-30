-- 하이빔(HiBIM) 초기 스키마 · RLS · 트리거 · 저장소 정책
-- 테이블과 컬럼명은 src/types.ts 의 Tables 와 1:1. 중첩 값·배열은 jsonb.
-- 새 Supabase 프로젝트의 SQL Editor(또는 `supabase db push`)로 한 번 적용한다.

-- ═════════════════════════ 1. 테이블 ═════════════════════════

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'worker' check (role in ('worker', 'company', 'admin')),
  name text not null default '',
  status text not null default 'active' check (status in ('active', 'blocked')),
  created_at timestamptz not null default now()
);

-- 연락처는 따로 둔다. 본인·관리자, 픽 이후의 기업만 읽는다.
create table public.contacts (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text not null default '',
  email text not null default ''
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  leader_id uuid not null references public.users (id) on delete cascade,
  name text not null default '',
  member_ids jsonb not null default '[]',
  intro text not null default '',
  created_at timestamptz not null default now()
);

create table public.worker_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  headline text not null default '',
  birth_year integer,
  region text not null default '',
  trades jsonb not null default '[]',
  sectors jsonb not null default '[]',
  tools jsonb not null default '[]',
  careers jsonb not null default '[]',
  education text not null default '',
  certs jsonb not null default '[]',
  available_from date,
  current_site_ends date,
  overseas_ok boolean not null default false,
  want_housing boolean not null default false,
  desired_pay integer,
  intro text not null default '',
  resume_file text,
  portfolio_url text,
  badges jsonb not null default '[]',
  verify_status text not null default 'none' check (verify_status in ('none', 'requested', 'verified')),
  admin_grade text check (admin_grade in ('초급', '중급', '고급', '특급')),
  open_to_offers boolean not null default true,
  team_id uuid references public.teams (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users (id) on delete cascade,
  name text not null default '',
  biz_no text not null default '',
  kind text not null default '기타' check (kind in ('시공사', '설계사', '협력사', '엔지니어링', '기타')),
  manager_name text not null default '',
  intro text not null default '',
  verified text not null default 'pending' check (verified in ('pending', 'approved', 'rejected')),
  reject_reason text,
  talent_pass_until date,
  created_at timestamptz not null default now()
);

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  title text not null default '',
  sector text not null default '기타',
  trades jsonb not null default '[]',
  tools jsonb not null default '[]',
  client_tag text not null default '',
  preferred_clients jsonb not null default '[]',
  country text not null default '대한민국',
  region text not null default '',
  overseas boolean not null default false,
  start_date date not null,
  end_date date not null,
  work_pattern text not null default '',
  positions jsonb not null default '[]',
  benefits jsonb not null default '{}',
  pay_day text not null default '',
  description text not null default '',
  required_docs jsonb not null default '[]',
  required_course_ids jsonb not null default '[]',
  deadline date not null,
  status text not null default 'draft' check (status in ('draft', 'review', 'open', 'closed', 'rejected')),
  reject_reason text,
  ad_tier text not null default 'none' check (ad_tier in ('none', 'badge', 'top', 'banner')),
  ad_until date,
  views integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  grade text not null check (grade in ('초급', '중급', '고급', '특급')),
  stage text not null default 'applied' check (stage in ('applied', 'reviewing', 'picked', 'confirmed', 'rejected', 'withdrawn')),
  fit integer not null default 0 check (fit between 0 and 100),
  message text not null default '',
  team_id uuid references public.teams (id) on delete set null,
  history jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site_id, worker_id) -- 같은 현장 중복 지원 방지 (다시 지원은 기존 행을 고친다)
);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  message text not null default '',
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  site_id uuid not null references public.sites (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  kind text not null default '기술용역' check (kind in ('기술용역', '근로계약')),
  pay integer not null default 0,
  start_date date not null,
  end_date date not null,
  terms text not null default '',
  company_signed_at timestamptz,
  worker_signed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null default '',
  status text not null default 'missing' check (status in ('missing', 'uploaded', 'approved', 'rejected')),
  file_name text,
  updated_at timestamptz not null default now()
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  site_id uuid not null references public.sites (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  work_days numeric not null default 0,
  total_days numeric not null default 0,
  monthly_pay integer not null default 0,
  status text not null default 'submitted' check (status in ('submitted', 'worker_ok', 'disputed', 'settled')),
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (application_id, month)
);

create table public.site_reviews (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  text text not null default '',
  created_at timestamptz not null default now(),
  unique (site_id, worker_id)
);

create table public.worker_evals (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  score smallint not null check (score between 1 and 5),
  rehire boolean not null default false,
  comment text not null default '',
  created_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  provider text not null default '더널리',
  format text not null default '오프라인' check (format in ('오프라인', '온라인', '혼합')),
  duration text not null default '',
  price integer not null default 0,
  skills jsonb not null default '[]',
  next_date date,
  seats integer not null default 0,
  summary text not null default '',
  external_url text,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  worker_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'enrolled' check (status in ('enrolled', 'completed', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  site_id uuid references public.sites (id) on delete set null,
  product text not null check (product in ('ad_badge', 'ad_top', 'ad_banner', 'talent_pass', 'success_fee')),
  days integer not null default 0 check (days >= 0),
  amount integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  tax_invoice boolean not null default false,
  memo text not null default '',
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null default '',
  body text not null default '',
  link text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users (id) on delete cascade,
  target_type text not null check (target_type in ('site', 'company', 'worker')),
  target_id uuid not null,
  reason text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolution text not null default '',
  created_at timestamptz not null default now()
);

-- 인덱스 (FK 와 자주 쓰는 조건)
create index on public.teams (leader_id);
create index on public.worker_profiles (team_id);
create index on public.worker_profiles (open_to_offers) where open_to_offers;
create index on public.companies (owner_id);
create index on public.sites (company_id);
create index on public.sites (status, deadline);
create index on public.applications (worker_id);
create index on public.applications (company_id, stage);
create index on public.offers (worker_id);
create index on public.offers (company_id);
create index on public.offers (site_id);
create index on public.contracts (application_id);
create index on public.contracts (worker_id);
create index on public.contracts (company_id);
create index on public.documents (application_id);
create index on public.documents (worker_id);
create index on public.documents (company_id);
create index on public.attendance (worker_id);
create index on public.attendance (company_id, month);
create index on public.attendance (site_id);
create index on public.site_reviews (company_id);
create index on public.worker_evals (worker_id);
create index on public.worker_evals (company_id);
create index on public.worker_evals (application_id);
create index on public.enrollments (worker_id);
create index on public.enrollments (course_id);
create index on public.orders (company_id);
create index on public.orders (status);
create index on public.notifications (user_id, created_at desc);
create index on public.reports (reporter_id);
create index on public.reports (status);

-- ═════════════════════════ 2. 권한 도우미 ═════════════════════════
-- security definer: 정책 안에서 다른 테이블을 볼 때 RLS 재귀를 피한다.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = auth.uid() and role = 'admin' and status = 'active')
$$;

-- 관리자이거나, API 롤(anon/authenticated)이 아닌 접속(SQL Editor, service_role, definer 함수 내부)
-- security invoker 여야 current_user 가 호출자를 가리킨다.
create function public.is_privileged() returns boolean
language sql stable set search_path = public as $$
  select current_user not in ('authenticated', 'anon') or public.is_admin()
$$;

create function public.my_company_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.companies where owner_id = auth.uid()
$$;

create function public.has_talent_pass() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.companies
    where owner_id = auth.uid() and verified = 'approved' and talent_pass_until >= current_date)
$$;

-- 인재풀 열람권으로 볼 수 있는 인력인가
create function public.talent_visible(wid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_talent_pass() and exists (select 1 from public.worker_profiles where id = wid and open_to_offers)
$$;

create function public.my_team_id() returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from public.worker_profiles where id = auth.uid()
$$;

-- 내 회사에 지원했거나 내 회사가 제안을 보낸 인력인가
create function public.company_linked_to_worker(wid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.applications a join public.companies c on c.id = a.company_id
                 where a.worker_id = wid and c.owner_id = auth.uid())
      or exists (select 1 from public.offers o join public.companies c on c.id = o.company_id
                 where o.worker_id = wid and c.owner_id = auth.uid())
$$;

-- 내가 지원했거나 제안받은 현장인가 (마감된 현장도 당사자는 계속 본다)
create function public.worker_linked_to_site(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.applications where site_id = sid and worker_id = auth.uid())
      or exists (select 1 from public.offers where site_id = sid and worker_id = auth.uid())
$$;

create function public.is_confirmed_on(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.applications where site_id = sid and worker_id = auth.uid() and stage = 'confirmed')
$$;

create function public.site_company(sid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select company_id from public.sites where id = sid
$$;

-- 연락처 열람: 기업은 자기 회사 지원 건이 픽·확정인 인력, 인력은 자기 지원이 확정된 회사의 담당자
create function public.can_see_contact(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    target = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.applications a join public.companies c on c.id = a.company_id
               where a.worker_id = target and c.owner_id = auth.uid() and a.stage in ('picked', 'confirmed'))
    or exists (select 1 from public.applications a join public.companies c on c.id = a.company_id
               where a.worker_id = auth.uid() and c.owner_id = target and a.stage = 'confirmed')
  )
$$;

-- 프런트의 api.contact.get() 이 부르는 RPC. 권한이 없으면 행이 없다(null).
create function public.get_contact(target uuid) returns setof public.contacts
language sql stable security definer set search_path = public as $$
  select * from public.contacts where id = target and public.can_see_contact(target)
$$;

-- 조회수 +1 (공개된 현장만). 기업·인력은 sites.views 를 직접 고칠 수 없다.
create function public.bump_site_views(sid uuid) returns void
language sql security definer set search_path = public as $$
  update public.sites set views = views + 1 where id = sid and status = 'open'
$$;

-- ═════════════════════════ 3. 가입 트리거 ═════════════════════════
-- auth.users 에 행이 생기면 users / contacts 를 채운다. role 은 worker·company 만. admin 은 SQL 로만 승격.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := meta ->> 'role';
begin
  if r is null or r not in ('worker', 'company') then r := 'worker'; end if;
  insert into public.users (id, role, name)
    values (new.id, r, coalesce(nullif(trim(meta ->> 'name'), ''), split_part(coalesce(new.email, ''), '@', 1)))
    on conflict (id) do nothing;
  insert into public.contacts (id, phone, email)
    values (new.id, coalesce(meta ->> 'phone', ''), coalesce(new.email, ''))
    on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ═════════════════════════ 4. 컬럼 보호 트리거 ═════════════════════════
-- RLS 는 행 단위라서, "이 컬럼은 관리자만" 같은 규칙은 트리거로 막는다.
-- 조용히 되돌리는 것(광고·조회수 등 폼이 그대로 되보내는 값)과 오류를 내는 것(권한 상승 시도)을 구분했다.

create function public.deny(msg text) returns void language plpgsql as $$
begin raise exception '%', msg using errcode = '42501'; end $$;

create function public.users_guard() returns trigger language plpgsql as $$
begin
  if not public.is_privileged() and (new.role is distinct from old.role or new.status is distinct from old.status) then
    perform public.deny('역할과 계정 상태는 운영자만 바꿀 수 있습니다.');
  end if;
  return new;
end $$;
create trigger users_guard before update on public.users for each row execute function public.users_guard();

create function public.worker_profiles_guard() returns trigger language plpgsql as $$
declare
  old_badges jsonb := case when tg_op = 'UPDATE' then old.badges else '[]'::jsonb end;
begin
  new.updated_at := now();
  if public.is_privileged() then return new; end if;
  -- 운영자 확정 등급은 본인이 못 바꾼다 (폼이 되보내는 값은 무시)
  new.admin_grade := case when tg_op = 'UPDATE' then old.admin_grade else null end;
  -- 검증 완료 승격은 운영자만
  if new.verify_status = 'verified' and (tg_op = 'INSERT' or old.verify_status <> 'verified') then
    perform public.deny('경력 검증 완료 처리는 운영자만 할 수 있습니다.');
  end if;
  -- 배지: 본인은 대기(pending) 배지를 넣거나 지울 수 있지만, 확인(verified) 배지를 새로 만들 수 없다
  if exists (
    select 1 from jsonb_array_elements(coalesce(new.badges, '[]'::jsonb)) nb
    where nb ->> 'status' = 'verified'
      and not exists (select 1 from jsonb_array_elements(old_badges) ob
                      where ob ->> 'status' = 'verified' and ob ->> 'kind' = nb ->> 'kind' and ob ->> 'label' = nb ->> 'label')
  ) then
    perform public.deny('확인된 배지는 운영자만 붙일 수 있습니다.');
  end if;
  return new;
end $$;
create trigger worker_profiles_guard before insert or update on public.worker_profiles
  for each row execute function public.worker_profiles_guard();

create function public.companies_guard() returns trigger language plpgsql as $$
begin
  if public.is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.verified := 'pending'; new.reject_reason := null; new.talent_pass_until := null;
    return new;
  end if;
  new.owner_id := old.owner_id;
  new.talent_pass_until := old.talent_pass_until;
  if new.verified is distinct from old.verified then
    if new.verified <> 'pending' then perform public.deny('기업 승인·반려는 운영자만 할 수 있습니다.'); end if;
    new.reject_reason := null; -- 정보를 고쳐 다시 심사 요청
  else
    new.reject_reason := old.reject_reason;
  end if;
  return new;
end $$;
create trigger companies_guard before insert or update on public.companies
  for each row execute function public.companies_guard();

create function public.sites_guard() returns trigger language plpgsql as $$
begin
  if public.is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'review', 'closed') then
      perform public.deny('공고 공개는 운영자 승인 후에 됩니다. 임시 저장 또는 심사 요청으로 올려 주세요.');
    end if;
    new.ad_tier := 'none'; new.ad_until := null; new.views := 0; new.reject_reason := null;
    return new;
  end if;
  new.company_id := old.company_id;
  new.ad_tier := old.ad_tier; new.ad_until := old.ad_until; new.views := old.views;
  if new.status is distinct from old.status then
    if new.status not in ('draft', 'review', 'closed') then
      perform public.deny('공고 공개·반려는 운영자만 할 수 있습니다.');
    end if;
    if new.status = 'review' then new.reject_reason := null; else new.reject_reason := old.reject_reason; end if;
  else
    new.reject_reason := old.reject_reason;
  end if;
  return new;
end $$;
create trigger sites_guard before insert or update on public.sites
  for each row execute function public.sites_guard();

create function public.applications_guard() returns trigger language plpgsql as $$
declare
  s_company uuid; s_status text; has_offer boolean;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    select company_id, status into s_company, s_status from public.sites where id = new.site_id;
    if s_company is null then perform public.deny('지원할 수 없는 현장입니다.'); end if;
    new.company_id := s_company; -- 현장의 회사와 항상 같게
    if public.is_privileged() then return new; end if;
    if s_status <> 'open' then perform public.deny('모집 중인 현장에만 지원할 수 있습니다.'); end if;
    if new.stage = 'reviewing' then -- 제안 수락으로 바로 검토 단계에 들어가는 경우
      select exists (select 1 from public.offers where site_id = new.site_id and worker_id = auth.uid()) into has_offer;
      if not has_offer then perform public.deny('받은 제안이 없는 현장입니다.'); end if;
    elsif new.stage <> 'applied' then
      perform public.deny('지원은 "새 지원" 단계로만 만들 수 있습니다.');
    end if;
    return new;
  end if;

  if public.is_privileged() then return new; end if;
  new.site_id := old.site_id; new.company_id := old.company_id; new.worker_id := old.worker_id; new.created_at := old.created_at;
  if auth.uid() = old.worker_id then
    -- 인력: 취소, 취소·새 지원 상태에서 다시 지원, 제안 수락(검토 중)만
    if new.stage is distinct from old.stage then
      if new.stage = 'withdrawn' then
        null;
      elsif old.stage in ('withdrawn', 'applied') and new.stage = 'applied' then
        null;
      elsif old.stage in ('withdrawn', 'applied') and new.stage = 'reviewing' then
        select exists (select 1 from public.offers where site_id = old.site_id and worker_id = auth.uid()) into has_offer;
        if not has_offer then perform public.deny('받은 제안이 없는 현장입니다.'); end if;
      else
        perform public.deny('지원 단계는 기업이 바꿉니다. 인력은 지원 취소만 할 수 있습니다.');
      end if;
    end if;
  else
    -- 기업: 단계와 이력만
    if new.stage = 'withdrawn' and old.stage <> 'withdrawn' then
      perform public.deny('지원 취소는 지원자 본인만 할 수 있습니다.');
    end if;
    new.grade := old.grade; new.fit := old.fit; new.message := old.message; new.team_id := old.team_id;
  end if;
  return new;
end $$;
create trigger applications_guard before insert or update on public.applications
  for each row execute function public.applications_guard();

create function public.offers_guard() returns trigger language plpgsql as $$
begin
  if public.is_privileged() then return new; end if;
  new.site_id := old.site_id; new.company_id := old.company_id; new.worker_id := old.worker_id; new.created_at := old.created_at;
  if auth.uid() = old.worker_id then new.message := old.message; end if; -- 인력은 수락·거절만
  return new;
end $$;
create trigger offers_guard before update on public.offers for each row execute function public.offers_guard();

create function public.contracts_guard() returns trigger language plpgsql as $$
declare signed timestamptz;
begin
  if public.is_privileged() then return new; end if;
  if tg_op = 'INSERT' then new.worker_signed_at := null; return new; end if;
  if auth.uid() = old.worker_id then -- 인력은 자기 서명만
    signed := new.worker_signed_at;
    new := old;
    new.worker_signed_at := signed;
  else -- 기업은 인력 서명을 못 건드리고, 인력이 서명한 뒤에는 조건을 못 바꾼다
    new.worker_signed_at := old.worker_signed_at;
    new.application_id := old.application_id; new.site_id := old.site_id; new.company_id := old.company_id; new.worker_id := old.worker_id;
    if old.worker_signed_at is not null and (new.pay, new.start_date, new.end_date, new.terms, new.kind)
        is distinct from (old.pay, old.start_date, old.end_date, old.terms, old.kind) then
      perform public.deny('인력이 서명한 계약서는 고칠 수 없습니다. 새 계약서를 만들어 주세요.');
    end if;
  end if;
  return new;
end $$;
create trigger contracts_guard before insert or update on public.contracts
  for each row execute function public.contracts_guard();

create function public.documents_guard() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' or public.is_privileged() then return new; end if;
  new.application_id := old.application_id; new.worker_id := old.worker_id; new.company_id := old.company_id;
  if auth.uid() = old.worker_id then
    new.name := old.name;
    if new.status is distinct from old.status and new.status in ('approved', 'rejected') then
      perform public.deny('서류 승인·반려는 기업이 합니다.');
    end if;
  end if;
  return new;
end $$;
create trigger documents_guard before insert or update on public.documents
  for each row execute function public.documents_guard();

create function public.attendance_guard() returns trigger language plpgsql as $$
declare st text; nt text;
begin
  if public.is_privileged() then return new; end if;
  if auth.uid() = old.worker_id then -- 인력은 확인·이의와 메모만
    st := new.status; nt := new.note;
    if st is distinct from old.status and st not in ('worker_ok', 'disputed') then
      perform public.deny('출역 내역은 확인 또는 이의 제기만 할 수 있습니다.');
    end if;
    if old.status = 'settled' and st is distinct from old.status then
      perform public.deny('정산이 끝난 달은 바꿀 수 없습니다.');
    end if;
    new := old; new.status := st; new.note := nt;
  else
    new.application_id := old.application_id; new.site_id := old.site_id; new.company_id := old.company_id; new.worker_id := old.worker_id;
  end if;
  return new;
end $$;
create trigger attendance_guard before update on public.attendance for each row execute function public.attendance_guard();

create function public.enrollments_guard() returns trigger language plpgsql as $$
begin
  if public.is_privileged() then return new; end if;
  if tg_op = 'INSERT' then new.status := 'enrolled'; new.completed_at := null; return new; end if;
  new.course_id := old.course_id; new.worker_id := old.worker_id; new.completed_at := old.completed_at;
  if new.status is distinct from old.status and (new.status = 'completed' or old.status = 'completed') then
    perform public.deny('수료 처리는 운영자가 합니다.');
  end if;
  return new;
end $$;
create trigger enrollments_guard before insert or update on public.enrollments
  for each row execute function public.enrollments_guard();

-- 정가는 src/lib/format.ts 의 PRODUCTS 와 같게 유지한다.
create function public.product_price(kind text, days integer) returns integer language sql immutable as $$
  select case kind when 'ad_badge' then 10000 * days when 'ad_top' then 30000 * days when 'ad_banner' then 70000 * days
                   when 'talent_pass' then 300000 else 0 end
$$;

create function public.orders_guard() returns trigger language plpgsql as $$
begin
  if public.is_privileged() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.paid_at := null; new.amount := public.product_price(new.product, new.days);
    return new;
  end if;
  -- 기업은 대기 중인 주문의 취소와 메모·세금계산서 여부만
  if new.status is distinct from old.status and not (old.status = 'pending' and new.status = 'cancelled') then
    perform public.deny('결제 확인은 운영자가 합니다. 기업은 대기 중인 주문만 취소할 수 있습니다.');
  end if;
  new.company_id := old.company_id; new.site_id := old.site_id; new.product := old.product; new.days := old.days;
  new.amount := old.amount; new.paid_at := old.paid_at; new.created_at := old.created_at;
  return new;
end $$;
create trigger orders_guard before insert or update on public.orders
  for each row execute function public.orders_guard();

create function public.notifications_guard() returns trigger language plpgsql as $$
declare r boolean;
begin
  if public.is_privileged() then return new; end if;
  r := new.read; new := old; new.read := r; -- 읽음 처리만
  return new;
end $$;
create trigger notifications_guard before update on public.notifications
  for each row execute function public.notifications_guard();

create function public.reports_guard() returns trigger language plpgsql as $$
begin
  if not public.is_privileged() then new.status := 'open'; new.resolution := ''; end if;
  return new;
end $$;
create trigger reports_guard before insert on public.reports for each row execute function public.reports_guard();

-- ═════════════════════════ 5. RLS ═════════════════════════

alter table public.users enable row level security;
alter table public.contacts enable row level security;
alter table public.worker_profiles enable row level security;
alter table public.teams enable row level security;
alter table public.companies enable row level security;
alter table public.sites enable row level security;
alter table public.applications enable row level security;
alter table public.offers enable row level security;
alter table public.contracts enable row level security;
alter table public.documents enable row level security;
alter table public.attendance enable row level security;
alter table public.site_reviews enable row level security;
alter table public.worker_evals enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.orders enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;

-- users: 로그인 사용자는 전부 읽기(이름·역할뿐). 본인 수정(역할·상태는 트리거가 막음). 관리자 전부.
create policy users_select on public.users for select to authenticated using (true);
create policy users_update on public.users for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy users_admin_delete on public.users for delete to authenticated using (public.is_admin());

-- contacts
create policy contacts_select on public.contacts for select to authenticated using (public.can_see_contact(id));
create policy contacts_insert on public.contacts for insert to authenticated with check (id = auth.uid() or public.is_admin());
create policy contacts_update on public.contacts for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- worker_profiles
create policy worker_profiles_select on public.worker_profiles for select to authenticated using (
  id = auth.uid()
  or public.is_admin()
  or public.company_linked_to_worker(id)                    -- 내 회사에 지원했거나 제안을 받은 인력
  or (open_to_offers and public.has_talent_pass())          -- 인재풀 열람권
  or (team_id is not null and team_id = public.my_team_id()) -- 같은 팀
);
create policy worker_profiles_insert on public.worker_profiles for insert to authenticated with check (id = auth.uid() or public.is_admin());
create policy worker_profiles_update on public.worker_profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
create policy worker_profiles_delete on public.worker_profiles for delete to authenticated using (public.is_admin());

-- teams
create policy teams_select on public.teams for select to authenticated using (true);
create policy teams_insert on public.teams for insert to authenticated with check (leader_id = auth.uid() or public.is_admin());
create policy teams_update on public.teams for update to authenticated
  using (leader_id = auth.uid() or public.is_admin()) with check (leader_id = auth.uid() or public.is_admin());
create policy teams_delete on public.teams for delete to authenticated using (leader_id = auth.uid() or public.is_admin());

-- companies: 승인된 회사는 누구나. 소유자는 자기 것. (verified·talent_pass_until 은 트리거)
create policy companies_select on public.companies for select to anon, authenticated
  using (verified = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy companies_insert on public.companies for insert to authenticated with check (owner_id = auth.uid() or public.is_admin());
create policy companies_update on public.companies for update to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy companies_delete on public.companies for delete to authenticated using (public.is_admin());

-- sites: 공개(open)는 누구나. 소유 기업은 자기 것 전부. 지원·제안 당사자는 마감 뒤에도 읽기.
create policy sites_select on public.sites for select to anon, authenticated using (
  status = 'open'
  or company_id in (select public.my_company_ids())
  or public.is_admin()
  or public.worker_linked_to_site(id)
);
create policy sites_insert on public.sites for insert to authenticated
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy sites_update on public.sites for update to authenticated
  using (company_id in (select public.my_company_ids()) or public.is_admin())
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy sites_delete on public.sites for delete to authenticated
  using ((company_id in (select public.my_company_ids()) and status = 'draft') or public.is_admin());

-- applications
create policy applications_select on public.applications for select to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy applications_insert on public.applications for insert to authenticated
  with check (worker_id = auth.uid() or public.is_admin());
create policy applications_update on public.applications for update to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin())
  with check (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy applications_delete on public.applications for delete to authenticated using (public.is_admin());

-- offers: 기업이 보내고, 인력이 수락·거절
create policy offers_select on public.offers for select to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy offers_insert on public.offers for insert to authenticated
  with check ((company_id in (select public.my_company_ids()) and company_id = public.site_company(site_id)) or public.is_admin());
create policy offers_update on public.offers for update to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin())
  with check (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy offers_delete on public.offers for delete to authenticated
  using (company_id in (select public.my_company_ids()) or public.is_admin());

-- contracts / documents / attendance: 당사자(해당 인력·해당 기업)와 관리자. 만드는 쪽은 기업.
create policy contracts_select on public.contracts for select to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy contracts_insert on public.contracts for insert to authenticated
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy contracts_update on public.contracts for update to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin())
  with check (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy contracts_delete on public.contracts for delete to authenticated
  using ((company_id in (select public.my_company_ids()) and worker_signed_at is null) or public.is_admin());

create policy documents_select on public.documents for select to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy documents_insert on public.documents for insert to authenticated
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy documents_update on public.documents for update to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin())
  with check (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy documents_delete on public.documents for delete to authenticated
  using (company_id in (select public.my_company_ids()) or public.is_admin());

create policy attendance_select on public.attendance for select to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy attendance_insert on public.attendance for insert to authenticated
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy attendance_update on public.attendance for update to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin())
  with check (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy attendance_delete on public.attendance for delete to authenticated
  using ((company_id in (select public.my_company_ids()) and status <> 'settled') or public.is_admin());

-- worker_evals: 기업이 쓰고, 평가받은 인력이 읽는다
create policy worker_evals_select on public.worker_evals for select to authenticated
  using (worker_id = auth.uid() or company_id in (select public.my_company_ids()) or public.is_admin());
create policy worker_evals_insert on public.worker_evals for insert to authenticated
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy worker_evals_update on public.worker_evals for update to authenticated
  using (company_id in (select public.my_company_ids()) or public.is_admin())
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy worker_evals_delete on public.worker_evals for delete to authenticated
  using (company_id in (select public.my_company_ids()) or public.is_admin());

-- site_reviews: 원본 테이블은 작성자·관리자만. 공개 열람은 worker_id 를 가린 뷰 site_reviews_public 으로.
create policy site_reviews_select on public.site_reviews for select to authenticated
  using (worker_id = auth.uid() or public.is_admin());
create policy site_reviews_insert on public.site_reviews for insert to authenticated with check (
  public.is_admin()
  or (worker_id = auth.uid() and public.is_confirmed_on(site_id) and company_id = public.site_company(site_id))
);
create policy site_reviews_update on public.site_reviews for update to authenticated
  using (worker_id = auth.uid() or public.is_admin()) with check (worker_id = auth.uid() or public.is_admin());
create policy site_reviews_delete on public.site_reviews for delete to authenticated
  using (worker_id = auth.uid() or public.is_admin());

-- 누구나 읽는 후기. 작성자 본인과 관리자에게만 worker_id 가 보이고 나머지는 빈 문자열.
-- (뷰는 소유자 권한으로 원본을 읽는다 — 의도한 동작이다. security_invoker 로 바꾸지 말 것)
create view public.site_reviews_public as
  select id, site_id, company_id,
         case when worker_id = auth.uid() or public.is_admin() then worker_id::text else '' end as worker_id,
         rating, text, created_at
  from public.site_reviews;

-- courses: 누구나 읽기, 관리자 쓰기
create policy courses_select on public.courses for select to anon, authenticated using (true);
create policy courses_insert on public.courses for insert to authenticated with check (public.is_admin());
create policy courses_update on public.courses for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy courses_delete on public.courses for delete to authenticated using (public.is_admin());

-- enrollments: 본인·관리자. 프로필을 볼 수 있는 기업(지원·제안 관계, 인재풀 열람권)은 적합도 계산을 위해 읽기만.
-- (수료 처리는 트리거가 관리자만 허용)
create policy enrollments_select on public.enrollments for select to authenticated
  using (worker_id = auth.uid() or public.is_admin() or public.company_linked_to_worker(worker_id) or public.talent_visible(worker_id));
create policy enrollments_insert on public.enrollments for insert to authenticated with check (worker_id = auth.uid() or public.is_admin());
create policy enrollments_update on public.enrollments for update to authenticated
  using (worker_id = auth.uid() or public.is_admin()) with check (worker_id = auth.uid() or public.is_admin());
create policy enrollments_delete on public.enrollments for delete to authenticated using (public.is_admin());

-- orders: 해당 기업 읽기·생성(대기)·취소, 관리자 전부
create policy orders_select on public.orders for select to authenticated
  using (company_id in (select public.my_company_ids()) or public.is_admin());
create policy orders_insert on public.orders for insert to authenticated
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy orders_update on public.orders for update to authenticated
  using (company_id in (select public.my_company_ids()) or public.is_admin())
  with check (company_id in (select public.my_company_ids()) or public.is_admin());
create policy orders_delete on public.orders for delete to authenticated using (public.is_admin());

-- notifications: 본인 읽기·읽음 처리·삭제. 보내기는 로그인 사용자 누구나(다른 사람에게 알림).
create policy notifications_select on public.notifications for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy notifications_insert on public.notifications for insert to authenticated with check (auth.uid() is not null);
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- reports: 작성자 본인·관리자
create policy reports_select on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid());
create policy reports_update on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy reports_delete on public.reports for delete to authenticated using (public.is_admin());

-- ═════════════════════════ 6. 테이블 권한 ═════════════════════════
-- 비로그인(anon)은 공개 자료만. 나머지는 RLS 가 거른다.
revoke all on
  public.users, public.contacts, public.worker_profiles, public.teams, public.companies, public.sites, public.applications,
  public.offers, public.contracts, public.documents, public.attendance, public.site_reviews, public.worker_evals,
  public.courses, public.enrollments, public.orders, public.notifications, public.reports, public.site_reviews_public
  from anon, authenticated;
grant select on public.companies, public.sites, public.courses, public.site_reviews_public to anon;
grant select, insert, update, delete on
  public.users, public.contacts, public.worker_profiles, public.teams, public.companies, public.sites, public.applications,
  public.offers, public.contracts, public.documents, public.attendance, public.site_reviews, public.worker_evals,
  public.courses, public.enrollments, public.orders, public.notifications, public.reports
  to authenticated;
grant select on public.site_reviews_public to authenticated;
grant execute on function public.get_contact(uuid) to authenticated;
revoke execute on function public.get_contact(uuid) from anon, public;
grant execute on function public.bump_site_views(uuid) to anon, authenticated;

-- ═════════════════════════ 7. 파일 저장소 ═════════════════════════
-- 비공개 버킷 files. 경로는 <uid>/<folder>/<timestamp>-<name>. 본인 폴더만 올리고 읽는다. 관리자는 전부 읽기.
insert into storage.buckets (id, name, public) values ('files', 'files', false) on conflict (id) do nothing;

create policy files_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy files_select_own on storage.objects for select to authenticated
  using (bucket_id = 'files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy files_update_own on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy files_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'files' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
