-- Apply after family and catalogue v6. Repeatable, no score/history deletion.
-- Existing private child/public classroom capability checks remain in force.
begin;
set local lock_timeout='5s';
set local statement_timeout='20s';

-- Every projection update changes its checkpoint, including older clients
-- that update only snapshot and omit updated_at. No new public table grants.
create or replace function public.aquarium_view_stamp()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at:=clock_timestamp();return new;end;$$;
revoke all on function public.aquarium_view_stamp() from public,anon,authenticated;
create or replace trigger aquarium_view_stamp before update on public.aquarium_shares for each row execute function public.aquarium_view_stamp();

create or replace function public.aquarium_view_checkpoint(p_token uuid,p_child boolean,p_version text default null)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare checkpoint text; result jsonb;
begin
 if p_token is null or p_child is null or length(coalesce(p_version,''))>128 then return null;end if;
 if p_child then
  select 'v1-'||md5(jsonb_build_array(p_token,true,sh.updated_at,l.id,l.student_id,l.view_scope,sh.show_points,a.revision,a.updated_at)::text) into checkpoint
  from public.aquarium_student_links l join public.aquarium_shares sh on sh.id=l.share_id
  join public.user_profiles p on p.id=sh.owner_id left join public.aquarium_accounts a on a.owner_id=sh.owner_id
  where l.token=p_token and l.enabled and p.active and p.role='teacher' and p.approval_status='active';
 else
  select 'v1-'||md5(jsonb_build_array(p_token,false,sh.updated_at,sh.show_points,a.revision,a.updated_at)::text) into checkpoint
  from public.aquarium_shares sh join public.user_profiles p on p.id=sh.owner_id
  left join public.aquarium_accounts a on a.owner_id=sh.owner_id
  where sh.token=p_token and sh.enabled and p.active and p.role='teacher' and p.approval_status='active';
 end if;
 if checkpoint is null then return null;end if;
 -- Matching versions follow a previously authorized, filtered projection.
 -- This path never detoasts account.document or builds child reports.
 if p_version=checkpoint then return jsonb_build_object('version',checkpoint,'unchanged',true);end if;
 if p_child then result:=public.view_aquarium_child(p_token);else result:=public.view_aquarium(p_token);end if;
 if result is null then return null;end if;
 return jsonb_build_object('version',checkpoint,'unchanged',false,'data',result);
end;$$;
revoke all on function public.aquarium_view_checkpoint(uuid,boolean,text) from public;
grant execute on function public.aquarium_view_checkpoint(uuid,boolean,text) to anon,authenticated;

-- Preserve the live compatibility function in full. Replace only repeated
-- nested old-class/student scans with maps built once per class. Fail closed
-- if a different server version cannot be patched; do not replace its rules.
do $optimize$
declare fn text; prior_scan text; student_scan text;
begin
 fn:=pg_get_functiondef('public.aquarium_account_keep_cosmetics()'::regprocedure);
 if position('previous_classes jsonb; previous_students jsonb;' in fn)=0 then
  prior_scan:=$old$if tg_op='UPDATE' then select c into prior from jsonb_array_elements(old.document->'classes') c where c->>'id'=cls->>'id' limit 1; end if;$old$;
  student_scan:=$old$select s into old_student from jsonb_array_elements(case when jsonb_typeof(prior->'students')='array' then prior->'students' else '[]'::jsonb end) s where s->>'id'=student->>'id' limit 1;$old$;
  if position('declare cls jsonb;' in fn)=0 or position(prior_scan in fn)=0 or position(student_scan in fn)=0 then raise exception 'Unrecognized aquarium compatibility function; no optimization applied';end if;
  fn:=replace(fn,'declare cls jsonb;','declare previous_classes jsonb; previous_students jsonb; cls jsonb;');
  fn:=replace(fn,E'begin\n for cls in',E'begin\n previous_classes:=\'{}\'::jsonb;\n if tg_op=\'UPDATE\' then select coalesce(jsonb_object_agg(c->>\'id\',c),\'{}\'::jsonb) into previous_classes from jsonb_array_elements(old.document->\'classes\') c;end if;\n for cls in');
  fn:=replace(fn,prior_scan,$new$prior:=previous_classes->(cls->>'id');$new$);
  fn:=replace(fn,$old$students:='[]';$old$,$new$select coalesce(jsonb_object_agg(s->>'id',s),'{}'::jsonb) into previous_students from jsonb_array_elements(case when jsonb_typeof(prior->'students')='array' then prior->'students' else '[]'::jsonb end) s;
  students:='[]';$new$);
  fn:=replace(fn,student_scan,$new$old_student:=previous_students->(student->>'id');$new$);
  if position($new$previous_classes:='{}'::jsonb;$new$ in fn)=0 then raise exception 'Compatibility map initialization did not match';end if;
  execute fn;
 end if;
 -- The v6 share trigger only needs appearance fields, not every pupil's
 -- complete daily history when it builds the canonical lookup map.
 fn:=pg_get_functiondef('public.aquarium_share_v6_appearance()'::regprocedure);
 if position($old$jsonb_object_agg(s->>'id',s)$old$ in fn)>0 then
  fn:=replace(fn,$old$jsonb_object_agg(s->>'id',s)$old$,$new$jsonb_object_agg(s->>'id',jsonb_build_object('species',s->'species','speciesCatalogVersion',s->'speciesCatalogVersion','cosmetics',s->'cosmetics'))$new$);
  execute fn;
 end if;
end;
$optimize$;
notify pgrst,'reload schema';
commit;
