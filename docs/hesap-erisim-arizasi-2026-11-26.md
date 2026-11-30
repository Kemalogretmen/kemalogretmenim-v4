# Tekrarlayan hesap erişim arızası — 26 Kasım 2026

## Sonuç

09:43–09:55 Türkiye saatindeki incelemede parola ile girişin sunucuda zaman aşımına uğradığı doğrulandı. Aynı dönemde veritabanı sorguları da zaman aşımına uğruyor; kaynak raporunda yoğun swap kullanımı ve ciddi bellek taahhüdü uyarısı bulunuyor. Bellek baskısı güçlü bir açıklama, ancak baskıyı başlatan tek bir işlem veya altyapı arızası kesinleşmedi. Kalıcı düzeltme uygulandığı veya gerçek hesapla girişin düzeldiği iddia edilmemeli.

## Doğrulanan bulgular

- Auth: 09:43:41'de parola girişi `504 request_timeout / context deadline exceeded`, yaklaşık 10,4 saniye. 09:45:31'de `500 unexpected_failure / error finding user: context canceled`, yaklaşık 6,7 saniye. Öncesinde başarılı giriş kayıtları da var; arıza aralıklı.
- Postgres: 09:44:51'de `aquarium_accounts` tablosundan sahibine göre belge/revizyon okuması `57014 statement timeout` ile iptal edilmiş. Realtime değişiklik okumasında yaklaşık 10 saniye gecikme var. Dashboard danışman taraması da yaklaşık 16,7 saniye sürmüş; bu son işlem uygulama sorgusu değil.
- 08:53–09:53 kaynak grafiği: Memory usage başlık değeri 376,02 MB; Memory commitment 1,7 GB ve **Severe**. Grafikte toplam RAM çizgisi yaklaşık 334 MB, swap başlangıçta yaklaşık bu seviyede, hata dönemine yakın yaklaşık 0,5–0,7 GB aralığına çıkıyor. Grafik değerleri yaklaşık okunmuştur; başlık değeri anlık fiziksel RAM tüketimi olarak yorumlanmamalı.
- Bağlantı örneğinde yaklaşık 20 istemci bağlantısı, `max_connections=60`, bloke bağlantı 0. Örneklenen bağlantılar idle; son sorgu yaşının yüksek olması çalışan sorgunun takıldığı anlamına gelmiyor. Bağlantı sınırının dolduğu veya kilitlenme kanıtlanmadı.
- Veritabanı 78,16 MB / 500 MB. Dosya depolama 1,027 GB / 1 GB (%103). Dosya kotası aşımı ayrı bir bulgu; Auth zaman aşımının nedeni olduğu kanıtlanmadı. MAU, trafik ve Realtime bağlantı sayısı ilgili sınırların altında.
- `pg_stat_statements` istatistikleri 8 Kasım 16:24 UTC'den itibaren birikmiş. Sorgu çağrı sayılarını bugünkü veya yeniden başlatma sonrasındaki trafik gibi yorumlamamak gerekir. Akvaryum belge okumasının birikmiş ortalaması yaklaşık 940 ms, azamisi 7,7 saniye; belge kayıt RPC'si ortalaması yaklaşık 1,66 saniye. Bunlar tek başına bugünkü yükün kaynağını göstermez.
- Realtime yayını `aquarium_live_state`, `mobile_personal_plans`, `teacher_agenda_states` tablolarını içeriyor; büyük `aquarium_accounts` belgesi doğrudan yayında değil.
- Dashboard'daki teknik sorun bandının bağlantısı 13–16 Kasım API gecikmesi olayına gidiyor. Bu eski duyuru 26 Kasım arızasının sağlayıcı genelinde aynı olaydan kaynaklandığını kanıtlamaz.

## Bağlantı doğrulaması ve sınırı

09:46 civarında ve 09:55'teki sınırlı okumalarda `/auth/v1/health`, `/rest/v1/user_profiles?select=id&limit=0` ve `/rest/v1/site_settings?select=key&limit=0` HTTP 200 döndü. Bunlar hizmetin o anda yanıt verdiğini gösterir; parola ile girişin ve yetkili hesap verisinin uçtan uca çalıştığını göstermez. Kullanıcı parolası okunmadı veya gönderilmedi.

## Kalıcı çözüm için izlenecek yol

1. Auth ve veritabanı zaman aşımı saatleriyle bellek/swap yükselişini birlikte sağlayıcı desteğine inceletmek. Destek mesajı gönderilmedi.
2. Uygulama yükünü ayrı ölçmek: bağlantı kopunca akvaryumun üç saniyelik yedek sorgularına artan bekleme uygulamak, aynı hesaptaki gereksiz açık sayfa bağlantılarını azaltmak ve büyük belge okumalarını yalnız revizyon değişince yapmak. Mevcut kod bağlı Realtime durumunda zaten 30 saniyelik kontrol kullanıyor ve gizli sekmedeki temiz belge okumasını atlıyor; bunları eksikmiş gibi yeniden uygulamamak gerekir.
3. Optimizasyon sonrası aynı bellek baskısı sürerse uygun sunucu kapasitesini değerlendirmek. Ücretli plan veya kaynak ayarı değiştirilmedi.
4. Dosya depolamasında silinebilir dosyaları ayrıca listeleyip kullanıcıyla değerlendirmek. Dosya silinmedi.

[Supabase kaynak raporları](https://supabase.com/docs/guides/observability/reports#memory-usage), sürekli swap kullanımının bellek baskısını ve performans düşüşünü gösterdiğini açıklar. Memory commitment ayrılmış fiziksel RAM ile aynı şey değildir; bu incelemede uyarı yoğun swap ve sorgu zaman aşımıyla birlikte değerlendirildi.

## Uygulanan işlemler

Yalnız salt okunur günlük, kullanım, kaynak ve SQL incelemesi yapıldı. Veritabanı yapılandırması, şema, erişim politikası, parola veya kullanıcı verisi değiştirilmedi. Yeni yeniden başlatma ve site yayını yapılmadı. Önceki günkü yeniden başlatma erişimi geçici geri getirmişti; kalıcı çözüm olarak sunulmamalı.

## 30 Kasım yerel yük azaltma düzeltmesi

Kullanıcının düzeltme onayı üzerine uygulama tarafındaki şu değişiklikler hazırlandı; üretime yayın yapılmadı:

- Hesap ve anlık durum sorguları hatadan sonra 6, 12, 24, 48, ardından en fazla 60 saniye bekler. Normal çalışan Realtime olayları doğrudan işlenir. Başarılı kontrol yeniden deneme aralığını sıfırlar. Bekleyen puanların kalıcı çevrimdışı kopyası ve üç yönlü birleştirme korunur.
- Eşzamanlı hesap kontrolleri aynı isteği paylaşır. Bekleyen yerel puanlarda önce küçük revizyon okunur; revizyon doğrulanmış tabanla aynıysa büyük belge yeniden indirilmez. Araya başka cihazın kaydı girerse sunucudaki revizyon kontrolü ve mevcut çakışma birleştirmesi yine çalışır.
- Yeni Realtime revizyonu biliniyorsa ek revizyon isteği atlanır, doğrulanmış hesap belgesi doğrudan okunur. Değişmeyen temiz hesaplarda zaten bulunan küçük revizyon kontrolü korunur.
- Gizli sekme Realtime aboneliğini kapatır; görünür olunca tekrar bağlanır. Bir saniye içinde gelen yinelenen görünürlük/odak olayları tek toparlanma başlatır. Sağlıklı bağlantıda toplu veya tekil puanlar için yeni bekleme eklenmez.
- Veli izleme ekranının başarısız okumaları aynı üst sınırlı beklemeyi kullanır. Yetki doğrulanamadığında eski öğrenci verilerinin gizlenmesi korunur; başarılı okumalar normal sıklıkta sürer.
- Ajanda yeniden denemeleri incelendi: zaten artan aralıklı ve üç denemeyle sınırlı. Bu bölümde değişiklik yapılmadı.

Doğrulama: eşitleme, üç cihazda eşzamanlı puan, kayıp kayıt yanıtı, çevrimdışı kurtarma, başlangıç, depolama, anlık seçim, sekme yaşam döngüsü ve veli erişimi için **79 test geçti**. Testler taklit sunucu ve saatle çalışır; üretimde disk/bellek baskısının azaldığını kanıtlamaz. Yayın sonrası aynı yükte Disk IO ve swap ölçülmeli; baskı sürerse sorgu planları ve sunucu kapasitesi ayrıca değerlendirilmeli. Veritabanı şeması, erişim politikası, plan veya kullanıcı verisi değiştirilmedi.
