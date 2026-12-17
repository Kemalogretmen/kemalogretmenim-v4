-- ==========================================================
-- Kemal Ogretmenim - Ana sayfa vitrini: yayin tarih araligi (18 Aralik 2026)
-- Tekrar calistirilabilir. Mevcut slaytlara dokunmaz: tarihleri bos kalir
-- ve eskisi gibi suresiz gorunurler.
-- ==========================================================

alter table public.homepage_slides
  add column if not exists yayin_baslangic timestamptz,
  add column if not exists yayin_bitis timestamptz;

-- Herkese acik okuma: aktif ve yayin araliginda olan slaytlar.
drop policy if exists "homepage slides public read active" on public.homepage_slides;
create policy "homepage slides public read active"
on public.homepage_slides
for select
using (
  aktif = true
  and (yayin_baslangic is null or yayin_baslangic <= now())
  and (yayin_bitis is null or yayin_bitis > now())
);
