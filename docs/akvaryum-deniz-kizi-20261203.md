# Deniz kızı ve Pırıltop · 3 Aralık 2026

Yerel geliştirmeye iki yeni seçenek eklendi. Canlı siteye veya veritabanına uygulanmadı.

- **Deniz kızı:** uzun sarı saçlı, mavi gözlü, taçlı; kapalı yüzme giysisiyle çocuklara uygun, üç boyutlu görünümlü özgün görsel. Kuyruk boyunca dalga, saçlarda hafif akıntı hareketi. Olumlu puanda 5,6 saniyelik sıralı kutlama: izleyiciye dönme, el sallama, öpücük gönderme, yüzmeye dönüş. Küçük kalpler yalnız öpücük aşamasında çıkar.
- **Pırıltop:** gerçek bir tür olarak sunulmayan, sedefli turkuaz, yıldız desenli özgün masal balığı. Kuyruk ve yüzgeç hareketleri; olumlu puanda 3,9 saniyelik kuyruk neşesi ve pastel yıldız parıltıları.

Her ikisi de başlangıçtan seçilebilir; 100 puanlık karakter koleksiyonunun koşulları değişmedi. Katalog 55 deniz dostu ve 7 koleksiyon karakterinden oluşur. Puan, yem ve sınıf düzeni mevcut akışları kullanır. Animasyonlar kayda yazılmaz; hareket azaltma, hareketleri kapatma ve gizlenen sekme kuralları geçerlidir. Kutlama için yeni döngü veya zamanlayıcı eklenmedi. Pozlar aynı sınıftaki deniz kızları arasında paylaşılır ve mevcut sınırlı bellek önbelleğini kullanır. WebP portreler 80 KB altındadır; 316 KB poz dosyası yalnız deniz kızı bulunan sahnelerde bir kez yüklenir.

Yerel önizleme: `http://127.0.0.1:8768/ogretmen/akvaryum.html?demo=1&yeniler=1`. Örnek sınıfta yeni canlıya tıklayıp olumlu puan verilebilir; deneme kayıtları hesaba kaydedilmez.

Görseller yerleşik görsel üretimiyle oluşturuldu. [Üretim istemleri ve kaynak bilgisi](akvaryum-deniz-kizi-gorseller-20261203.json) saklandı. PNG yedekleri, küçük WebP portreler ve dört pozlu WebP dosyası birlikte hazırlanmıştır.

Gelecekteki yayın paketine `supabase-akvaryum-canlilar-20261203.sql` de dahil edilmelidir. Bu tekrar çalıştırılabilir uyumluluk düzeltmesi, eski uygulamalar yeni türü tanımayıp palyaço balığı olarak gönderdiğinde kayıtlı Deniz kızı/Pırıltop seçimini korur. Güncel uygulamadan bilinçli tür değiştirme geçerlidir. Tablo, erişim izni veya puan değiştirmez. Canlıya uygulanması bu çalışmanın parçası değildir.

Doğrulama: hareket yüzeyinde birleşik kenarlar ve sabit yüz, dalga/el sallama/öpücük sırası, mobil ve masaüstü tarayıcı çizimi, yumurtadan çıkış, grup ödülü, kayıt/puan bütünlüğü ve eski istemci koruması için testler güncellendi.

Sonuç: 1.138 otomatik test geçti. Chromium'da 1440 ve 390 piksel ekranlarda gerçek çizim, poz değişimi, öpücük kalpleri ve Pırıltop parıltıları doğrulandı; sayfa hatası oluşmadı. İzole PostgreSQL testinde yeni uyumluluk dosyası iki kez çalıştırıldı; eski istemciden gelen kayıtların tür/puan koruması, güncel istemcinin bilinçli tür değişimi, mevcut erişim kuralları ve veli puan gizliliği geçti. Canlı veritabanına bağlanılmadı.
