-- Apply LAST, after reef/newspaper and catalogue v5 migrations. Repeatable.
-- Private child codes are capabilities. Public classroom codes never authorize edits.
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';
create table if not exists public.aquarium_family_accounts (
 id uuid primary key default gen_random_uuid(),
 account_id uuid not null references public.user_profiles(id) on delete cascade,
 link_id uuid not null references public.aquarium_student_links(id) on delete cascade,
 created_at timestamptz not null default now(),unique(account_id,link_id)
);
alter table public.aquarium_family_accounts enable row level security;
revoke all on public.aquarium_family_accounts from public,anon,authenticated;
grant select on public.aquarium_family_accounts to authenticated;
drop policy if exists aquarium_family_own on public.aquarium_family_accounts;
create policy aquarium_family_own on public.aquarium_family_accounts for select to authenticated using(account_id=auth.uid());

create or replace function public.aquarium_family_target(p_token uuid)
returns table(owner_id uuid,class_id text,student_id text,link_id uuid)
language sql stable security definer set search_path=public as $$
 select a.owner_id,a.local_id,l.student_id,l.id
 from public.aquarium_student_links l join public.aquarium_shares a on a.id=l.share_id
 join public.user_profiles p on p.id=a.owner_id
 join public.aquarium_accounts account on account.owner_id=a.owner_id
 where l.token=p_token and l.enabled and p.active and p.role='teacher' and p.approval_status='active'
 and exists(select 1 from jsonb_array_elements(account.document->'classes') c,
 jsonb_array_elements(c->'students') s where c->>'id'=a.local_id and s->>'id'=l.student_id);
$$;
revoke all on function public.aquarium_family_target(uuid) from public,anon,authenticated;

create or replace function public.aquarium_family_info(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare t record; cls jsonb; pupil jsonb; unlocked boolean; points numeric;
begin
 select * into t from public.aquarium_family_target(p_token);if not found then return null;end if;
 select c,s into cls,pupil from public.aquarium_accounts a,
 jsonb_array_elements(a.document->'classes') c,jsonb_array_elements(c->'students') s
 where a.owner_id=t.owner_id and c->>'id'=t.class_id and s->>'id'=t.student_id;
 select coalesce(sum(case when task->>'status'='done' then case when jsonb_typeof(task->'points')='number' then (task->>'points')::numeric else 1 end else 0 end),0) into points
 from jsonb_each(coalesce(pupil->'days','{}')) d, jsonb_array_elements(coalesce(d.value->'tasks','[]')) task;
 unlocked:=coalesce(pupil->'characterUnlocked'='true'::jsonb,false) or points>=100;
 return jsonb_build_object('allowed',coalesce(cls->'familyCustomization'='true'::jsonb,false),
 'styleEnabled',coalesce(cls#>'{customization,enabled}'='true'::jsonb,false),
 'collectionUnlocked',coalesce(cls#>'{customization,collectionUnlocked}'='true'::jsonb,false),
 'characterUnlocked',unlocked,'current',jsonb_build_object('species',pupil->>'species',
 'cosmetics',public.aquarium_cosmetic_style(pupil->'cosmetics',pupil->>'species')));
end;$$;
revoke all on function public.aquarium_family_info(uuid) from public,anon,authenticated;

-- Preserve every existing visitor projection (including reef/newspaper privacy).
do $$ begin
 if to_regprocedure('public.view_aquarium_child_before_family(uuid)') is null then
  alter function public.view_aquarium_child(uuid) rename to view_aquarium_child_before_family;
 end if;
end $$;
revoke all on function public.view_aquarium_child_before_family(uuid) from public,anon,authenticated;
create or replace function public.view_aquarium_child(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb; info jsonb;
begin
 result:=public.view_aquarium_child_before_family(p_token);if result is null then return null;end if;
 info:=public.aquarium_family_info(p_token);
 return result||jsonb_build_object('selfEdit',coalesce(info,'{"allowed":false}'::jsonb));
end;$$;
revoke all on function public.view_aquarium_child(uuid) from public;
grant execute on function public.view_aquarium_child(uuid) to anon,authenticated;

create or replace function public.bind_my_aquarium_fish(p_token uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare t record; result uuid;
begin
 if not exists(select 1 from public.user_profiles where id=auth.uid() and active and role in ('parent','student')) then raise exception 'Active family account required' using errcode='42501';end if;
 select * into t from public.aquarium_family_target(p_token);if not found then raise exception 'Private child code unavailable' using errcode='42501';end if;
 insert into public.aquarium_family_accounts(account_id,link_id) values(auth.uid(),t.link_id)
 on conflict(account_id,link_id) do update set account_id=excluded.account_id returning id into result;
 return result;
end;$$;
revoke all on function public.bind_my_aquarium_fish(uuid) from public,anon;
grant execute on function public.bind_my_aquarium_fish(uuid) to authenticated;

create or replace function public.my_aquarium_fish()
returns jsonb language sql stable security definer set search_path=public as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'token',l.token,'name',left(s->>'name',80),
 'species',s->>'species','className',left(c->>'name',80)) order by b.created_at),'[]'::jsonb)
 from public.aquarium_family_accounts b join public.aquarium_student_links l on l.id=b.link_id
 join public.aquarium_shares sh on sh.id=l.share_id join public.aquarium_accounts a on a.owner_id=sh.owner_id
 join public.user_profiles teacher on teacher.id=a.owner_id join public.user_profiles family on family.id=b.account_id,
 jsonb_array_elements(a.document->'classes') c,jsonb_array_elements(c->'students') s
 where b.account_id=auth.uid() and family.active and family.role in ('parent','student')
 and l.enabled and teacher.active and teacher.role='teacher' and teacher.approval_status='active'
 and c->>'id'=sh.local_id and s->>'id'=l.student_id;
$$;
revoke all on function public.my_aquarium_fish() from public,anon;
grant execute on function public.my_aquarium_fish() to authenticated;

create or replace function public.change_my_aquarium_fish(p_token uuid,p_species text,p_cosmetics jsonb,p_expected jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare t record; account_doc jsonb; cls jsonb; pupil jsonb; info jsonb; style jsonb; actual bigint;
 ci int; si int; patched jsonb; snapshot_doc jsonb; share_row record;
begin
 if octet_length(coalesce(p_cosmetics::text,''))+octet_length(coalesce(p_expected::text,''))>4096 then raise exception 'Invalid appearance' using errcode='22023';end if;
 select * into t from public.aquarium_family_target(p_token);if not found then raise exception 'Private child code unavailable' using errcode='42501';end if;
 -- Same serialization lock as teacher score saves. No points can be overwritten.
 perform pg_advisory_xact_lock(hashtextextended(t.owner_id::text,0));
 select document,revision into account_doc,actual from public.aquarium_accounts where owner_id=t.owner_id for update;
 info:=public.aquarium_family_info(p_token);
 if info is null or info->'allowed' is distinct from 'true'::jsonb then raise exception 'Teacher permission required' using errcode='42501';end if;
 if p_expected is distinct from info->'current' then raise exception 'Fish appearance changed; reload before saving' using errcode='PT409';end if;
 -- FAMILY_SPECIES_ALLOWLIST
 if p_species is null or not p_species=any(array['clown','tang','butterfly','turtle','ray','seahorse','yellowtang','angelfish','mandarin','lionfish','puffer','gramma','firefish','triggerfish','octopus','jellyfish','shark','dolphin','royalblue','copperband','discus','betta','goldfish','guppy','neon','cardinal','anthias','goby','blenny','parrot','wrasse','moorish','rabbit','flame','boxfish','bannerfish','batfish','cleanershrimp','hermitcrab','cuttlefish','swordfish','safiye','eel','angler','mantis','crab','lina','hammerhead','axolotl','catfish','megalodon','seal','penguin','mermaid','piriltop','spongebob','patrick','mrkrabs','plankton','gary','squidward','sandy']) then raise exception 'Unknown creature' using errcode='22023';end if;
 if p_species in ('spongebob','patrick','mrkrabs','plankton','gary','squidward','sandy') and info->'characterUnlocked' is distinct from 'true'::jsonb then raise exception 'Collection is locked' using errcode='42501';end if;
 style:=public.aquarium_cosmetic_style(p_cosmetics,p_species);
 if p_cosmetics is distinct from style then raise exception 'Invalid accessory or palette' using errcode='22023';end if;
 if info->'styleEnabled' is distinct from 'true'::jsonb and style is distinct from public.aquarium_cosmetic_style(info#>'{current,cosmetics}',p_species) then raise exception 'Accessories disabled by teacher' using errcode='42501';end if;
 if style->>'accessory' in ('star','ribbon') and info->'collectionUnlocked' is distinct from 'true'::jsonb then raise exception 'Accessory collection is locked' using errcode='42501';end if;
 if jsonb_build_object('species',p_species,'cosmetics',style)=info->'current' then return public.view_aquarium_child(p_token);end if;
 select (n-1)::int,c into ci,cls from jsonb_array_elements(account_doc->'classes') with ordinality f(c,n) where c->>'id'=t.class_id;
 select (n-1)::int,s into si,pupil from jsonb_array_elements(cls->'students') with ordinality f(s,n) where s->>'id'=t.student_id;
 patched:=pupil||jsonb_build_object('species',p_species,'speciesCatalogVersion',5,'cosmetics',style);
 if info->'characterUnlocked'='true'::jsonb then patched:=patched||'{"characterUnlocked":true}'::jsonb;end if;
 account_doc:=jsonb_set(account_doc,array['classes',ci::text,'students',si::text],patched);
 update public.aquarium_accounts set document=account_doc,revision=actual+1,updated_at=now() where owner_id=t.owner_id;
 -- Patch only this fish in the existing projections. Privacy, news, eggs,
 -- growth, points and the teacher's unpublished settings remain untouched.
 for share_row in select id,snapshot from public.aquarium_shares where owner_id=t.owner_id and local_id=t.class_id for update loop
  snapshot_doc:=share_row.snapshot;
  snapshot_doc:=jsonb_set(snapshot_doc,'{students}',coalesce((select jsonb_agg(case when s->>'id'=t.student_id then s||jsonb_build_object('species',p_species,
  'appearance',coalesce(s->'appearance','{}')||jsonb_build_object('cosmetics',case when info->'styleEnabled'='true'::jsonb then style else '{"accessory":"none","palette":"original"}'::jsonb end)) else s end order by n)
  from jsonb_array_elements(coalesce(snapshot_doc->'students','[]')) with ordinality f(s,n)),'[]'::jsonb));
  update public.aquarium_shares set snapshot=snapshot_doc,updated_at=now() where id=share_row.id;
 end loop;
 return public.view_aquarium_child(p_token);
end;$$;
revoke all on function public.change_my_aquarium_fish(uuid,text,jsonb,jsonb) from public;
grant execute on function public.change_my_aquarium_fish(uuid,text,jsonb,jsonb) to anon,authenticated;

-- Older clients may omit the new control, but cannot silently switch it off.
create or replace function public.aquarium_keep_family_control()
returns trigger language plpgsql security definer set search_path=public as $$
declare c jsonb; prior jsonb; classes jsonb:='[]';
begin
 for c in select value from jsonb_array_elements(new.document->'classes') loop
  if not c ? 'familyCustomization' then
   select value into prior from jsonb_array_elements(old.document->'classes') where value->>'id'=c->>'id';
   if prior ? 'familyCustomization' then c:=c||jsonb_build_object('familyCustomization',prior->'familyCustomization');end if;
  end if;
  classes:=classes||jsonb_build_array(c);
 end loop;
 new.document:=jsonb_set(new.document,'{classes}',classes);return new;
end;$$;
revoke all on function public.aquarium_keep_family_control() from public,anon,authenticated;
drop trigger if exists aquarium_family_control on public.aquarium_accounts;
create trigger aquarium_family_control before update on public.aquarium_accounts for each row execute function public.aquarium_keep_family_control();
notify pgrst,'reload schema';
commit;
