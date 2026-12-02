-- Run AFTER questionnaire/supabase.sql. Additive, preserves v1 answers.
begin;
alter table public.jk_feedback_campaigns add column if not exists form_config jsonb;
alter table public.jk_feedback_campaigns add column if not exists locked boolean not null default false;
update public.jk_feedback_campaigns set locked=true where question_version=1 or active or exists(select 1 from public.jk_feedback_participation p where p.campaign_id=jk_feedback_campaigns.id);
create or replace function public.jk_feedback_save_form(p_action text,p_revision integer,p_id uuid,p_title text,p_config jsonb)
returns boolean language plpgsql set search_path='' as $$
declare s public.jk_feedback_settings%rowtype;
begin
 select * into strict s from public.jk_feedback_settings where id=1 for update;
 if s.revision<>p_revision or exists(select 1 from public.jk_feedback_campaigns where id=s.current_id and active) then return false; end if;
 if p_config is null or jsonb_typeof(p_config)<>'object' or octet_length(p_config::text)>65536 then return false; end if;
 if p_action='new' then
  insert into public.jk_feedback_campaigns(id,title,question_version,active,form_config,locked) values(p_id,p_title,2,false,p_config,false);
 elsif p_action='edit' then
  if s.current_id is distinct from p_id or exists(select 1 from public.jk_feedback_participation where campaign_id=p_id) then return false; end if;
  update public.jk_feedback_campaigns set title=p_title,form_config=p_config where id=p_id and question_version=2 and not locked and not active;
  if not found then return false; end if;
 else return false;
 end if;
 update public.jk_feedback_settings set current_id=p_id,revision=revision+1 where id=1;
 return true;
end $$;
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
  update public.jk_feedback_campaigns set active=(p_action='resume'),locked=(locked or p_action='resume') where id=p_id;
  update public.jk_feedback_settings set revision=revision+1 where id=1;
 else return false;
 end if;
 return true;
end $$;
create or replace function public.jk_feedback_operate_v2(p_campaign uuid,p_hash text,p_op text,p_answers jsonb,p_source text)
returns jsonb language plpgsql set search_path='' as $$
declare s public.jk_feedback_settings%rowtype; r public.jk_feedback_participation%rowtype; has_row boolean; n timestamptz; next_state text; cfg jsonb;
begin
 if p_op not in ('status','offer','later','decline','submit') or p_source not in ('invite','manual') or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid feedback operation'; end if;
 select * into strict s from public.jk_feedback_settings where id=1 for update;
 n:=clock_timestamp();
 select * into r from public.jk_feedback_participation where campaign_id=p_campaign and visitor_hash=p_hash;
 has_row:=found;
 if has_row and r.state='submitted' then return jsonb_build_object('outcome','submitted'); end if;
 if s.current_id is distinct from p_campaign or not exists(select 1 from public.jk_feedback_campaigns where id=p_campaign and active and question_version=2) then return jsonb_build_object('outcome','inactive'); end if;
 select form_config into strict cfg from public.jk_feedback_campaigns where id=p_campaign;
 if cfg is null then return jsonb_build_object('outcome','inactive'); end if;
 if p_op='offer' and not coalesce((cfg->>'automatic')::boolean,false) then return jsonb_build_object('outcome','wait'); end if;
 if p_op='status' then return jsonb_build_object('outcome',case when has_row and r.state='declined' then 'declined' else 'eligible' end); end if;
 if p_op='offer' and has_row and (r.state='declined' or r.offers>= (cfg->>'maxOffers')::integer or n-r.updated_at<make_interval(mins=>(cfg->>'cooldownMinutes')::integer)) then return jsonb_build_object('outcome',case when r.state='declined' then 'declined' else 'wait' end); end if;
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
-- Timing-only changes never modify the question snapshot or reset participation.
create or replace function public.jk_feedback_save_timing(p_revision integer,p_id uuid,p_timing jsonb)
returns boolean language plpgsql set search_path='' as $$
declare s public.jk_feedback_settings%rowtype;
begin
 select * into strict s from public.jk_feedback_settings where id=1 for update;
 if s.revision<>p_revision or s.current_id is distinct from p_id then return false; end if;
 if p_timing is null or jsonb_typeof(p_timing)<>'object' or (p_timing - array['triggerMinutes','triggerMode','fallbackMinutes','cooldownMinutes','maxOffers','inviteTitle','inviteText','automatic']) <> '{}'::jsonb then return false; end if;
 update public.jk_feedback_campaigns set form_config=form_config||p_timing where id=p_id and question_version=2 and form_config is not null;
 if not found then return false; end if;
 update public.jk_feedback_settings set revision=revision+1 where id=1;
 return true;
end $$;
revoke all on function public.jk_feedback_save_timing(integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.jk_feedback_save_timing(integer,uuid,jsonb) to service_role;
revoke all on function public.jk_feedback_save_form(text,integer,uuid,text,jsonb),public.jk_feedback_operate_v2(uuid,text,text,jsonb,text),public.jk_feedback_manage(text,integer,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.jk_feedback_save_form(text,integer,uuid,text,jsonb),public.jk_feedback_operate_v2(uuid,text,text,jsonb,text),public.jk_feedback_manage(text,integer,uuid,text,integer) to service_role;
commit;
