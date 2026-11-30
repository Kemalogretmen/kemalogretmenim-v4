# Hesap erişim arızası — 25 Kasım 2026

## Doğrulanan durum

Yaklaşık 13:16–13:20 Türkiye saatindeki salt okunur incelemede site sayfasının erişilebilir, hesap ve veri hizmetlerinin erişilemez olduğu doğrulandı. Hesap, parola, öğrenci belgesi, puan, izin ve veritabanı şeması değiştirilmedi. Site yayını veya sunucu yeniden başlatması yapılmadı.

- Canlı `https://kemalogretmenim.com.tr/giris.html`: HTTP 200.
- Canlı `js/user-auth.js` ve `js/site-data.js`, yereldeki karşılıklarıyla aynı SHA-256 özetine sahip. Hesap projesi `mwxcvlyrkptxrwgkmqum`.
- Projenin `/auth/v1/health`, `/auth/v1/settings`, sıfır sonuç isteyen `/rest/v1/user_profiles?select=id&limit=0` ve `/rest/v1/site_settings?select=key&limit=0` kontrolleri okuma zaman aşımına uğradı. Gerçek bir kullanıcı kaydı okunmadı; parola denemesi yapılmadı.
- Supabase proje özetinde **Unhealthy** yazıyor. Veritabanı bağlantısı, bellek ve disk ölçümleri yüklenemiyor. Kullanım grafiğinin 0 göstermesi ölçümün alınamadığı durumda veri silindiği veya kaynak kullanımının gerçekten sıfır olduğu anlamına gelmez.
- API Gateway'in son 60 dakika raporunda 136 istek ve 58 hata vardı. Oturum yenileme (`POST /auth/v1/token?grant_type=refresh_token`) ve genel site ayarları istekleri **522** yanıtı alıyordu. Bazı veri isteklerinde yaklaşık 90 saniyelik süreler raporlandı.
- Sağlayıcının durum sayfasında 13–16 Kasım'daki API gecikmeleri için halen Monitoring kaydı vardı. Bu kayıt tek başına 25 Kasım'daki proje arızasının aynı olaydan kaynaklandığını kanıtlamaz.

## Sonuç ve hazırlanan kurtarma adımı

Arıza yalnız giriş arayüzünde değil, projenin hesap ve veri sunucularına erişiminde. Kalıcı kök neden (altyapı, kaynak baskısı vb.) mevcut ölçümlerle kesinleşmedi. Kota aşımı veya veri kaybı doğrulanmadı.

Proje ayarlarındaki `Restart project` işlemi hazırlandı, uygulanmadı. Panel bu işlem sırasında projenin birkaç dakika erişilemez olacağını bildiriyor. Canlı serviste geçici kesinti yaratacağından kullanıcıdan bu somut kurtarma işlemi için onay istenecek. Onay gelirse bir kez yeniden başlatılıp proje durumu, Auth sağlık ve sıfır sonuçlu profil bağlantısı yeniden doğrulanmalı. Yeniden başlatma kalıcı çözüm olarak sunulmamalı; sonuç vermezse tekrar tekrar başlatmak yerine sağlayıcı desteği ve mevcut kaynak/günlük incelemesi değerlendirilmeli.

## Onaylanan yeniden başlatma

Kullanıcının açık onayı üzerine 25 Kasım yaklaşık 14:57 Türkiye saatinde **Restart project → Restart** bir kez uygulandı. Onay düğmesi `Restarting` durumuna geçti; proje özeti yenilendiğinde `Restarting...` bakım ekranı doğrulandı. İkinci yeniden başlatma, plan değişikliği, veri/şema değişikliği veya site yayını yapılmadı.

Yaklaşık 14:58'de, başlatma sürerken yapılan Auth sağlık/ayarlar ve sıfır sonuçlu profil/genel ayarlar kontrolleri HTTP **521** döndü. Bu ara sonuç başarılı kurtarma olarak değerlendirilmedi; takip kontrolleri sürüyor.

## Toparlanma doğrulaması

Yaklaşık **15:02 Türkiye saatinde** proje özeti **Healthy** durumuna döndü.

- Tek yeniden başlatma sonrasındaki sınırlı takipte Auth önce 521, ardından 15:01:51'de HTTP 200 döndü. Aynı anda profil bağlantısı geçici HTTP 503 verdi.
- **15:02:14** kontrolünde hem `/auth/v1/health` hem sıfır sonuç isteyen `/rest/v1/user_profiles?select=id&limit=0` HTTP **200** döndü.
- Auth günlüğünde 15:01:06'da başarılı GoTrue başlangıç işlemleri ve 15:01:12'de `GoTrue API started` kaydı görüldü.
- Canlı giriş sayfası bağlantı hatası göstermeden açıldı; giriş düğmesi etkin, `loginMessage` boştu. Kullanıcının parolasıyla giriş denenmediğinden uçtan uca gerçek hesap girişi doğrulandığı iddia edilmiyor.
- Öğrenci/puan kayıtlarına müdahale, şema veya ücretli plan değişikliği ve yeni site yayını yapılmadı. Sağlayıcının yeniden başlatma sırasında yürüttüğü dahili servis başlangıcı dışında ek işlem uygulanmadı.

Bu işlem hizmet erişimini geri getirdi; ilk kesintinin kalıcı kök nedeni kesinleşmiş değildir. Tekrarlarsa kaynak kullanımı ve kesinti öncesi sunucu günlükleri ayrıca incelenmelidir. Gerçek hesapla son giriş kontrolü kullanıcı tarafından yapılmalıdır.
