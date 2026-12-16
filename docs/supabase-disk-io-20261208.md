# Supabase Disk IO incelemesi — 8 Aralık 2026

## Kapsam ve teşhis

Opera'da açık Supabase uyarısı `kemalogretmenim` projesinin Disk IO bütçesine ilişkindi. Bu, disk kapasitesinin dolmasıyla aynı durum değildir. İnceleme anında disk kullanımı yaklaşık %4, veritabanı 85,7 MB, WAL 80 MB, sistem 168 MB idi. Disk IO Balance %64 görünüyordu; önceki yoğun dönemlerin e-postadaki uyarıyla ilişkili olması mümkün.

Query Performance birikimli sayaçları (son 24 saat olarak yorumlanmamalı):

| İşlem | Çağrı | Toplam süre payı |
| --- | ---: | ---: |
| Realtime `list_changes` | 646.689 | %31,3 |
| `user_content_progress` upsert | 45.502 | %22,2 |
| `save_aquarium_account` | 963 | %10,7 |
| Tam akvaryum belge okuması | 1.966 | %9,3 |
| `aquarium_live_snapshot` | 7.251 | %5,4 |
| Analitik eklemesi | 12.683 | %4,4 |

Dahili Realtime işlevlerine müdahale edilmedi. Puanların anlık yansıması korunuyor. Analitik ayrı ölçüm gerektirir; bu düzeltmede rastgele kapatılmadı.

## Saptanan gereksiz işler

1. İçerik ilerlemesi açılışta buluttan 500 kayda kadar indiriliyor, ardından indirilen kayıtların tamamı yeniden upsert ediliyordu. Değişmemiş içerik de yazma, tetikleyici ve Realtime yükü oluşturuyordu.
2. Veli ekranının üç saniyelik denetimi her seferinde büyük hesap belgesinden öğrenci görünümü üretiyordu. Değişmeyen veri için de bu maliyet tekrarlanıyordu.
3. Eski akvaryum görünüşlerini koruma işlemi her öğrenci için sınıf ve öğrenci dizilerini yeniden tarıyordu. Eski görünüş haritasında gereksiz geçmiş alanları da taşınıyordu.
4. Değişmemiş öğretmen durumunun `markDirty` çağrısı da kayıt başlatabiliyordu.
5. Yavaş veli yanıtı eski sekiz saniye sınırında iptal edilince ham İngilizce hata gösteriliyor, başlangıç sonlanıyor ve elle sayfa yenilemek gerekiyordu.

## Uygulanan düzeltmeler

- İçerik ilerlemesinde indirilen ve başarıyla gönderilmiş kayıtlar yeniden yazılmaz. Yeni/başarısız yerel değişiklikler korunur; aynı kayda yazmalar sıraya alınır, sunucu hatası başarı sayılmaz. Hesap değişiminde eski cevabın yeni hesaba uygulanması engellenir. Tekrarlayan açılış bildirimleri 60 saniyede bir indirme paylaşır; çevrimiçi olma ve zorunlu yenileme desteklenir.
- `aquarium_view_checkpoint` her çağrıda bağlantı ve öğretmen erişimini doğrular. Küçük sürüm bilgisi aynıysa büyük belge/görünüm üretilmez. İlk açılışta ve değişiklikte mevcut izinlerle filtrelenmiş görünüm döner. Öğrenci puanı güncellemesinin normal üç saniyelik kontrolü korunur. Önbellek yalnız bellektedir; erişim doğrulaması başarısızsa öğrenci görünümü gizlenir.
- Görünüş koruması önceki sınıf ve öğrenciler için birer harita kurar. Geçmiş ve puan verisi değiştirilmez. Paylaşım görünüş haritasında yalnız gereken alanlar kalır.
- İçerik tablosundaki değişmemiş eski istemci upsertleri BEFORE UPDATE tetikleyicisiyle atlanır. Gerçek yeni ziyaret ve puan değişikliği korunur. Ayrı sürüm kontrollü Matematik Vadisi kaydının UPDATE RETURNING davranışı korunur.
- Değişmeyen öğretmen durumu gereksiz kayda yol açmaz. Gazete paneli kapalıyken değişmeyen veli görünümünde ek gazete isteği seyrekleştirilir; açık panelin kontrolü korunur.
- Veli istekleri tek ortak istek kullanır, tüm yanıt için 15 saniye sınırı vardır. Geçici hata çevrimiçi/görünür sayfada otomatik toparlanır; hata denemeleri 60 saniyeye kadar seyrekleşir. Kapalı veya geçersiz kodlarda otomatik sorgu durur. Geç gelen eski yanıt yeni görünümü değiştiremez.

## Canlı veritabanı durumu

İki betik 8 Aralık'ta Supabase SQL Editor üzerinden uygulandı ve başarı sonucu gözlendi:

- `supabase-ilerleme-io-20261208.sql`
- `supabase-akvaryum-io-20261208.sql`

Canlı son kontrol 5/5: hafif okuma işlevi, eşleme optimizasyonu ve ilerleme tetikleyicisi var; anonim erişime hesap tablosu ve özel yardımcı işlev açılmadı. Puan/öğrenci verisi silinmedi, veli kodu yenilenmedi, mevcut RLS değiştirilmedi.

Kullanıcının paylaştığı veli koduyla salt okunur API kontrolü geçti: ilk görünüm, aynı sürümde yalnız `unchanged`, eski görünümle eşitlik, geçersiz kodun kapalı olması, çocuk kodunun genel sınıf kodu yerine kullanılamaması. Hiçbir öğrenci kaydı test amacıyla değiştirilmedi.

## Doğrulama

- Tüm Node testleri **1.208/1.208** geçti (`/private/tmp/kemal-io-all-final-tests.log`).
- İzole PGlite: aile izinleri, v2–v6 görünüş koruması ve içerik no-op tetikleyicisi geçti. Kurulumlar iki kez uygulanarak yinelenebilirlik doğrulandı.
- 500 bulut kaydının açılışta yüklenmesi testinde tekrar yazma sayısı **0** oldu; yeni/başarısız kayıt gönderimi devam etti.
- Yerel Chromium hafif okuma testi: 24 kontrol, 3 tam görünüm, 3 gazete kontrolü; puan güncellemesi, iptal, kapalı kod ve toparlanma geçti.
- Yerel Chromium altı bağlantı senaryosu geçti: ağ kesintisi, 9 saniye yanıt, 15 saniye zaman aşımı, kapalı kod, sonradan 503, çevrimdışı/çevrimiçi.
- Veli balık değiştirme/özelleştirme telefon ve geniş ekranda geçti; diğer öğrencinin puanı gizli, puanlar korunmuş, dikey/yatay geçişte taslak ve kayıt düğmesi ulaşılabilir.

Bu testler Disk IO'nun belirli oranda düşeceğini kanıtlamaz. Gerçek kullanımda sonraki yoğun ders döneminde sayaç farkları ve IO grafiği izlenmelidir. Ücretli plan veya yeni abonelik başlatılmadı.

## Web yayını

Web düzeltmesi mevcut canlı `b3081e0` sürümüyle karşılaştırılan ayrı yayın kopyasında hazırlandı. Dört JS dosyasının farkları yalnız bu görevdeki düzeltmelerden oluşuyor; 13 HTML dosyasında yalnız önbellek sürümleri yenilendi. Çalışma alanındaki diğer bekleyen dosyalar topluca gönderilmeyecek; mevcut canlı oyunlar, ajanda ve APK dosyaları korunacak. 8 Aralık 2026 02.11 yayınında `81f2846c4998d9f3fce0dcdc67516c94aeebf944` canlıya alındı. Netlify yayını `6b173d0d8afb2eb5e2a04ef6` için Published sonucu görüldü (13 saniye). Canlı veli bağlantısı Opera'da açıldı; balıklar, yalnız kendi çocuğunun puanı ve Balığımı tasarla düğmesi görüldü. Dört JS dosyasının SHA-256 özeti yayın kopyasıyla birebir eşleşti. HTML dosyalarında Netlify Pretty URLs dönüşümü bulundu; bu nedenle bağlantı yolu sadeleştirmesi ve öznitelik sırası hesaba katılarak DOM karşılaştırması yapıldı; 13/13 HTML sayfası eşleşti. Böylece 17/17 genel dosya doğrulandı.

Netlify yayın öncesi incelemesinde 64,5 kredi kaldı; dönem 21 Kasım–20 Aralık, yenilenme 21 Aralık 2026. Tek üretim yayını için önceki 15 kredi maliyeti esas alınır; ek paket/ücret satın alınmaz.

Yayın sonrası fatura ekranı tüketimin birkaç dakika gecikmeli yansıdığını belirtiyordu. 64,5 değeri yeni yayının düşümü henüz görünmeden okunmuştur; kalan kesin kredi olarak yorumlanmamalıdır. Bu çalışma sırasında yalnız bir üretim yayını yapıldı.
