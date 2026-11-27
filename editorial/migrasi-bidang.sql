-- Additive only: does not modify existing stories/opportunities or their publication snapshots.
begin;
create table if not exists public.jk_field_registry (
  id integer primary key check (id=1),
  version integer not null default 1 check (version>0),
  data jsonb not null default '{"fields":[],"aliases":[]}'::jsonb
);
insert into public.jk_field_registry (id) values (1) on conflict do nothing;
alter table public.jk_field_registry enable row level security;
revoke all on public.jk_field_registry from public, anon, authenticated;
grant select,update on public.jk_field_registry to service_role;
commit;
