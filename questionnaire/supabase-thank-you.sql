-- V4.8.6: run after Survey Studio R3. Only extend the existing settings RPC.
-- No tables, participation rows, or question snapshots are changed.
begin;
create or replace function public.jk_feedback_save_timing(p_revision integer,p_id uuid,p_timing jsonb)
returns boolean language plpgsql set search_path='' as $$
declare s public.jk_feedback_settings%rowtype;
begin
 select * into strict s from public.jk_feedback_settings where id=1 for update;
 if s.revision<>p_revision or s.current_id is distinct from p_id then return false; end if;
 if p_timing is null or jsonb_typeof(p_timing)<>'object' or (p_timing - array['triggerMinutes','triggerMode','fallbackMinutes','cooldownMinutes','maxOffers','inviteTitle','inviteText','automatic','thankYouTitle','thankYouText']) <> '{}'::jsonb then return false; end if;
 update public.jk_feedback_campaigns set form_config=form_config||p_timing where id=p_id and question_version=2 and form_config is not null;
 if not found then return false; end if;
 update public.jk_feedback_settings set revision=revision+1 where id=1;
 return true;
end $$;
revoke all on function public.jk_feedback_save_timing(integer,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.jk_feedback_save_timing(integer,uuid,jsonb) to service_role;
commit;
