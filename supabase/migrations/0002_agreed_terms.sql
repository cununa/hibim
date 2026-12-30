-- 확정 당시 조건 고정 + 급여 비공개(협의) 옵션
alter table public.applications add column agreed jsonb;
alter table public.sites add column pay_negotiable boolean not null default false;

-- 확정되는 순간 서버가 현장의 현재 조건을 떠서 넣는다. 한 번 들어간 값은 관리자만 바꿀 수 있다.
create function public.applications_terms() returns trigger language plpgsql security definer set search_path = public as $$
declare s public.sites%rowtype; pos jsonb;
begin
  if tg_op = 'UPDATE' and old.agreed is not null then
    if not public.is_privileged() then new.agreed := old.agreed; end if;
    return new;
  end if;
  if new.stage = 'confirmed' then
    select * into s from public.sites where id = new.site_id;
    select p into pos from jsonb_array_elements(s.positions) p where p->>'grade' = new.grade limit 1;
    new.agreed := jsonb_build_object(
      'pay', coalesce((pos->>'pay')::numeric, 0), 'pay_no_housing', pos->'pay_no_housing', 'benefits', s.benefits,
      'pay_day', s.pay_day, 'work_pattern', s.work_pattern, 'start_date', s.start_date, 'end_date', s.end_date, 'at', now());
  elsif not public.is_privileged() then
    new.agreed := null;
  end if;
  return new;
end $$;
-- 이름순으로 applications_guard 다음에 실행된다
create trigger applications_terms before insert or update on public.applications
  for each row execute function public.applications_terms();
