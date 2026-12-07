-- Repeatable, does not delete progress or change RLS. Protects against older
-- cached clients echoing the same cloud progress back during every page load.
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';
create or replace function public.user_progress_skip_unchanged()
returns trigger language plpgsql set search_path=public as $$
begin
 -- The revision-aware world store relies on UPDATE RETURNING to detect CAS
 -- conflicts and manages its own deduplication; never alter that protocol.
 if new.content_id='matematik-vadisi:worlds:v1' then return new;end if;
 if new.updated_at<=old.updated_at
    and (to_jsonb(new)-array['updated_at','completed_at']) is not distinct from (to_jsonb(old)-array['updated_at','completed_at']) then return null;end if;
 return new;
end;$$;
revoke all on function public.user_progress_skip_unchanged() from public,anon,authenticated;
-- Runs before the existing trg_* updated_at trigger, so the supplied timestamp
-- can distinguish stale echoes from a genuinely newer visit or completion.
create or replace trigger a0_user_progress_skip_unchanged before update on public.user_content_progress for each row execute function public.user_progress_skip_unchanged();
commit;
