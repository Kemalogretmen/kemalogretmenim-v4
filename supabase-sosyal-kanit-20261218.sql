-- ==========================================================
-- Kemal Ogretmenim - Sosyal kanit (18 Aralik 2026)
-- Icerik sayfalarinda "Bu hafta N kisi inceledi" ve ana sayfada
-- "Bu hafta en cok acilanlar" icin toplu, anonim sayimlar.
-- Yalnizca sayi ve herkese acik sayfa basligi doner; oturum,
-- ziyaretci veya ham olay verisi disari verilmez. 3'ten kucuk
-- sayilar 0 olarak doner (tek tek ziyaretler secilemesin).
-- Tekrar calistirilabilir.
-- ==========================================================

begin;

create index if not exists idx_site_analytics_view_path_prefix
  on public.site_analytics_events (page_path text_pattern_ops, created_at desc)
  where event_type = 'page_view';

create index if not exists idx_site_analytics_view_recent
  on public.site_analytics_events (created_at desc)
  where event_type = 'page_view';

-- Bir icerik sayfasinin son N gundeki (1-30) ve son 30 gundeki tekil ziyaretci sayisi.
-- input_paths: '/dokuman.html?id=12' gibi en fazla 5 yol. Ayni yolun
-- '&' ile devam eden surumleri (ek parametreler) de sayilir.
create or replace function public.get_page_activity(
  input_paths text[],
  days integer default 7
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with requested as (
    select greatest(1, least(coalesce(days, 7), 30))::int as range_days
  ),
  paths as (
    select distinct left(trim(p), 200) as p
    from unnest(coalesce(input_paths, '{}'::text[])) as p
    where left(trim(p), 1) = '/' and length(trim(p)) between 2 and 200
    limit 5
  ),
  views as (
    select e.session_id, e.created_at
    from public.site_analytics_events e
    join paths on (
      e.page_path = paths.p
      or (e.page_path ~>=~ (paths.p || '&') and e.page_path ~<~ (paths.p || ''''))
    )
    where e.event_type = 'page_view'
      and e.created_at >= now() - interval '30 days'
  ),
  counted as (
    select
      count(distinct session_id) filter (
        where created_at >= now() - make_interval(days => (select range_days from requested))
      )::int as recent,
      count(distinct session_id)::int as month
    from views
  )
  select jsonb_build_object(
    'days', (select range_days from requested),
    'recent', case when recent >= 3 then recent else 0 end,
    'month', case when month >= 3 then month else 0 end
  )
  from counted;
$$;

revoke all on function public.get_page_activity(text[], integer) from public;
grant execute on function public.get_page_activity(text[], integer) to anon, authenticated;

-- Son N gunde (1-30) en cok acilan icerik sayfalari (dokuman, sinav, okuma metni, oyun).
create or replace function public.get_popular_content(
  days integer default 7,
  limit_count integer default 6
)
returns table (
  page_path text,
  page_title text,
  visitors integer
)
language sql
stable
security definer
set search_path = public
as $$
  with requested as (
    select
      greatest(1, least(coalesce(days, 7), 30))::int as range_days,
      greatest(1, least(coalesce(limit_count, 6), 12))::int as row_limit
  ),
  views as (
    select
      split_part(e.page_path, '&', 1) as path,
      e.session_id,
      nullif(trim(e.page_title), '') as title,
      e.created_at
    from public.site_analytics_events e
    where e.event_type = 'page_view'
      and e.created_at >= now() - make_interval(days => (select range_days from requested))
      and (
        e.page_path like '/dokuman.html?id=%'
        or e.page_path like '/sinav_sitesi/index.html?examId=%'
        or e.page_path like '/hizli-okuma/index.html?metinId=%'
        or e.page_path like '/oyun/iframe-oyun.html?id=%'
      )
  ),
  grouped as (
    select
      path,
      count(distinct session_id)::int as visitors,
      (array_agg(title order by created_at desc) filter (where title is not null))[1] as title
    from views
    group by path
  )
  select path, left(coalesce(title, ''), 160), visitors
  from grouped
  where visitors >= 3
  order by visitors desc, path asc
  limit (select row_limit from requested);
$$;

revoke all on function public.get_popular_content(integer, integer) from public;
grant execute on function public.get_popular_content(integer, integer) to anon, authenticated;

commit;
