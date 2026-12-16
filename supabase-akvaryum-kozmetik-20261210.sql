-- Cosmetic catalog v8: expanded fish coverage, accessories and natural body palettes.
-- Apply AFTER supabase-akvaryum-canlilar-20261207.sql. Includes Odin in the private family allowlist. Repeatable; no points,
-- histories, grants, shares or family tokens are modified.
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';

create or replace function public.aquarium_species_selectable(kind text,unlocked boolean)
returns boolean language sql immutable set search_path=public as $$
 select coalesce(kind=any(array['clown','tang','butterfly','turtle','ray','seahorse','yellowtang','angelfish','mandarin','lionfish','puffer','gramma','firefish','triggerfish','octopus','jellyfish','shark','dolphin','royalblue','copperband','discus','betta','goldfish','guppy','neon','cardinal','anthias','goby','blenny','parrot','wrasse','moorish','rabbit','flame','boxfish','bannerfish','batfish','cleanershrimp','hermitcrab','cuttlefish','swordfish','safiye','eel','angler','mantis','crab','lina','hammerhead','axolotl','catfish','megalodon','seal','penguin','mermaid','piriltop','blobfish','cloudlet','odin']) or (unlocked and kind=any(array['spongebob','patrick','mrkrabs','plankton','gary','squidward','sandy','captainotter','coralchef','pearljelly'])),false);
$$;
revoke all on function public.aquarium_species_selectable(text,boolean) from public,anon,authenticated;
create or replace function public.aquarium_accessory_available(kind text,unlocked boolean)
returns boolean language sql immutable set search_path=public as $$
 select coalesce(kind=any(array['none','sailor','flower','leaf','shell','beanie','coralbow','coralclip','seaglass','bubblebeads','kelpcrown','sunclip','waveband']) or (unlocked and kind=any(array['star','ribbon','pearlcrown','mooncrown','coralcrown','starglow','rainbowbow'])),false);
$$;
revoke all on function public.aquarium_accessory_available(text,boolean) from public,anon,authenticated;
create or replace function public.aquarium_cosmetic_style(style jsonb,species text)
returns jsonb language sql immutable set search_path=public as $$
 select jsonb_build_object('accessory',case when species=any(array['clown','tang','yellowtang','betta','goldfish','guppy','discus','parrot','puffer','piriltop','blobfish','cloudlet','neon','cardinal','anthias','goby','blenny','wrasse','moorish','rabbit','flame','boxfish','bannerfish','batfish','cuttlefish','swordfish','hammerhead','catfish','megalodon','odin']) and style->>'accessory'=any(array['none','sailor','flower','leaf','shell','star','ribbon','beanie','coralbow','coralclip','pearlcrown','mooncrown','seaglass','bubblebeads','kelpcrown','sunclip','coralcrown','starglow','waveband','rainbowbow']) then style->>'accessory' else 'none' end,
 'palette',case when species=any(array['clown','tang','yellowtang','betta','goldfish','guppy','discus','parrot','puffer','piriltop','blobfish','cloudlet','neon','cardinal','anthias','goby','blenny','wrasse','moorish','rabbit','flame','boxfish','bannerfish','batfish','cuttlefish','swordfish','hammerhead','catfish','megalodon','odin']) and style->>'palette'=any(array['original','warm','cool','pearl','rose','mint','violet','sapphire','coral','amber','lagoon','lilac','emerald','berry']) then style->>'palette' else 'original' end);
$$;
revoke all on function public.aquarium_cosmetic_style(jsonb,text) from public,anon,authenticated;
create or replace function public.aquarium_account_keep_cosmetics()
returns trigger language plpgsql security definer set search_path=public as $$
declare cls jsonb; prior jsonb; student jsonb; old_student jsonb; classes jsonb:='[]'; students jsonb; cfg jsonb; legacy boolean;
begin
 for cls in select value from jsonb_array_elements(new.document->'classes') loop
  prior:=null;
  if tg_op='UPDATE' then select c into prior from jsonb_array_elements(old.document->'classes') c where c->>'id'=cls->>'id' limit 1; end if;
  cfg:=coalesce(cls->'customization',prior->'customization');
  if cfg is not null then
   cfg:=jsonb_build_object('enabled',coalesce(cfg->'enabled'='true'::jsonb,false),
     'collectionUnlocked',coalesce(cfg->'collectionUnlocked'='true'::jsonb,false));
   cls:=cls||jsonb_build_object('customization',cfg);
  end if;
  -- Pre-28 October clients do not recognize these two new animals. Preserve
  -- the canonical teacher species while allowing an explicit current choice.
  if jsonb_typeof(cls->'teacher')='object' then
   if coalesce(cls#>'{teacher,speciesCatalogVersion}','0'::jsonb) < '6'::jsonb
      and cls#>>'{teacher,species}'='clown' and prior#>>'{teacher,species}'=any(array['blobfish','cloudlet','captainotter','coralchef','pearljelly']) then
    cls:=jsonb_set(cls,'{teacher,species}',prior#>'{teacher,species}');
    cls:=jsonb_set(cls,'{teacher,speciesCatalogVersion}','6'::jsonb);
   end if;
   if coalesce(cls#>'{teacher,speciesCatalogVersion}','0'::jsonb) < '5'::jsonb
      and cls#>>'{teacher,species}'='clown'
      and prior#>>'{teacher,species}' in ('mermaid','piriltop') then
    cls:=jsonb_set(cls,'{teacher,species}',prior#>'{teacher,species}');
    cls:=jsonb_set(cls,'{teacher,speciesCatalogVersion}','5'::jsonb);
   end if;
   if coalesce(cls#>'{teacher,speciesCatalogVersion}','0'::jsonb) < '4'::jsonb
      and cls#>>'{teacher,species}'='clown'
      and prior#>>'{teacher,species}' in ('plankton','gary','squidward','sandy') then
    cls:=jsonb_set(cls,'{teacher,species}',prior#>'{teacher,species}');
    cls:=jsonb_set(cls,'{teacher,speciesCatalogVersion}','4'::jsonb);
   end if;
   if not (cls->'teacher' ? 'speciesCatalogVersion') and cls#>>'{teacher,species}'='clown'
      and prior#>>'{teacher,species}' in ('hammerhead','axolotl') then
    cls:=jsonb_set(cls,'{teacher,species}',prior#>'{teacher,species}');
   end if;
   if coalesce(cls#>'{teacher,speciesCatalogVersion}','0'::jsonb) < '3'::jsonb
      and cls#>>'{teacher,species}'='clown'
      and prior#>>'{teacher,species}' in ('catfish','megalodon','seal','penguin') then
    cls:=jsonb_set(cls,'{teacher,species}',prior#>'{teacher,species}');
    cls:=jsonb_set(cls,'{teacher,speciesCatalogVersion}','3'::jsonb);
   elsif not (cls->'teacher' ? 'speciesCatalogVersion') and prior->'teacher' ? 'speciesCatalogVersion' then
    cls:=jsonb_set(cls,'{teacher,speciesCatalogVersion}',prior#>'{teacher,speciesCatalogVersion}');
   end if;
  end if;
  students:='[]';
  for student in select value from jsonb_array_elements(case when jsonb_typeof(cls->'students')='array' then cls->'students' else '[]'::jsonb end) loop
   legacy:=coalesce(student->'speciesCatalogVersion','0'::jsonb) < '8'::jsonb;
   old_student:=null;
   select s into old_student from jsonb_array_elements(case when jsonb_typeof(prior->'students')='array' then prior->'students' else '[]'::jsonb end) s where s->>'id'=student->>'id' limit 1;
   if legacy and student->>'species'='clown' and old_student->>'species'=any(array['blobfish','cloudlet','captainotter','coralchef','pearljelly']) then
    student:=student||jsonb_build_object('species',old_student->'species','speciesCatalogVersion',6);
   end if;
   if coalesce(student->'speciesCatalogVersion','0'::jsonb) < '5'::jsonb
      and student->>'species'='clown'
      and old_student->>'species' in ('mermaid','piriltop') then
    student:=student||jsonb_build_object('species',old_student->'species','speciesCatalogVersion',5);
   end if;
   if coalesce(student->'speciesCatalogVersion','0'::jsonb) < '4'::jsonb
      and student->>'species'='clown'
      and old_student->>'species' in ('plankton','gary','squidward','sandy') then
    student:=student||jsonb_build_object('species',old_student->'species','speciesCatalogVersion',4);
   end if;
   -- Pre-25 October clients know neither the milestone flag nor these species;
   -- their validator silently maps an unknown choice to clown while scoring.
   if not (student ? 'characterUnlocked') and student->>'species'='clown'
      and old_student->>'species' in ('eel','angler','mantis','crab','lina','spongebob','patrick','mrkrabs') then
    student:=jsonb_set(student,'{species}',old_student->'species');
   end if;
   if not (student ? 'speciesCatalogVersion') and student->>'species'='clown'
      and old_student->>'species' in ('hammerhead','axolotl') then
    student:=jsonb_set(student,'{species}',old_student->'species');
   end if;
   -- Catalogue v1/v2 clients substitute clown when they cannot display a v3 animal.
   if coalesce(student->'speciesCatalogVersion','0'::jsonb) < '3'::jsonb
      and student->>'species'='clown'
      and old_student->>'species' in ('catfish','megalodon','seal','penguin') then
    student:=student||jsonb_build_object('species',old_student->'species','speciesCatalogVersion',3);
   elsif not (student ? 'speciesCatalogVersion') and old_student ? 'speciesCatalogVersion' then
    student:=student||jsonb_build_object('speciesCatalogVersion',old_student->'speciesCatalogVersion');
   end if;
   -- Old validators replace unrecognized styles with none/original. Preserve
   -- those fields only for legacy clients; a v6 explicit reset always wins.
   if legacy and student->>'species'=old_student->>'species' and jsonb_typeof(student->'cosmetics')='object' then
    if student#>>'{cosmetics,accessory}'='none' and old_student#>>'{cosmetics,accessory}'<>'none'
       and (old_student#>>'{cosmetics,accessory}' in ('beanie','coralbow','coralclip','pearlcrown','mooncrown','seaglass','bubblebeads','kelpcrown','sunclip','coralcrown','starglow','waveband','rainbowbow') or old_student->>'species'=any(array['discus','parrot','puffer','piriltop','blobfish','cloudlet','neon','cardinal','anthias','goby','blenny','wrasse','moorish','rabbit','flame','boxfish','bannerfish','batfish','cuttlefish','swordfish','hammerhead','catfish','megalodon','odin'])) then
     student:=jsonb_set(student,'{cosmetics,accessory}',old_student#>'{cosmetics,accessory}')||jsonb_build_object('speciesCatalogVersion',8);
    end if;
    if student#>>'{cosmetics,palette}'='original' and old_student#>>'{cosmetics,palette}'<>'original'
       and (old_student#>>'{cosmetics,palette}' in ('rose','mint','violet','sapphire','coral','amber','lagoon','lilac','emerald','berry') or old_student->>'species'=any(array['discus','parrot','puffer','piriltop','blobfish','cloudlet','neon','cardinal','anthias','goby','blenny','wrasse','moorish','rabbit','flame','boxfish','bannerfish','batfish','cuttlefish','swordfish','hammerhead','catfish','megalodon','odin'])) then
     student:=jsonb_set(student,'{cosmetics,palette}',old_student#>'{cosmetics,palette}')||jsonb_build_object('speciesCatalogVersion',8);
    end if;
   end if;
   if student ? 'characterUnlocked' or old_student ? 'characterUnlocked' then
    student:=student||jsonb_build_object('characterUnlocked',coalesce(student->'characterUnlocked'='true'::jsonb,false) or coalesce(old_student->'characterUnlocked'='true'::jsonb,false));
   end if;
   if student ? 'cosmetics' or old_student ? 'cosmetics' then
    student:=student||jsonb_build_object('cosmetics',public.aquarium_cosmetic_style(
      coalesce(student->'cosmetics',old_student->'cosmetics'),student->>'species'));
   end if;
   students:=students||jsonb_build_array(student);
  end loop;
  if jsonb_typeof(cls->'students')='array' then cls:=cls||jsonb_build_object('students',students); end if;
  classes:=classes||jsonb_build_array(cls);
 end loop;
 new.document:=jsonb_set(new.document,'{classes}',classes);
 return new;
end;
$$;
revoke all on function public.aquarium_account_keep_cosmetics() from public,anon,authenticated;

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
 if not public.aquarium_species_selectable(p_species,true) then raise exception 'Unknown creature' using errcode='22023';end if;
 if not public.aquarium_species_selectable(p_species,info->'characterUnlocked'='true'::jsonb) then raise exception 'Collection is locked' using errcode='42501';end if;
 style:=public.aquarium_cosmetic_style(p_cosmetics,p_species);
 if p_cosmetics is distinct from style then raise exception 'Invalid accessory or palette' using errcode='22023';end if;
 if info->'styleEnabled' is distinct from 'true'::jsonb and style is distinct from public.aquarium_cosmetic_style(info#>'{current,cosmetics}',p_species) then raise exception 'Accessories disabled by teacher' using errcode='42501';end if;
 if not public.aquarium_accessory_available(style->>'accessory',info->'collectionUnlocked'='true'::jsonb) then raise exception 'Accessory collection is locked' using errcode='42501';end if;
 if jsonb_build_object('species',p_species,'cosmetics',style)=info->'current' then return public.view_aquarium_child(p_token);end if;
 select (n-1)::int,c into ci,cls from jsonb_array_elements(account_doc->'classes') with ordinality f(c,n) where c->>'id'=t.class_id;
 select (n-1)::int,s into si,pupil from jsonb_array_elements(cls->'students') with ordinality f(s,n) where s->>'id'=t.student_id;
 patched:=pupil||jsonb_build_object('species',p_species,'speciesCatalogVersion',8,'cosmetics',style);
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

create or replace function public.aquarium_share_v6_appearance()
returns trigger language plpgsql security definer set search_path=public as $$
declare cls jsonb; pupils jsonb; cfg jsonb;
begin
 select c into cls from public.aquarium_accounts a,jsonb_array_elements(a.document->'classes') c
 where a.owner_id=new.owner_id and c->>'id'=new.local_id;
 if cls is null or jsonb_typeof(new.snapshot->'students') is distinct from 'array' then return new;end if;
 select coalesce(jsonb_object_agg(s->>'id',s),'{}'::jsonb) into pupils from jsonb_array_elements(cls->'students') s;
 cfg:=coalesce(cls->'customization','{}'::jsonb);
 new.snapshot:=jsonb_set(new.snapshot,'{students}',coalesce((select jsonb_agg(
 case when coalesce((pupils->(s->>'id'))->'speciesCatalogVersion','0'::jsonb)>='6'::jsonb then
 s||jsonb_build_object('species',(pupils->(s->>'id'))->'species','appearance',coalesce(s->'appearance','{}'::jsonb)||jsonb_build_object('cosmetics',
 case when cfg->'enabled'='true'::jsonb then jsonb_set(style,'{accessory}',case when public.aquarium_accessory_available(style->>'accessory',coalesce(cfg->'collectionUnlocked'='true'::jsonb,false)) then style->'accessory' else '"none"'::jsonb end) else '{"accessory":"none","palette":"original"}'::jsonb end))
 else s end order by n) from jsonb_array_elements(new.snapshot->'students') with ordinality f(s,n) cross join lateral (select public.aquarium_cosmetic_style((pupils->(s->>'id'))->'cosmetics',(pupils->(s->>'id'))->>'species') as style) normalized),'[]'::jsonb));
 return new;
end;$$;
revoke all on function public.aquarium_share_v6_appearance() from public,anon,authenticated;
drop trigger if exists aquarium_share_v6_appearance on public.aquarium_shares;
create trigger aquarium_share_v6_appearance before insert or update on public.aquarium_shares for each row execute function public.aquarium_share_v6_appearance();
notify pgrst,'reload schema';
commit;
