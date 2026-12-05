-- Existing teacher/parent panels and teacher_agenda_states must be installed first.
-- Additive migration: does not change admin permissions, roles or existing links.
begin;

create table if not exists public.agenda_family_classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.user_profiles(id) on delete cascade,
  class_id text not null,
  invite_code text not null unique default upper(replace(gen_random_uuid()::text,'-','')),
  enabled boolean not null default true,
  unique(teacher_id,class_id)
);
create table if not exists public.agenda_family_links (
  id uuid primary key default gen_random_uuid(),
  family_class_id uuid not null references public.agenda_family_classes(id) on delete cascade,
  parent_id uuid not null references public.user_profiles(id) on delete cascade,
  child_claim text not null check(length(child_claim) between 1 and 180),
  school_no text not null default '' check(length(school_no)<=30),
  relationship text not null check(relationship in ('mother','father','guardian')),
  student_id text,
  status text not null default 'pending' check(status in ('pending','active','rejected','revoked')),
  verified_email text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists agenda_family_request_unique on public.agenda_family_links
  (family_class_id,parent_id,lower(child_claim),school_no) where status in ('pending','active');
create unique index if not exists agenda_family_parent_student_unique on public.agenda_family_links
  (family_class_id,parent_id,student_id) where status='active';
create table if not exists public.agenda_family_reports (
  id uuid primary key default gen_random_uuid(),
  family_class_id uuid not null references public.agenda_family_classes(id) on delete cascade,
  student_id text not null,
  exam_id text not null,
  revision integer not null default 1,
  status text not null default 'published' check(status in ('published','revoked')),
  snapshot jsonb not null,
  published_at timestamptz not null default now(),
  unique(family_class_id,student_id,exam_id)
);
create table if not exists public.agenda_family_recipients (
  report_id uuid not null references public.agenda_family_reports(id) on delete cascade,
  link_id uuid not null references public.agenda_family_links(id) on delete cascade,
  primary key(report_id,link_id)
);
create table if not exists public.agenda_family_reads (
  report_id uuid not null references public.agenda_family_reports(id) on delete cascade,
  parent_id uuid not null references public.user_profiles(id) on delete cascade,
  revision integer not null,
  read_at timestamptz not null default now(),
  primary key(report_id,parent_id)
);
create table if not exists public.agenda_family_preferences (
  parent_id uuid primary key references public.user_profiles(id) on delete cascade,
  email_enabled boolean not null default false
);
create table if not exists public.agenda_family_mail (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.agenda_family_reports(id) on delete cascade,
  link_id uuid not null references public.agenda_family_links(id) on delete cascade,
  revision integer not null,
  status text not null default 'pending' check(status in ('pending','leased','sent','suppressed','failed')),
  attempts integer not null default 0,
  lease_id uuid,
  available_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique(report_id,link_id,revision)
);
create index if not exists agenda_family_parent_idx on public.agenda_family_links(parent_id,status);
create index if not exists agenda_family_recipient_link_idx on public.agenda_family_recipients(link_id,report_id);
create index if not exists agenda_family_queue_idx on public.agenda_family_mail(status,available_at);

-- No direct client table writes or reads. Every entry point rechecks the account,
-- teacher ownership, recipient approval and the current source roster.
alter table public.agenda_family_classes enable row level security;
alter table public.agenda_family_links enable row level security;
alter table public.agenda_family_reports enable row level security;
alter table public.agenda_family_recipients enable row level security;
alter table public.agenda_family_reads enable row level security;
alter table public.agenda_family_preferences enable row level security;
alter table public.agenda_family_mail enable row level security;
revoke all on public.agenda_family_classes,public.agenda_family_links,public.agenda_family_reports,
  public.agenda_family_recipients,public.agenda_family_reads,public.agenda_family_preferences,
  public.agenda_family_mail from public,anon,authenticated;

create or replace function public.agenda_family_allowed(p_link uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.agenda_family_links l
    join public.agenda_family_classes c on c.id=l.family_class_id
    join public.user_profiles p on p.id=l.parent_id
    join auth.users u on u.id=p.id
    join public.user_profiles t on t.id=c.teacher_id
    join public.teacher_agenda_states a on a.user_id=c.teacher_id
    where l.id=p_link and l.status='active' and p.role='parent' and p.active
      and u.email_confirmed_at is not null and lower(u.email)=l.verified_email
      and t.role='teacher' and t.active and t.approval_status='active'
      and exists(select 1 from jsonb_array_elements(a.agenda_state->'classes') x where x->>'id'=c.class_id)
      and exists(select 1 from jsonb_array_elements(a.agenda_state->'students') s
        where s->>'id'=l.student_id and s->>'classId'=c.class_id));
$$;
revoke all on function public.agenda_family_allowed(uuid) from public,anon,authenticated;

create or replace function public.agenda_family_invite(p_class_id text,p_rotate boolean default false,p_enabled boolean default true)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.agenda_family_classes;
begin
  if not public.current_user_is_teacher() or auth.uid() is null then raise exception 'Ogretmen onayi gerekli' using errcode='42501'; end if;
  perform 1 from public.teacher_agenda_states a where a.user_id=auth.uid()
    and exists(select 1 from jsonb_array_elements(a.agenda_state->'classes') x where x->>'id'=p_class_id);
  if not found then raise exception 'Ajanda sinifi bulunamadi' using errcode='42501'; end if;
  insert into public.agenda_family_classes(teacher_id,class_id,enabled) values(auth.uid(),p_class_id,p_enabled)
    on conflict(teacher_id,class_id) do update set enabled=excluded.enabled returning * into c;
  if p_rotate then update public.agenda_family_classes set invite_code=upper(replace(gen_random_uuid()::text,'-','')) where id=c.id returning * into c; end if;
  return jsonb_build_object('code',c.invite_code,'enabled',c.enabled);
end; $$;

create or replace function public.agenda_family_request(p_code text,p_child_name text,p_school_no text,p_relationship text)
returns uuid language plpgsql security definer set search_path='' as $$
declare c public.agenda_family_classes; result uuid;
begin
  if not exists(select 1 from public.user_profiles where id=auth.uid() and role='parent' and active) then
    raise exception 'Aktif veli hesabi gerekli' using errcode='42501'; end if;
  if length(btrim(p_child_name)) not between 1 and 180 or length(p_school_no)>30 or p_relationship not in ('mother','father','guardian') then raise exception 'Gecersiz basvuru'; end if;
  -- Lock the account to serialize/rate-limit requests; no student roster lookup.
  perform 1 from public.user_profiles where id=auth.uid() for update;
  if (select count(*) from public.agenda_family_links where parent_id=auth.uid() and created_at>now()-interval '1 hour')>=10 then raise exception 'Cok fazla basvuru. Daha sonra deneyin.'; end if;
  select * into c from public.agenda_family_classes where invite_code=upper(regexp_replace(p_code,'[^a-zA-Z0-9]','','g')) and enabled;
  if not found then raise exception 'Davet kodu gecersiz veya kapali'; end if;
  if not exists(select 1 from public.user_profiles where id=c.teacher_id and role='teacher' and approval_status='active' and active) then raise exception 'Davet kodu gecersiz veya kapali'; end if;
  insert into public.agenda_family_links(family_class_id,parent_id,child_claim,school_no,relationship)
    values(c.id,auth.uid(),btrim(p_child_name),btrim(coalesce(p_school_no,'')),p_relationship)
    returning id into result;
  return result;
end; $$;

create or replace function public.agenda_family_review(p_link_id uuid,p_student_id text,p_status text)
returns void language plpgsql security definer set search_path='' as $$
declare l public.agenda_family_links; c public.agenda_family_classes; email text;
begin
  if not public.current_user_is_teacher() then raise exception 'Yetki yok' using errcode='42501'; end if;
  select c0.* into c from public.agenda_family_classes c0 join public.agenda_family_links l0 on l0.family_class_id=c0.id
    where l0.id=p_link_id and c0.teacher_id=auth.uid() for update of c0;
  if not found then raise exception 'Yetki yok' using errcode='42501'; end if;
  select * into l from public.agenda_family_links where id=p_link_id for update;
  if p_status not in ('active','rejected','revoked') then raise exception 'Gecersiz durum'; end if;
  if p_status='active' then
    if not exists(select 1 from public.teacher_agenda_states a,jsonb_array_elements(a.agenda_state->'students') s
      where a.user_id=auth.uid() and s->>'id'=p_student_id and s->>'classId'=c.class_id) then raise exception 'Ogrenci bu sinifta degil'; end if;
    select lower(u.email) into email from auth.users u join public.user_profiles p on p.id=u.id
      where u.id=l.parent_id and u.email_confirmed_at is not null and p.role='parent' and p.active;
    if email is null then raise exception 'Veli e-posta hesabi dogrulanmamis veya pasif'; end if;
    if (select count(*) from public.agenda_family_links where family_class_id=c.id and student_id=p_student_id and status='active' and id<>l.id)>=2 then
      raise exception 'Bu ogrenci icin iki veli bagli. Once yanlis baglantiyi kaldirin.'; end if;
  end if;
  update public.agenda_family_links set status=p_status,student_id=case when p_status='active' then p_student_id else student_id end,
    verified_email=case when p_status='active' then email else verified_email end,reviewed_at=now() where id=l.id;
end; $$;

create or replace function public.agenda_family_teacher(p_class_id text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.agenda_family_classes; links jsonb; reports jsonb;
begin
  if not public.current_user_is_teacher() then raise exception 'Yetki yok' using errcode='42501'; end if;
  select * into c from public.agenda_family_classes where teacher_id=auth.uid() and class_id=p_class_id;
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'parent_id',l.parent_id,'parent_name',p.full_name,'email',u.email,
    'email_confirmed',u.email_confirmed_at is not null,'claim',l.child_claim,'school_no',l.school_no,'relationship',l.relationship,
    'student_id',l.student_id,'status',l.status,'allowed',public.agenda_family_allowed(l.id)) order by l.created_at desc),'[]') into links
    from public.agenda_family_links l join public.user_profiles p on p.id=l.parent_id join auth.users u on u.id=p.id where l.family_class_id=c.id;
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'student_id',r.student_id,'exam_id',r.exam_id,'title',r.snapshot->>'exam_name',
    'student_name',r.snapshot->>'student_name','status',r.status,'published_at',r.published_at,'revision',r.revision,
    'recipients',(select count(*) from public.agenda_family_recipients where report_id=r.id)) order by r.published_at desc),'[]') into reports
    from public.agenda_family_reports r where r.family_class_id=c.id;
  return jsonb_build_object('invite',case when c.id is null then null else jsonb_build_object('code',c.invite_code,'enabled',c.enabled) end,'links',links,'reports',reports);
end; $$;

-- Copy only permitted numeric academic fields. Never copy free-form result JSON,
-- participant lists, photos, family/health/contact data or internal teacher notes.
create or replace function public.agenda_family_metrics(p_result jsonb,p_fields jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare result jsonb:='{}'; k text; v jsonb;
begin
  foreach k in array array['percent','d','y','b','net','score','maxScore','questionCount'] loop
    if k='percent' or (k in ('d','y','b','net','questionCount') and p_fields->'counts'='true'::jsonb)
      or (k in ('score','maxScore') and p_fields->'score'='true'::jsonb) then
      v:=p_result->k;
      if jsonb_typeof(v)='number' and (v::text)::numeric between 0 and 100000 then result:=result||jsonb_build_object(k,v); end if;
    end if;
  end loop;
  return result;
end; $$;
revoke all on function public.agenda_family_metrics(jsonb,jsonb) from public,anon,authenticated;

create or replace function public.agenda_family_publish(p_class_id text,p_student_ids text[],p_exam_ids text[],p_link_ids uuid[],
  p_fields jsonb,p_note text,p_revision timestamptz,p_notify boolean default true)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.agenda_family_classes; a jsonb; rev timestamptz; s jsonb; e jsonb; res jsonb; snap jsonb;
  sid text; eid text; subject record; subjects jsonb; r public.agenda_family_reports; lid uuid;
  mean numeric; rank integer; n integer; published integer:=0; recipients integer:=0;
begin
  if not public.current_user_is_teacher() or auth.uid() is null then raise exception 'Yetki yok' using errcode='42501'; end if;
  if coalesce(cardinality(p_student_ids),0) not between 1 and 500 or coalesce(cardinality(p_exam_ids),0) not between 1 and 50
    or cardinality(p_student_ids)*cardinality(p_exam_ids)>500 or coalesce(cardinality(p_link_ids),0) not between 1 and 1000
    or length(coalesce(p_note,''))>2000 or jsonb_typeof(p_fields)<>'object' then raise exception 'Gecersiz paylasim secimi'; end if;
  select * into c from public.agenda_family_classes where teacher_id=auth.uid() and class_id=p_class_id for update;
  if not found then raise exception 'Once sinif davetini olusturun'; end if;
  select agenda_state,updated_at into a,rev from public.teacher_agenda_states where user_id=auth.uid() for share;
  if rev is distinct from p_revision then raise exception 'Ajanda degisti. Bulut kaydini yenileyin.' using errcode='40001'; end if;
  if not exists(select 1 from jsonb_array_elements(a->'classes') x where x->>'id'=p_class_id) then raise exception 'Sinif bulunamadi'; end if;
  foreach lid in array p_link_ids loop
    if not exists(select 1 from public.agenda_family_links where id=lid and family_class_id=c.id and student_id=any(p_student_ids)
      and public.agenda_family_allowed(id)) then raise exception 'Veli onayi veya ogrenci eslesmesi gecersiz' using errcode='42501'; end if;
  end loop;
  for sid in select distinct unnest(p_student_ids) loop
    select x into s from jsonb_array_elements(a->'students') x where x->>'id'=sid and x->>'classId'=p_class_id;
    if s is null then raise exception 'Ogrenci sinifa ait degil' using errcode='42501'; end if;
    -- Students with no selected, approved recipient are skipped, never broadly shared.
    if not exists(select 1 from public.agenda_family_links where id=any(p_link_ids) and student_id=sid and family_class_id=c.id) then continue; end if;
    for eid in select distinct unnest(p_exam_ids) loop
      select x into e from jsonb_array_elements(a->'exams') x where x->>'id'=eid and x->>'classId'=p_class_id;
      if e is null then raise exception 'Sinav sinifa ait degil' using errcode='42501'; end if;
      res:=e->'results'->sid;
      if jsonb_typeof(res->'total'->'percent') is distinct from 'number' then continue; end if;
      if (res->'total'->>'percent')::numeric not between 0 and 100 then continue; end if;
      subjects:='{}';
      if p_fields->'subjects'='true'::jsonb then
        for subject in select * from jsonb_each(coalesce(res->'subjects','{}')) loop
          if jsonb_typeof(subject.value->'percent')='number' and (subject.value->>'percent')::numeric between 0 and 100 then
            subjects:=subjects||jsonb_build_object(left(subject.key,100),public.agenda_family_metrics(subject.value,p_fields));
          end if;
        end loop;
      end if;
      snap:=jsonb_build_object('student_name',left(concat_ws(' ',s->>'firstName',s->>'lastName'),180),
        'class_name',(select x->>'name' from jsonb_array_elements(a->'classes') x where x->>'id'=p_class_id limit 1),
        'exam_name',left(e->>'name',180),'exam_date',left(e->>'date',10),'exam_type',left(e->>'type',100),
        'total',public.agenda_family_metrics(res->'total',p_fields),'subjects',subjects);
      if p_fields->'note'='true'::jsonb and btrim(coalesce(p_note,''))<>'' then snap:=snap||jsonb_build_object('note',p_note); end if;
      if p_fields->'class_average'='true'::jsonb or p_fields->'rank'='true'::jsonb then
        select count(*),avg((v.value->'total'->>'percent')::numeric),1+count(*) filter(where (v.value->'total'->>'percent')::numeric>(res->'total'->>'percent')::numeric)
          into n,mean,rank from jsonb_each(e->'results') v
          where jsonb_typeof(v.value->'total'->'percent')='number'
            and (v.value->'total'->>'percent')::numeric between 0 and 100
            and exists(select 1 from jsonb_array_elements(a->'students') x where x->>'classId'=p_class_id and x->>'id'=v.key);
        if n>=5 then
          if p_fields->'class_average'='true'::jsonb then snap:=snap||jsonb_build_object('class_average',mean); end if;
          if p_fields->'rank'='true'::jsonb then snap:=snap||jsonb_build_object('rank',rank,'participant_count',n); end if;
        end if;
      end if;
      insert into public.agenda_family_reports(family_class_id,student_id,exam_id,snapshot) values(c.id,sid,eid,snap)
        on conflict(family_class_id,student_id,exam_id) do update set snapshot=excluded.snapshot,revision=agenda_family_reports.revision+1,status='published',published_at=now() returning * into r;
      delete from public.agenda_family_recipients where report_id=r.id;
      for lid in select id from public.agenda_family_links where id=any(p_link_ids) and student_id=sid and family_class_id=c.id loop
        insert into public.agenda_family_recipients values(r.id,lid);
        recipients:=recipients+1;
        if p_notify then
          insert into public.agenda_family_mail(report_id,link_id,revision)
            select r.id,lid,r.revision from public.agenda_family_links l join public.agenda_family_preferences p on p.parent_id=l.parent_id
              where l.id=lid and p.email_enabled on conflict do nothing;
        end if;
      end loop;
      published:=published+1;
    end loop;
  end loop;
  return jsonb_build_object('published',published,'recipients',recipients);
end; $$;

create or replace function public.agenda_family_revoke(p_report_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.agenda_family_reports r set status='revoked' from public.agenda_family_classes c
    where r.id=p_report_id and c.id=r.family_class_id and c.teacher_id=auth.uid() and public.current_user_is_teacher();
  if not found then raise exception 'Yetki yok' using errcode='42501'; end if;
end; $$;

create or replace function public.agenda_family_visible(p_report_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.agenda_family_reports r join public.agenda_family_recipients x on x.report_id=r.id
    join public.agenda_family_links l on l.id=x.link_id where r.id=p_report_id and r.status='published'
      and l.parent_id=auth.uid() and l.student_id=r.student_id and l.family_class_id=r.family_class_id and public.agenda_family_allowed(l.id));
$$;
revoke all on function public.agenda_family_visible(uuid) from public,anon,authenticated;

create or replace function public.agenda_family_parent()
returns jsonb language plpgsql security definer set search_path='' as $$
declare links jsonb; reports jsonb;
begin
  if not exists(select 1 from public.user_profiles where id=auth.uid() and role='parent' and active) then raise exception 'Veli girisi gerekli' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'claim',l.child_claim,'relationship',l.relationship,'status',l.status,
    'allowed',public.agenda_family_allowed(l.id),'student_name',case when public.agenda_family_allowed(l.id) then
      (select concat_ws(' ',s->>'firstName',s->>'lastName') from public.teacher_agenda_states a,jsonb_array_elements(a.agenda_state->'students') s where a.user_id=c.teacher_id and s->>'id'=l.student_id and s->>'classId'=c.class_id limit 1) else null end)
    order by l.created_at desc),'[]') into links from public.agenda_family_links l join public.agenda_family_classes c on c.id=l.family_class_id where l.parent_id=auth.uid();
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'title',r.snapshot->>'exam_name','student_name',r.snapshot->>'student_name',
    'link_id',(select l.id from public.agenda_family_recipients x join public.agenda_family_links l on l.id=x.link_id where x.report_id=r.id and l.parent_id=auth.uid() and public.agenda_family_allowed(l.id) limit 1),
    'exam_date',r.snapshot->>'exam_date','published_at',r.published_at,'revision',r.revision,'unread',coalesce(rd.revision,0)<r.revision)
    order by r.published_at desc),'[]') into reports from public.agenda_family_reports r
    left join public.agenda_family_reads rd on rd.report_id=r.id and rd.parent_id=auth.uid()
    where r.id in (select x.report_id from public.agenda_family_recipients x join public.agenda_family_links l on l.id=x.link_id where l.parent_id=auth.uid())
      and public.agenda_family_visible(r.id);
  return jsonb_build_object('links',links,'reports',reports,'email_enabled',coalesce((select email_enabled from public.agenda_family_preferences where parent_id=auth.uid()),false));
end; $$;

create or replace function public.agenda_family_read(p_report_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.agenda_family_reports;
begin
  if not public.agenda_family_visible(p_report_id) then raise exception 'Bu karneye erisim izni yok' using errcode='42501'; end if;
  select * into r from public.agenda_family_reports where id=p_report_id;
  insert into public.agenda_family_reads(report_id,parent_id,revision) values(r.id,auth.uid(),r.revision)
    on conflict(report_id,parent_id) do update set revision=excluded.revision,read_at=now();
  return r.snapshot||jsonb_build_object('published_at',r.published_at,'revision',r.revision);
end; $$;

create or replace function public.agenda_family_preference(p_email_enabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.user_profiles p join auth.users u on u.id=p.id where p.id=auth.uid() and p.role='parent' and p.active and u.email_confirmed_at is not null) then raise exception 'Dogrulanmis veli hesabi gerekli' using errcode='42501'; end if;
  insert into public.agenda_family_preferences values(auth.uid(),p_email_enabled)
    on conflict(parent_id) do update set email_enabled=excluded.email_enabled;
end; $$;

create or replace function public.agenda_family_leave(p_link_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.agenda_family_links set status='revoked' where id=p_link_id and parent_id=auth.uid();
  if not found then raise exception 'Yetki yok' using errcode='42501'; end if;
end; $$;

-- Email worker has no arbitrary recipient/content input. A lease rechecks current
-- consent, approval, email ownership and publication before exposing an address.
create or replace function public.agenda_family_mail_claim()
returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.agenda_family_mail; email text; batch jsonb:='[]'; lease uuid;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Yetki yok' using errcode='42501'; end if;
  for q in select * from public.agenda_family_mail where status in ('pending','leased') and available_at<=now()
    order by created_at limit 10 for update skip locked loop
    email:=null;
    select u.email into email from public.agenda_family_links l join auth.users u on u.id=l.parent_id
      join public.agenda_family_preferences p on p.parent_id=l.parent_id and p.email_enabled
      join public.agenda_family_reports r on r.id=q.report_id and r.status='published' and r.revision=q.revision
      join public.agenda_family_recipients x on x.report_id=r.id and x.link_id=l.id
      where l.id=q.link_id and public.agenda_family_allowed(l.id);
    if email is null or q.attempts>=5 or q.created_at<now()-interval '23 hours' then
      update public.agenda_family_mail set status='suppressed' where id=q.id; continue;
    end if;
    lease:=gen_random_uuid();
    update public.agenda_family_mail set status='leased',attempts=attempts+1,lease_id=lease,available_at=now()+interval '10 minutes' where id=q.id;
    batch:=batch||jsonb_build_array(jsonb_build_object('id',q.id,'lease_id',lease,'email',email));
  end loop;
  return batch;
end; $$;

create or replace function public.agenda_family_mail_finish(p_id uuid,p_lease_id uuid,p_sent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Yetki yok' using errcode='42501'; end if;
  update public.agenda_family_mail set status=case when p_sent then 'sent' when attempts>=5 then 'failed' else 'pending' end,
    sent_at=case when p_sent then now() else null end,available_at=now()+interval '15 minutes',lease_id=null
    where id=p_id and lease_id=p_lease_id and status='leased';
end; $$;

revoke all on function public.agenda_family_invite(text,boolean,boolean),public.agenda_family_request(text,text,text,text),
 public.agenda_family_review(uuid,text,text),public.agenda_family_teacher(text),
 public.agenda_family_publish(text,text[],text[],uuid[],jsonb,text,timestamptz,boolean),public.agenda_family_revoke(uuid),
 public.agenda_family_parent(),public.agenda_family_read(uuid),public.agenda_family_preference(boolean),public.agenda_family_leave(uuid),
 public.agenda_family_mail_claim(),public.agenda_family_mail_finish(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.agenda_family_invite(text,boolean,boolean),public.agenda_family_request(text,text,text,text),
 public.agenda_family_review(uuid,text,text),public.agenda_family_teacher(text),
 public.agenda_family_publish(text,text[],text[],uuid[],jsonb,text,timestamptz,boolean),public.agenda_family_revoke(uuid),
 public.agenda_family_parent(),public.agenda_family_read(uuid),public.agenda_family_preference(boolean),public.agenda_family_leave(uuid) to authenticated;
grant execute on function public.agenda_family_mail_claim(),public.agenda_family_mail_finish(uuid,uuid,boolean) to service_role;
commit;
