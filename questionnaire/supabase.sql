-- Independent feedback module. Run in Supabase SQL editor BEFORE enabling a campaign.
-- Safe to rerun. Does not alter editorial tables or public catalog.
begin;
create table if not exists public.jk_feedback_campaigns (
 id uuid primary key, title text not null check(char_length(title) between 1 and 100),
 question_version integer not null, active boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.jk_feedback_settings (
 id integer primary key check(id=1), current_id uuid references public.jk_feedback_campaigns(id), revision integer not null default 0
);
insert into public.jk_feedback_settings(id) values(1) on conflict do nothing;
create table if not exists public.jk_feedback_participation (
 id uuid primary key default gen_random_uuid(), campaign_id uuid not null references public.jk_feedback_campaigns(id),
 visitor_hash text not null check(visitor_hash ~ '^[0-9a-f]{64}$'),
 state text not null check(state in ('offered','later','declined','submitted')),
 offers integer not null check(offers between 0 and 2), last_offer_at timestamptz,
 updated_at timestamptz not null default now(), submitted_at timestamptz, answers jsonb,
 source text check(source in ('invite','manual')),
 unique(campaign_id,visitor_hash),
 check((state='submitted' and submitted_at is not null and answers is not null and source is not null) or (state<>'submitted' and submitted_at is null and answers is null and source is null)),
 check(answers is null or (jsonb_typeof(answers)='object' and octet_length(answers::text)<=16000))
);
create index if not exists jk_feedback_campaign_idx on public.jk_feedback_participation(campaign_id,id);
create index if not exists jk_feedback_recent_idx on public.jk_feedback_participation(campaign_id,updated_at);
alter table public.jk_feedback_campaigns enable row level security;
alter table public.jk_feedback_settings enable row level security;
alter table public.jk_feedback_participation enable row level security;
revoke all on public.jk_feedback_campaigns,public.jk_feedback_settings,public.jk_feedback_participation from public,anon,authenticated;
grant select,insert,update on public.jk_feedback_campaigns,public.jk_feedback_settings,public.jk_feedback_participation to service_role;
-- All mutations serialize against the singleton settings row; no check/insert race.
create or replace function public.jk_feedback_manage(p_action text,p_revision integer,p_id uuid,p_title text,p_version integer)
returns boolean language plpgsql set search_path='' as $$
declare s public.jk_feedback_settings%rowtype;
begin
 select * into strict s from public.jk_feedback_settings where id=1 for update;
 if s.revision<>p_revision then return false; end if;
 if p_action='new' then
  if exists(select 1 from public.jk_feedback_campaigns where id=s.current_id and active) then return false; end if;
  insert into public.jk_feedback_campaigns(id,title,question_version,active) values(p_id,p_title,p_version,false);
  update public.jk_feedback_settings set current_id=p_id,revision=revision+1 where id=1;
 elsif p_action in ('pause','resume') then
  if s.current_id is distinct from p_id then return false; end if;
  update public.jk_feedback_campaigns set active=(p_action='resume') where id=p_id;
  update public.jk_feedback_settings set revision=revision+1 where id=1;
 else return false;
 end if;
 return true;
end $$;
create or replace function public.jk_feedback_operate(p_campaign uuid,p_hash text,p_op text,p_answers jsonb,p_source text)
returns jsonb language plpgsql set search_path='' as $$
declare s public.jk_feedback_settings%rowtype; r public.jk_feedback_participation%rowtype; has_row boolean; n timestamptz; next_state text;
begin
 if p_op not in ('status','offer','later','decline','submit') or p_source not in ('invite','manual') or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid feedback operation'; end if;
 select * into strict s from public.jk_feedback_settings where id=1 for update;
 n:=clock_timestamp();
 select * into r from public.jk_feedback_participation where campaign_id=p_campaign and visitor_hash=p_hash;
 has_row:=found;
 if has_row and r.state='submitted' then return jsonb_build_object('outcome','submitted'); end if;
 if s.current_id is distinct from p_campaign or not exists(select 1 from public.jk_feedback_campaigns where id=p_campaign and active and question_version=1) then return jsonb_build_object('outcome','inactive'); end if;
 if p_op='status' then return jsonb_build_object('outcome',case when has_row and r.state='declined' then 'declined' else 'eligible' end); end if;
 if p_op='offer' and has_row and (r.state='declined' or r.offers>=2 or n-r.updated_at<interval '24 hours') then return jsonb_build_object('outcome',case when r.state='declined' then 'declined' else 'wait' end); end if;
 if has_row and r.state='declined' and p_op<>'submit' then return jsonb_build_object('outcome','declined'); end if;
 if p_op='submit' and p_source='invite' and (not has_row or r.offers=0 or r.state='declined') then return jsonb_build_object('outcome','wait'); end if;
 if not has_row and (select count(*) from public.jk_feedback_participation where campaign_id=p_campaign)>=10000 then return jsonb_build_object('outcome','limit'); end if;
 if not has_row and (select count(*) from public.jk_feedback_participation where campaign_id=p_campaign and updated_at>=n-interval '60 seconds')>=120 then return jsonb_build_object('outcome','limit'); end if;
 next_state:=case p_op when 'offer' then 'offered' when 'submit' then 'submitted' when 'decline' then 'declined' else 'later' end;
 if has_row and r.state=next_state and p_op<>'offer' then return jsonb_build_object('outcome',next_state); end if;
 insert into public.jk_feedback_participation(campaign_id,visitor_hash,state,offers,last_offer_at,updated_at,submitted_at,answers,source)
 values(p_campaign,p_hash,next_state,coalesce(r.offers,0)+case when p_op='offer' then 1 else 0 end,case when p_op='offer' then n else r.last_offer_at end,n,case when p_op='submit' then n end,case when p_op='submit' then p_answers end,case when p_op='submit' then p_source end)
 on conflict(campaign_id,visitor_hash) do update set state=excluded.state,offers=excluded.offers,last_offer_at=excluded.last_offer_at,updated_at=excluded.updated_at,submitted_at=excluded.submitted_at,answers=excluded.answers,source=excluded.source;
 return jsonb_build_object('outcome',next_state);
end $$;
revoke all on function public.jk_feedback_manage(text,integer,uuid,text,integer),public.jk_feedback_operate(uuid,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.jk_feedback_manage(text,integer,uuid,text,integer),public.jk_feedback_operate(uuid,text,text,jsonb,text) to service_role;
commit;
