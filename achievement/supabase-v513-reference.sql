-- V5.1.3: additive, transactional, safe to run again. Run before deploying V5.1.3.
begin;
-- Block inserts during backfill; no deletion of existing submissions or attachments.
lock table public.jk_achievement_submissions in access exclusive mode;
alter table public.jk_achievement_submissions add column if not exists reference_code text;
create unique index if not exists jk_achievement_reference_unique on public.jk_achievement_submissions(reference_code);
-- The UUID supplies random bytes. Avoid its version and variant bytes (6 and 8).
create or replace function public.jk_achievement_new_reference() returns text
language plpgsql volatile set search_path=pg_catalog,public as $$
declare alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea; raw text; candidate text; i integer; attempts integer;
begin
  -- Serialize allocators until commit, including concurrent legacy RPC inserts.
  perform pg_advisory_xact_lock(hashtextextended('jk-achievement-reference-v513',0));
  for attempts in 1..100 loop
    b := decode(replace(gen_random_uuid()::text,'-',''),'hex');
    raw := '';
    foreach i in array array[0,1,2,3,4,5,9,10] loop
      raw := raw || substr(alphabet, (get_byte(b,i) % length(alphabet))+1, 1);
    end loop;
    candidate := 'JP-' || substr(raw,1,4) || '-' || substr(raw,5,4);
    if not exists(select 1 from public.jk_achievement_submissions where reference_code=candidate) then
      return candidate;
    end if;
  end loop;
  raise exception 'Unable to allocate achievement reference';
end $$;
revoke all on function public.jk_achievement_new_reference() from public,anon,authenticated;
grant execute on function public.jk_achievement_new_reference() to service_role;
-- Allocate one-by-one to ensure each previous reference is visible to the allocator.
do $$ declare r record; begin
  for r in select id from public.jk_achievement_submissions where reference_code is null order by id loop
    update public.jk_achievement_submissions set reference_code=public.jk_achievement_new_reference() where id=r.id;
  end loop;
end $$;
alter table public.jk_achievement_submissions alter column reference_code set default public.jk_achievement_new_reference();
alter table public.jk_achievement_submissions alter column reference_code set not null;
alter table public.jk_achievement_submissions drop constraint if exists jk_achievement_reference_format;
alter table public.jk_achievement_submissions add constraint jk_achievement_reference_format check(reference_code ~ '^JP-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$');
notify pgrst, 'reload schema';
commit;
