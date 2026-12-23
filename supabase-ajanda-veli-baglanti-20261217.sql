-- Öğretmen Ajandası: veli için QR davet ve PIN'li özel bağlantı (17 Aralık 2026)
-- Önce supabase-ajanda-veli-karne-20261206.sql kurulu olmalı. Ek (additive) geçiştir:
-- mevcut tabloları, yetkileri, veli bağlantılarını ve yayınlanmış karneleri değiştirmez.
-- Tekrar çalıştırılabilir. (17 Ara güncellemeleri: ders bazında sınıf ortalaması; öğretmenin bağlantı,
-- QR ve PIN'i sonradan yeniden görebilmesi; bağlantı silme.)
--
-- Güvenlik ilkeleri:
-- * Bağlantı anahtarı ile aranırken SHA-256 özeti kullanılır. Öğretmenin bağlantıyı ve PIN'i sonradan yeniden
--   görebilmesi için açık değerler de saklanır; tabloya doğrudan erişim yoktur, yalnızca sahibi olan öğretmen
--   agenda_family_access_list ile görür. İptal edilen bağlantının açık değerleri silinir.
-- * Hesapsız görüntüleme 4 haneli PIN ister; 5 hatalı denemede bağlantı kilitlenir.
-- * Veliye yalnızca öğretmenin açtığı alanlar ve yalnızca o öğrencinin akademik sonuçları gider.
--   Sağlık, aile, iletişim ve öğretmen notları hiçbir koşulda dönmez. Öğrenci fotoğrafı (23 Ara) öğretmen
--   bağlantıda kapatmadıkça yalnızca resim verisi olarak döner.
-- * Ziyaret kaydı (23 Ara): her açılış rastgele bir ziyaret ve cihaz anahtarıyla sayılır, sayfada geçen süre
--   gerçek zamandan hızlı artamaz. Kişisel bilgi (IP, tarayıcı) saklanmaz.
begin;

create table if not exists public.agenda_family_access (
  id uuid primary key default gen_random_uuid(),
  family_class_id uuid not null references public.agenda_family_classes(id) on delete cascade,
  student_id text not null check (length(student_id) between 1 and 120),
  kind text not null check (kind in ('invite', 'view')),
  token_hash text not null unique,
  pin_hash text,
  fields jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  max_uses integer check (max_uses is null or max_uses between 1 and 10),
  use_count integer not null default 0,
  failed_attempts integer not null default 0,
  locked_at timestamptz,
  revoked_at timestamptz,
  last_opened_at timestamptz,
  open_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists agenda_family_access_student_idx on public.agenda_family_access (family_class_id, student_id);
alter table public.agenda_family_access enable row level security;
revoke all on table public.agenda_family_access from public, anon, authenticated;
alter table public.agenda_family_access add column if not exists token_plain text;
alter table public.agenda_family_access add column if not exists pin_plain text;

-- Veli karnesi ziyaretleri: kaç kez, kaç farklı cihazdan açıldı ve ne kadar süre okundu.
create table if not exists public.agenda_family_access_visits (
  id uuid primary key default gen_random_uuid(),
  access_id uuid not null references public.agenda_family_access(id) on delete cascade,
  visit_key text not null check (visit_key ~ '^[a-f0-9-]{16,64}$'),
  device_key text check (device_key is null or device_key ~ '^[a-f0-9-]{16,64}$'),
  opened_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  seconds integer not null default 0 check (seconds between 0 and 14400),
  unique (access_id, visit_key)
);
create index if not exists agenda_family_access_visits_access_idx on public.agenda_family_access_visits (access_id);
alter table public.agenda_family_access_visits enable row level security;
revoke all on table public.agenda_family_access_visits from public, anon, authenticated;

create or replace function public.agenda_family_access_hash(p_value text)
returns text language sql immutable set search_path = '' as $$
  select encode(pg_catalog.sha256(pg_catalog.convert_to(coalesce(p_value, ''), 'UTF8')), 'hex');
$$;
revoke all on function public.agenda_family_access_hash(text) from public, anon, authenticated;

-- Yalnızca bilinen anahtarları true/false olarak saklar.
create or replace function public.agenda_family_access_fields(p_fields jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare result jsonb := '{}'::jsonb; k text; cats jsonb;
begin
  foreach k in array array['exams','subjects','counts','class_average','rank','attendance','books','comment','photo'] loop
    result := result || jsonb_build_object(k, coalesce(p_fields -> k = 'true'::jsonb, false));
  end loop;
  -- İsteğe bağlı sınav türü filtresi. Yoksa (eski bağlantılar) tüm türler gösterilir.
  if jsonb_typeof(p_fields -> 'categories') = 'array' then
    select coalesce(jsonb_agg(distinct x), '[]'::jsonb) into cats from jsonb_array_elements_text(p_fields -> 'categories') x
      where x in ('general', 'individual', 'bilsem', 'subject', 'other');
    if jsonb_array_length(cats) between 1 and 4 then result := result || jsonb_build_object('categories', cats); end if;
  end if;
  return result;
end; $$;

-- Ajandadaki examCategory() ile aynı kural: kayıtlı tür yoksa sınav adı/türünden çıkarılır.
create or replace function public.agenda_exam_category(e jsonb)
returns text language plpgsql immutable set search_path = '' as $$
declare label text;
begin
  if e ->> 'category' in ('general', 'individual', 'bilsem', 'subject', 'other') then return e ->> 'category'; end if;
  label := upper(translate(coalesce(e ->> 'type', ''), 'çğıöşüâîûÇĞİÖŞÜÂÎÛ', 'cgiosuaiuCGIOSUAIU'));
  if label ~ '\mBILSEM\M' then return 'bilsem'; end if;
  if label ~ '\mBIREYSEL\M' then return 'individual'; end if;
  if label ~ '\m(DERS BAZLI|KAZANIM)\M' then return 'subject'; end if;
  if btrim(label) = '' or label ~ '\mDENEME\M' then return 'general'; end if;
  return 'other';
end; $$;
revoke all on function public.agenda_exam_category(jsonb) from public, anon, authenticated;
revoke all on function public.agenda_family_access_fields(jsonb) from public, anon, authenticated;

create or replace function public.agenda_family_access_create(p_class_id text, p_student_ids text[], p_kind text, p_days integer, p_fields jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.agenda_family_classes; a jsonb; sid text; tok text; pin text; acc public.agenda_family_access;
  out jsonb := '[]'::jsonb; f jsonb := public.agenda_family_access_fields(coalesce(p_fields, '{}'::jsonb));
begin
  if auth.uid() is null or not public.current_user_is_teacher() then raise exception 'Ogretmen onayi gerekli' using errcode = '42501'; end if;
  if p_kind not in ('invite', 'view') or coalesce(cardinality(p_student_ids), 0) not between 1 and 200
    or p_days is null or p_days not between 1 and (case when p_kind = 'invite' then 60 else 400 end) then
    raise exception 'Gecersiz baglanti secimi';
  end if;
  select agenda_state into a from public.teacher_agenda_states where user_id = auth.uid();
  if a is null or not exists (select 1 from jsonb_array_elements(a -> 'classes') x where x ->> 'id' = p_class_id) then
    raise exception 'Ajanda sinifi bulunamadi' using errcode = '42501';
  end if;
  insert into public.agenda_family_classes (teacher_id, class_id) values (auth.uid(), p_class_id)
    on conflict (teacher_id, class_id) do nothing;
  select * into c from public.agenda_family_classes where teacher_id = auth.uid() and class_id = p_class_id for update;
  -- Kısa sürede toplu üretimi sınırla (bir sınıfa saatte en çok 400 bağlantı).
  if (select count(*) from public.agenda_family_access where family_class_id = c.id and created_at > now() - interval '1 hour') > 400 then
    raise exception 'Cok fazla baglanti olusturuldu. Daha sonra deneyin.';
  end if;
  for sid in select distinct unnest(p_student_ids) loop
    if not exists (select 1 from jsonb_array_elements(a -> 'students') s where s ->> 'id' = sid and s ->> 'classId' = p_class_id) then
      raise exception 'Ogrenci bu sinifta degil' using errcode = '42501';
    end if;
    if p_kind = 'view' then
      -- Öğrenci başına tek etkin görüntüleme bağlantısı: yenisi eskisini iptal eder.
      update public.agenda_family_access set revoked_at = now(), token_plain = null, pin_plain = null
        where family_class_id = c.id and student_id = sid and kind = 'view' and revoked_at is null;
    end if;
    tok := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    pin := case when p_kind = 'view' then lpad(((('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 10000)::text, 4, '0') else null end;
    insert into public.agenda_family_access (family_class_id, student_id, kind, token_hash, token_plain, pin_plain, fields, expires_at, max_uses)
      values (c.id, sid, p_kind, public.agenda_family_access_hash(tok), tok, pin, case when p_kind = 'view' then f else '{}'::jsonb end,
              now() + make_interval(days => p_days), case when p_kind = 'invite' then 1 else null end)
      returning * into acc;
    if pin is not null then
      update public.agenda_family_access set pin_hash = public.agenda_family_access_hash(acc.id::text || ':' || pin) where id = acc.id;
    end if;
    out := out || jsonb_build_array(jsonb_build_object('id', acc.id, 'student_id', sid, 'kind', p_kind, 'token', tok, 'pin', pin, 'expires_at', acc.expires_at));
  end loop;
  return out;
end; $$;

create or replace function public.agenda_family_access_list(p_class_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.current_user_is_teacher() then raise exception 'Yetki yok' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'student_id', x.student_id, 'kind', x.kind, 'fields', x.fields,
      'expires_at', x.expires_at, 'use_count', x.use_count, 'max_uses', x.max_uses, 'open_count', x.open_count,
      'last_opened_at', x.last_opened_at, 'locked', x.locked_at is not null, 'revoked', x.revoked_at is not null,
      'created_at', x.created_at,
      'visit_count', (select count(*) from public.agenda_family_access_visits v where v.access_id = x.id),
      'device_count', (select count(distinct v.device_key) from public.agenda_family_access_visits v where v.access_id = x.id),
      'total_seconds', (select coalesce(sum(v.seconds), 0) from public.agenda_family_access_visits v where v.access_id = x.id),
      'last_seen_at', (select max(v.last_seen_at) from public.agenda_family_access_visits v where v.access_id = x.id),
      'token', case when x.revoked_at is null then x.token_plain end,
      'pin', case when x.revoked_at is null then x.pin_plain end) order by x.created_at desc)
    from public.agenda_family_access x join public.agenda_family_classes c on c.id = x.family_class_id
    where c.teacher_id = auth.uid() and c.class_id = p_class_id
      and (x.revoked_at is null or x.revoked_at > now() - interval '30 days')), '[]'::jsonb);
end; $$;

create or replace function public.agenda_family_access_revoke(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.current_user_is_teacher() then raise exception 'Yetki yok' using errcode = '42501'; end if;
  update public.agenda_family_access x set revoked_at = coalesce(x.revoked_at, now()), token_plain = null, pin_plain = null
    from public.agenda_family_classes c where x.id = p_id and c.id = x.family_class_id and c.teacher_id = auth.uid();
  if not found then raise exception 'Yetki yok' using errcode = '42501'; end if;
end; $$;

-- Öğretmen bağlantıyı listeden tamamen silebilir (silinen bağlantı artık açılmaz).
create or replace function public.agenda_family_access_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.current_user_is_teacher() then raise exception 'Yetki yok' using errcode = '42501'; end if;
  delete from public.agenda_family_access x using public.agenda_family_classes c
    where x.id = p_id and c.id = x.family_class_id and c.teacher_id = auth.uid();
  if not found then raise exception 'Yetki yok' using errcode = '42501'; end if;
end; $$;

-- Hesabıyla giriş yapmış veli, öğretmenin verdiği QR davetini kullanır. Öğretmen daveti
-- öğrenciye özel ürettiği için ayrıca onay gerekmez; davet tek kullanımlıktır.
create or replace function public.agenda_family_access_redeem(p_token text, p_relationship text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare acc public.agenda_family_access; c public.agenda_family_classes; s jsonb; email text; link uuid; existing uuid; name text;
begin
  if p_relationship not in ('mother', 'father', 'guardian') then raise exception 'Yakinlik secin'; end if;
  select lower(u.email) into email from auth.users u join public.user_profiles p on p.id = u.id
    where u.id = auth.uid() and p.role = 'parent' and p.active and u.email_confirmed_at is not null;
  if email is null then raise exception 'E-postasi dogrulanmis aktif veli hesabi gerekli' using errcode = '42501'; end if;
  select * into acc from public.agenda_family_access where token_hash = public.agenda_family_access_hash(p_token) and kind = 'invite' for update;
  if not found or acc.revoked_at is not null or acc.expires_at < now() or acc.use_count >= coalesce(acc.max_uses, 1) then
    raise exception 'Davet gecersiz, kullanilmis veya suresi dolmus';
  end if;
  select * into c from public.agenda_family_classes where id = acc.family_class_id and enabled;
  if not found or not exists (select 1 from public.user_profiles where id = c.teacher_id and role = 'teacher' and active and approval_status = 'active') then
    raise exception 'Davet gecersiz, kullanilmis veya suresi dolmus';
  end if;
  select x into s from public.teacher_agenda_states a, jsonb_array_elements(a.agenda_state -> 'students') x
    where a.user_id = c.teacher_id and x ->> 'id' = acc.student_id and x ->> 'classId' = c.class_id limit 1;
  if s is null then raise exception 'Ogrenci artik bu sinifta degil'; end if;
  name := left(btrim(concat_ws(' ', s ->> 'firstName', s ->> 'lastName')), 180);
  select id into existing from public.agenda_family_links
    where family_class_id = c.id and parent_id = auth.uid() and student_id = acc.student_id and status = 'active';
  if existing is null then
    if (select count(*) from public.agenda_family_links where family_class_id = c.id and student_id = acc.student_id and status = 'active') >= 2 then
      raise exception 'Bu ogrenci icin iki veli bagli. Ogretmeninizle iletisime gecin.';
    end if;
    -- Aynı ad ve numarayla bekleyen eski başvuru varsa onu etkinleştir, yoksa yeni bağlantı aç.
    update public.agenda_family_links set status = 'active', student_id = acc.student_id, verified_email = email,
        relationship = p_relationship, reviewed_at = now()
      where family_class_id = c.id and parent_id = auth.uid() and status = 'pending'
        and lower(child_claim) = lower(coalesce(nullif(name, ''), 'Ogrenci')) and school_no = left(coalesce(s ->> 'schoolNo', ''), 30)
      returning id into link;
    if link is null then
      insert into public.agenda_family_links (family_class_id, parent_id, child_claim, school_no, relationship, student_id, status, verified_email, reviewed_at)
        values (c.id, auth.uid(), coalesce(nullif(name, ''), 'Ogrenci'), left(coalesce(s ->> 'schoolNo', ''), 30), p_relationship, acc.student_id, 'active', email, now())
        returning id into link;
    end if;
  else
    link := existing;
  end if;
  update public.agenda_family_access set use_count = use_count + 1, last_opened_at = now(), open_count = open_count + 1 where id = acc.id;
  return jsonb_build_object('link_id', link, 'student_name', name);
end; $$;

-- Hesapsız görüntüleme. Hata durumlarında istisna yerine yanıt döner; böylece hatalı PIN sayacı geri alınmaz.
create or replace function public.agenda_family_access_view(p_token text, p_pin text, p_visit text, p_device text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  acc public.agenda_family_access; c public.agenda_family_classes; a jsonb; s jsonb; f jsonb; t public.user_profiles;
  e jsonb; res jsonb; subjects jsonb; subject record; item jsonb; exams jsonb := '[]'::jsonb; books jsonb := '[]'::jsonb; show_rank boolean; cat text;
  att jsonb := '{}'::jsonb; mean numeric; rank integer; n integer; status text; rec jsonb;
  sm jsonb; sn integer; smean numeric;
begin
  if p_token is null or length(p_token) not between 32 and 128 then return jsonb_build_object('error', 'invalid'); end if;
  select * into acc from public.agenda_family_access where token_hash = public.agenda_family_access_hash(p_token) and kind = 'view' for update;
  if not found or acc.revoked_at is not null then return jsonb_build_object('error', 'invalid'); end if;
  if acc.expires_at < now() then return jsonb_build_object('error', 'expired'); end if;
  if acc.locked_at is not null then return jsonb_build_object('error', 'locked'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' or acc.pin_hash is distinct from public.agenda_family_access_hash(acc.id::text || ':' || p_pin) then
    update public.agenda_family_access set failed_attempts = failed_attempts + 1,
        locked_at = case when failed_attempts + 1 >= 5 then now() else null end
      where id = acc.id returning * into acc;
    return jsonb_build_object('error', case when acc.locked_at is not null then 'locked' else 'pin' end, 'remaining', greatest(0, 5 - acc.failed_attempts));
  end if;
  select * into c from public.agenda_family_classes where id = acc.family_class_id and enabled;
  select * into t from public.user_profiles where id = c.teacher_id and role = 'teacher' and active and approval_status = 'active';
  if c.id is null or t.id is null then return jsonb_build_object('error', 'invalid'); end if;
  select agenda_state into a from public.teacher_agenda_states where user_id = c.teacher_id;
  select x into s from jsonb_array_elements(a -> 'students') x where x ->> 'id' = acc.student_id and x ->> 'classId' = c.class_id limit 1;
  if s is null then return jsonb_build_object('error', 'invalid'); end if;
  update public.agenda_family_access set failed_attempts = 0, open_count = open_count + 1, last_opened_at = now() where id = acc.id;
  if p_visit ~ '^[a-f0-9-]{16,64}$' then
    insert into public.agenda_family_access_visits (access_id, visit_key, device_key)
      values (acc.id, p_visit, case when p_device ~ '^[a-f0-9-]{16,64}$' then p_device end)
      on conflict (access_id, visit_key) do nothing;
  end if;
  f := acc.fields;

  if f -> 'exams' = 'true'::jsonb or f -> 'books' = 'true'::jsonb then
    for e in select x from jsonb_array_elements(a -> 'exams') x where x ->> 'classId' = c.class_id order by x ->> 'date' desc loop
      res := e -> 'results' -> acc.student_id;
      if jsonb_typeof(res -> 'total' -> 'percent') is distinct from 'number' or (res -> 'total' ->> 'percent')::numeric not between 0 and 100 then continue; end if;
      if e ->> 'type' = 'Kitap değerlendirmesi' then
        if f -> 'books' = 'true'::jsonb and jsonb_array_length(books) < 30 then
          books := books || jsonb_build_array(jsonb_build_object('name', left(coalesce(e ->> 'bookTitle', e ->> 'name'), 180), 'date', left(e ->> 'date', 10),
            'percent', (res -> 'total' ->> 'percent')::numeric));
        end if;
        continue;
      end if;
      if f -> 'exams' = 'false'::jsonb or jsonb_array_length(exams) >= 20 then continue; end if;
      cat := public.agenda_exam_category(e);
      if jsonb_typeof(f -> 'categories') = 'array' and not (f -> 'categories') ? cat then continue; end if;
      item := jsonb_build_object('name', left(e ->> 'name', 180), 'date', left(e ->> 'date', 10), 'category', cat,
        'total', public.agenda_family_metrics(res -> 'total', jsonb_build_object('counts', f -> 'counts', 'score', f -> 'counts')));
      if f -> 'subjects' = 'true'::jsonb then
        subjects := '{}'::jsonb;
        for subject in select * from jsonb_each(coalesce(res -> 'subjects', '{}'::jsonb)) loop
          if jsonb_typeof(subject.value -> 'percent') = 'number' and (subject.value ->> 'percent')::numeric between 0 and 100 then
            sm := public.agenda_family_metrics(subject.value, jsonb_build_object('counts', f -> 'counts'));
            -- Ders bazında sınıf ortalaması (yalnızca en az 5 katılımcı varsa).
            if f -> 'class_average' = 'true'::jsonb then
              select count(*), avg((v.value -> 'subjects' -> subject.key ->> 'percent')::numeric) into sn, smean
                from jsonb_each(e -> 'results') v
                where jsonb_typeof(v.value -> 'subjects' -> subject.key -> 'percent') = 'number'
                  and (v.value -> 'subjects' -> subject.key ->> 'percent')::numeric between 0 and 100
                  and exists (select 1 from jsonb_array_elements(a -> 'students') x where x ->> 'classId' = c.class_id and x ->> 'id' = v.key);
              if sn >= 5 then sm := sm || jsonb_build_object('class_average', round(smean, 1)); end if;
            end if;
            subjects := subjects || jsonb_build_object(left(subject.key, 100), sm);
          end if;
        end loop;
        item := item || jsonb_build_object('subjects', subjects);
      end if;
      -- Öğretmen bu sınav için sıralamayı kapattıysa veya sınav bireyselse veliye sıra gösterilmez (ajandadaki kuralla aynı).
      show_rank := coalesce(e ->> 'showRankings', 'true') <> 'false' and coalesce(e ->> 'category', '') <> 'individual'
        and coalesce(e ->> 'targetStudentId', '') = '';
      if f -> 'class_average' = 'true'::jsonb or f -> 'rank' = 'true'::jsonb then
        select count(*), avg((v.value -> 'total' ->> 'percent')::numeric),
            1 + count(*) filter (where (v.value -> 'total' ->> 'percent')::numeric > (res -> 'total' ->> 'percent')::numeric)
          into n, mean, rank from jsonb_each(e -> 'results') v
          where jsonb_typeof(v.value -> 'total' -> 'percent') = 'number' and (v.value -> 'total' ->> 'percent')::numeric between 0 and 100
            and exists (select 1 from jsonb_array_elements(a -> 'students') x where x ->> 'classId' = c.class_id and x ->> 'id' = v.key);
        -- Küçük gruplarda ortalama/sıra tek tek öğrencileri ele verebilir: en az 5 katılımcı.
        if n >= 5 then
          if f -> 'class_average' = 'true'::jsonb then item := item || jsonb_build_object('class_average', round(mean, 1)); end if;
          if f -> 'rank' = 'true'::jsonb and show_rank then item := item || jsonb_build_object('rank', rank, 'participant_count', n); end if;
        end if;
      end if;
      exams := exams || jsonb_build_array(item);
    end loop;
  end if;

  if f -> 'attendance' = 'true'::jsonb then
    att := '{"present":0,"absent":0,"excused":0,"sick":0,"late":0}'::jsonb;
    for rec in select x from jsonb_array_elements(coalesce(a -> 'attendanceRecords', '[]'::jsonb)) x where x ->> 'classId' = c.class_id loop
      select m ->> 1 into status from jsonb_array_elements(coalesce(rec -> 'marks', '[]'::jsonb)) m
        where jsonb_typeof(m) = 'array' and m ->> 0 = acc.student_id limit 1;
      if status in ('present', 'absent', 'excused', 'sick', 'late') then
        att := jsonb_set(att, array[status], to_jsonb((att ->> status)::int + 1));
      end if;
    end loop;
  end if;

  return jsonb_build_object('ok', true, 'expires_at', acc.expires_at, 'data', jsonb_strip_nulls(jsonb_build_object(
    'student_name', left(btrim(concat_ws(' ', s ->> 'firstName', s ->> 'lastName')), 180),
    'class_name', (select left(x ->> 'name', 80) from jsonb_array_elements(a -> 'classes') x where x ->> 'id' = c.class_id limit 1),
    'teacher_name', left(coalesce(nullif(t.full_name, ''), 'Öğretmen'), 120),
    -- Öğrenci fotoğrafı: öğretmen bağlantıda kapatmadıysa ve ajandadaki görsel güvenli bir resim verisiyse.
    'photo', case when f -> 'photo' is distinct from 'false'::jsonb and length(s ->> 'photo') <= 400000
      and s ->> 'photo' ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' then s ->> 'photo' end,
    'photo_style', case when f -> 'photo' is distinct from 'false'::jsonb and length(s ->> 'photo') <= 400000
      and s ->> 'photo' ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'
      then jsonb_build_object('fit', left(s ->> 'photoFit', 12), 'x', left(s ->> 'photoX', 8), 'y', left(s ->> 'photoY', 8)) end,
    'fields', f,
    'exams', case when f -> 'exams' = 'true'::jsonb then exams end,
    'books', case when f -> 'books' = 'true'::jsonb then books end,
    'attendance', case when f -> 'attendance' = 'true'::jsonb then att end,
    'comment', case when f -> 'comment' = 'true'::jsonb then left(nullif(btrim(a -> 'developmentNotes' -> acc.student_id ->> 'text'), ''), 1200) end,
    'generated_at', now())));
end; $$;

-- Eski sayfalar için iki parametreli çağrı (ziyaret kaydı olmadan).
create or replace function public.agenda_family_access_view(p_token text, p_pin text)
returns jsonb language sql security definer set search_path = '' as $$
  select public.agenda_family_access_view(p_token, p_pin, null::text, null::text);
$$;

-- Karne açıkken süre bildirimi. Artış, son bildirimden bu yana geçen gerçek süreyi ve 90 saniyeyi aşamaz.
create or replace function public.agenda_family_access_ping(p_token text, p_visit text, p_seconds integer)
returns void language plpgsql security definer set search_path = '' as $$
declare acc_id uuid;
begin
  if p_token is null or length(p_token) not between 32 and 128 or p_visit is null or p_visit !~ '^[a-f0-9-]{16,64}$' then return; end if;
  select id into acc_id from public.agenda_family_access where token_hash = public.agenda_family_access_hash(p_token)
    and kind = 'view' and revoked_at is null and locked_at is null and expires_at > now();
  if acc_id is null then return; end if;
  update public.agenda_family_access_visits v
    set seconds = least(14400, v.seconds + greatest(0, least(coalesce(p_seconds, 0), 90,
          floor(extract(epoch from now() - v.last_seen_at))::integer + 5))),
        last_seen_at = now()
    where v.access_id = acc_id and v.visit_key = p_visit and v.opened_at > now() - interval '12 hours';
end; $$;

revoke all on function public.agenda_family_access_create(text, text[], text, integer, jsonb), public.agenda_family_access_list(text),
  public.agenda_family_access_revoke(uuid), public.agenda_family_access_redeem(text, text), public.agenda_family_access_view(text, text, text, text),
  public.agenda_family_access_view(text, text), public.agenda_family_access_ping(text, text, integer),
  public.agenda_family_access_delete(uuid)
  from public, anon, authenticated;
grant execute on function public.agenda_family_access_create(text, text[], text, integer, jsonb), public.agenda_family_access_list(text),
  public.agenda_family_access_revoke(uuid), public.agenda_family_access_redeem(text, text), public.agenda_family_access_delete(uuid) to authenticated;
grant execute on function public.agenda_family_access_view(text, text), public.agenda_family_access_view(text, text, text, text), public.agenda_family_access_ping(text, text, integer) to anon, authenticated;
commit;
