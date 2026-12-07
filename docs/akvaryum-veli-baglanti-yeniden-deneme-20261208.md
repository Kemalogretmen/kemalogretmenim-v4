# Veli bağlantısında iptal hatası · 8 Aralık 2026

İlk inceleme durumu: düzeltme ve testler yerelde tamamlandı. Aynı gün yapılan Disk IO incelemesinin kurulumu ve yayın sonucu için `supabase-disk-io-20261208.md` dosyasına bakın. Öğrenci kayıtları ve veli kodları değiştirilmedi.

## Bulgu

Gönderilen `signal is aborted without reason` mesajı, tarayıcının iptal edilen isteğine ait ham hata mesajıdır. Önceki `readView()` isteği 8 saniye sonra `controller.abort()` ile kesiyordu. İlk açılışta hata `lockAccess(e.message)` üzerinden gösteriliyor ve uygulama `return` ile sonlanıyordu. Sonraki arka plan kontrolü hiç kurulmadığından, geçici kesinti bittiğinde bile tam sayfa yenilemek gerekiyordu.

Bu, yavaş yanıtın ağdan mı sunucudan mı kaynaklandığını tek başına kanıtlamaz. Ancak geçici gecikmenin neden kalıcı bir giriş sorunu gibi göründüğünü ve teknik İngilizce mesajın nasıl ekrana çıktığını açıklar.

## Düzeltme

- `AquariumParentAccess.createViewReader`: veli/genel izleme okumasında tek ortak istek, başlık ve JSON gövdesini kapsayan 15 saniyelik sınır. İptal, bağlantı kaybı ve yarım yanıtlar Türkçe hata mesajlarına çevrilir.
- İlk açılış kesintiden sonra aynı sayfada devam eder. Yeniden deneme aralıkları 1,5 saniyeden başlayıp iki katına çıkar, 60 saniyeyi aşmaz. İnternetin gelmesi veya görünür sekmeye dönüş daha erken denemeye izin verir. Gizli sekmede yeni istek başlatılmaz.
- Tarayıcı çevrimdışı olduğunu biliyorsa veritabanına istek gönderilmez. Aynı anda birden çok çağrı tek isteği paylaşır.
- Geciken veya kesilmiş isteğin geç gelen yanıtı daha yeni görünümü değiştiremez. Hata düğmesi yalnız bağlantıyı yeniden dener; öğretmen oturumu açmaya veya oturumu yenilemeye çalışmaz.
- Normal görünümün mevcut üç saniyelik kontrol aralığı artırılmadı. Hatalı arka plan kontrolleri 6 saniyeden 60 saniyeye kadar geri çekilir; görünür sekmeye dönüş ve çevrimiçi olma toparlanmayı başlatır.
- Sunucunun gerçekten kapalı döndürdüğü bağlantılar ve erişim reddi ağ hatasından ayrılır; periyodik otomatik sorgu durur. Kullanıcı tekrar deneyebilir. Eski öğrenci görünümü kullanılarak erişim verilmez; kontrol başarısızsa balıklar, gazete ve açık ayrıntılar gizlenir.
- Öğretmenlerin giriş, puan ve eşitleme akışları değiştirilmedi. Veritabanı kurulumu veya yeni APK gerekmiyor.

## Doğrulama

- Akvaryum testleri: **531/531 geçti**. Taşıma katmanı, açılışın devamı, tek istek, JSON sırasında zaman aşımı, mobil iptal mesajı, kapalı bağlantı, çevrimdışı durum, gizli sekme ve yeniden deneme kontrolleri dahil.
- Giriş/başlatma/veli paylaşımı kontrolleri: **31/31 geçti**.
- Gerçek Chromium telefon testinde altı senaryo geçti: ilk ağ hatası, eski 8 saniye sınırını aşan 9 saniyelik yanıt, 15 saniyelik zaman aşımı, kapalı kod, açıldıktan sonra 503 yanıtı ve internetin kapanıp geri gelmesi. Sayfa yenilemeden toparlanma doğrulandı; JavaScript hatası ve öğrenci kaydı değiştiren istek yok.
- Test taklitleri yeni ortak okuma katmanını kullanacak şekilde güncellendi. Önceki taklit, kapalı bağlantıdan uygulamanın sonlanmasını beklediği için beklemede kalıyordu; artık manuel tekrar deneme bekleyen erişim kapısını doğrular.

Yayın için birlikte gereken dosyalar: `js/akvaryum-parent-access.js`, `js/akvaryum.js`, `ogretmen/akvaryum.html`. HTML her iki betiğin önbellek sürümünü `20261208-view-retry` olarak yeniler. Çalışma alanındaki diğer bekleyen değişiklikler korunmuştur.
