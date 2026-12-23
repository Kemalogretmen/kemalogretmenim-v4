-- Ajandanın optik, yoklama ve özel ders bölümünün kayıtları.
-- 23 Aralık 2026'da canlı veri tabanına uygulandı; bu dosya canlıdaki tanımdan yazıldı.
-- Tekrar çalıştırılabilir. Ön koşul: supabase-ogretmen-ajandasi.sql.
begin;

create table if not exists public.teacher_app_data (
  owner_id uuid primary key references public.user_profiles(id) on delete cascade,
  revision bigint not null default 1 check (revision >= 1),
  token text not null check (char_length(token) between 8 and 80),
  history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array'),
  format integer not null default 1 check (format >= 1),
  payload_gz text not null check (octet_length(payload_gz) between 1 and 25165824),
  updated_at timestamptz not null default now()
);

-- Son beş günün kopyası; öğretmen kendi kopyasını yalnızca okuyabilir.
create table if not exists public.teacher_app_data_backups (
  owner_id uuid not null references public.user_profiles(id) on delete cascade,
  backup_day date not null,
  revision bigint not null,
  format integer not null,
  payload_gz text not null,
  saved_at timestamptz not null,
  primary key (owner_id, backup_day)
);

create or replace function public.teacher_app_data_before_write()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Kaydın sahibi değiştirilemez' using errcode = '42501';
    end if;
    insert into public.teacher_app_data_backups (owner_id, backup_day, revision, format, payload_gz, saved_at)
    values (old.owner_id, (now() at time zone 'Europe/Istanbul')::date, old.revision, old.format, old.payload_gz, old.updated_at)
    on conflict (owner_id, backup_day) do nothing;
    delete from public.teacher_app_data_backups b
    where b.owner_id = old.owner_id
      and b.backup_day not in (
        select k.backup_day from public.teacher_app_data_backups k
        where k.owner_id = old.owner_id order by k.backup_day desc limit 5);
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.teacher_app_data_before_write() from public, anon, authenticated;

create or replace trigger trg_teacher_app_data_before_write
before insert or update on public.teacher_app_data
for each row execute function public.teacher_app_data_before_write();

alter table public.teacher_app_data enable row level security;
alter table public.teacher_app_data_backups enable row level security;
revoke all on public.teacher_app_data, public.teacher_app_data_backups from public, anon, authenticated;
grant select, insert, update on public.teacher_app_data to authenticated;
grant select on public.teacher_app_data_backups to authenticated;

drop policy if exists teacher_app_data_select_own on public.teacher_app_data;
create policy teacher_app_data_select_own on public.teacher_app_data for select to authenticated
using (owner_id = (select auth.uid()) and (select public.current_user_is_teacher()));

drop policy if exists teacher_app_data_insert_own on public.teacher_app_data;
create policy teacher_app_data_insert_own on public.teacher_app_data for insert to authenticated
with check (owner_id = (select auth.uid()) and (select public.current_user_is_teacher()));

drop policy if exists teacher_app_data_update_own on public.teacher_app_data;
create policy teacher_app_data_update_own on public.teacher_app_data for update to authenticated
using (owner_id = (select auth.uid()) and (select public.current_user_is_teacher()))
with check (owner_id = (select auth.uid()) and (select public.current_user_is_teacher()));

drop policy if exists teacher_app_data_backups_select_own on public.teacher_app_data_backups;
create policy teacher_app_data_backups_select_own on public.teacher_app_data_backups for select to authenticated
using (owner_id = (select auth.uid()) and (select public.current_user_is_teacher()));

commit;
