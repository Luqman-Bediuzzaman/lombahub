-- Additive, independent monitoring schema. Run once in SQL editor before activation.
begin;
create table if not exists public.jk_monitor_settings(id integer primary key check(id=1),enabled boolean not null default false,revision integer not null default 0);
insert into public.jk_monitor_settings(id) values(1) on conflict do nothing;
create table if not exists public.jk_monitor_events(
 id text primary key check(id ~ '^[a-f0-9]{64}$'),visitor text not null check(visitor ~ '^[a-f0-9]{64}$'),session text not null check(session ~ '^[a-f0-9]{64}$'),
 kind text not null check(kind in ('page','search','no_results','filter','profile_saved','saved_add','compare_add','registration','guidebook','eligibility','active')),
 page text not null check(page in ('home','catalog','detail','saved','compare','profile','stories','story','guide','about','share')),
 target text not null check(target='' or (page='detail' and target ~ '^[a-z0-9][a-z0-9-]{0,159}$')),
 at bigint not null,device text not null check(device in ('mobile','desktop','tablet','unknown')),
 source text not null check(source in ('direct_unknown','instagram','whatsapp','search','social','other')),received bigint not null);
create index if not exists jk_monitor_at on public.jk_monitor_events(at);
create index if not exists jk_monitor_received on public.jk_monitor_events(received);
alter table public.jk_monitor_settings enable row level security;
alter table public.jk_monitor_events enable row level security;
revoke all on public.jk_monitor_settings,public.jk_monitor_events from public,anon,authenticated;
grant select,insert,update,delete on public.jk_monitor_settings,public.jk_monitor_events to service_role;
create or replace function public.jk_monitor_manage(p_revision integer,p_enabled boolean) returns boolean language plpgsql set search_path='' as $$
begin
 update public.jk_monitor_settings set enabled=p_enabled,revision=revision+1 where id=1 and revision=p_revision;
 return found;
end;$$;
create or replace function public.jk_monitor_ingest(p_revision integer,p_rows jsonb) returns text language plpgsql set search_path='' as $$
declare s public.jk_monitor_settings%rowtype; n bigint; fresh bigint; browser text; t bigint:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
begin
 select * into strict s from public.jk_monitor_settings where id=1 for update;
 if not s.enabled or s.revision<>p_revision then return 'inactive'; end if;
 if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 40 or octet_length(p_rows::text)>40000 then raise exception 'Invalid batch'; end if;
 delete from public.jk_monitor_events where at<t-2592000000;
 browser:=p_rows->0->>'visitor';
 if browser is null or exists(select 1 from jsonb_to_recordset(p_rows) as r(visitor text,at bigint) where r.visitor is distinct from browser or r.at is null or r.at not between t-360000 and t+15000) then raise exception 'Invalid event batch'; end if;
 select count(distinct r.id) into fresh from jsonb_to_recordset(p_rows) as r(id text) where not exists(select 1 from public.jk_monitor_events e where e.id=r.id);
 if fresh=0 then return 'accepted'; end if;
 select count(*) into n from public.jk_monitor_events;
 if n+fresh>30000 then return 'capacity'; end if;
 select count(*) into n from public.jk_monitor_events where received>=t-60000;
 if n+fresh>600 then return 'rate'; end if;
 select count(*) into n from public.jk_monitor_events where received>=t-60000 and visitor=browser;
 if n+fresh>120 then return 'rate'; end if;
 insert into public.jk_monitor_events(id,visitor,session,kind,page,target,at,device,source,received)
 select r.id,r.visitor,r.session,r.kind,r.page,r.target,least(r.at,t),r.device,r.source,t from jsonb_to_recordset(p_rows) as r(id text,visitor text,session text,kind text,page text,target text,at bigint,device text,source text)
 on conflict(id) do nothing;
 return 'accepted';
end;$$;
create or replace function public.jk_monitor_purge() returns integer language plpgsql set search_path='' as $$
declare n integer;
begin
 perform 1 from public.jk_monitor_settings where id=1 for update;
 delete from public.jk_monitor_events where at<floor(extract(epoch from clock_timestamp())*1000)::bigint-2592000000;
 get diagnostics n=row_count;return n;
end;$$;
revoke all on function public.jk_monitor_manage(integer,boolean),public.jk_monitor_ingest(integer,jsonb),public.jk_monitor_purge() from public,anon,authenticated;
grant execute on function public.jk_monitor_manage(integer,boolean),public.jk_monitor_ingest(integer,jsonb),public.jk_monitor_purge() to service_role;
commit;
