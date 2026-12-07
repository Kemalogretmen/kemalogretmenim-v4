# Yeni deniz dostları ve özelleştirme · 7 Aralık 2026

Yerel uygulama tamamlandı. Canlı yayın ve Supabase kurulumu yapılmadı.

## Koleksiyon

- Damla balığı: kullanıcının fotoğrafındaki yumuşak burunlu modelden esinlenen oyun yorumu. Sakin yüzüş, küçük yüzgeç hareketi, ödülde baş eğme ve pembe baloncuklar.
- Bulutçuk: özgün bulut yüzgeçli masal balığı. Kuyruk/yüzgeç hareketi, ödülde kıvrılma ve lavanta baloncukları.
- Kaptan Köpük: özgün deniz samuru kaptan. Yüzüşte arka yüzgeçler ve patiler, ödülde pati çırpma ve mint baloncukları.
- Mercan Şef: özgün ahtapot şef. Bağlantıları kopmayan kol hareketleri, ödülde küçük dans ve sıcak renkli parıltılar.
- İnci Perisi: özgün denizanası. Çan ve dokunaçların yumuşak hareketi, ödülde inci renkli parıltılar.

İlk iki tür hemen seçilebilir. Son üçü mevcut diğer karakterlerle aynı 100 puan kuralına tabidir; puan harcanmaz, kazanılan erişim geri alınmış puanda veya yeni sezonda kaybolmaz. Katalog toplamı 67: 57 doğrudan seçim ve 10 hedef karakteri.

Görseller şeffaf PNG kaynağı ve 640×426 WebP olarak kaydedildi. Yeni beş WebP toplam 226 KB civarıdır, her dosya 62 KB altındadır. Mevcut sahne döngüsü ve hafif görünüm kullanılır; ayrı animasyon zamanlayıcısı veya ağ çağrısı eklenmez. Kesintisiz iki boyutlu yüzey deformasyonu kullanılır; bunlar gerçek geometrik 3D modeller değildir. Yüz ve bağlantı bütünlüğü bütün karelerde test edildi. Görsel üretim aracı, tam istemler ve kaynak dosyalar: [görsel kaydı](akvaryum-gorseller-20261207.json).

## Özelleştirme

Yeni aksesuarlar: Minik bere, Mercan fiyonk, Mercan tokası, İnci tacı, Ay ışığı tacı. Son iki taç ortak sınıf hedefiyle herkese açılır. Toplam 11 gerçek aksesuar ve aksesuarsız seçim vardır.

Yeni renkler: Gül mercanı, Deniz nanesi ve Lavanta ışığı. Toplam altı renk dokunuşu ve özgün renk seçimi vardır. Gövdeye hafif uygulanır; alfa, gözler, beyaz işaretler ve koyu çizgiler korunur.

Ölçülendirilmiş türler 12 oldu: palyaço, mavi tang, sarı tang, beta, japon, lepistes, diskus, papağan, balon, Pırıltop, Damla ve Bulutçuk. Öğretmen sahnesi, öğretmen önizlemesi ve aile önizlemesi aynı aksesuar yerleşim bilgisini kullanır. Renkli görsel önbelleğinde tamamlanmış en fazla 24 kayıt tutulur; bekleyen yüklemelerin bildirimleri kaybolmaz.

## Eşitleme ve yayın sırası

`supabase-akvaryum-canlilar-20261207.sql`, mevcut katalog v5 ve gazete/resif kurulumlarından ve `supabase-akvaryum-aile-20261204.sql` dosyasından **sonra, en son** uygulanmalıdır. İki kez uygulanabilir. Bu çalışmada yalnız izole PGlite veritabanında denendi.

Katalog işaretçisi v6'dır. Eski istemcinin yeni türü palyaçoya veya yeni aksesuarı boş görünüme sessizce çevirmesi önlenir. Yeni istemcide açıkça yapılan sıfırlama geçerlidir. Eski istemciden yayımlanan sınıf görünümü de kanonik görünümle düzeltilir. Ortak hedefle açılan taçlar hedef tamamlanmadan görünmez.

Aile görünüm değiştirme işlevi yeni seçenekleri sunucu tarafında da doğrular; genel sınıf bağlantısına yazma yetkisi verilmez. Sadece özel çocuk kodundaki öğrenci değiştirilir. Puanlar, yemler, geçmiş ve diğer öğrenciler değişmez. Eşzamanlı puan kayıtları korunur; eski görünümden çakışan değişiklik hâlâ PT409 ile reddedilir. Hesap tablosuna yeni izin eklenmez.

Mevcut APK 1.2 web sayfasını yüklediğinden bu katalog için yeniden APK derlemek gerekmez. İleride yayınlandığında web dosyaları ve son SQL birlikte hazırlanmalıdır.

## Doğrulama

- Genel testler: 1.190/1.190 geçti (`node --test --test-concurrency=2 tests/*.test.cjs`). Son ortak aksesuar yerleşimi değişikliğinden sonra ilgili 41/41 kontrol de geçti.
- İzole SQL: aile ve eski istemci görünüm koruma testleri geçti; her iki kurulum iki kez uygulandı. Yeni 67 tür, 100 puan kilitleri, taç kilitleri, RLS, puan gizliliği ve açık sıfırlama doğrulandı.
- Gerçek tarayıcı: 1440 ve 390 px sahnede beş türün normal hareketi, puan sevinci, efekt bitişi ve yatay taşma kontrol edildi. JavaScript hatası yok.
- Aile tarayıcısı: 390 ve 1280 px, yeni tür + bere + lavanta rengi, kaydetme, dönüş sırasında taslağın korunması ve diğer öğrencilerin puan gizliliği geçti.

Yerel örnek: `/ogretmen/akvaryum.html?demo=1&yeniler=2`. Örnek sınıf gerçek hesabı veya bulutu değiştirmez.

Ekran görüntüleri: `tmp/reef-preview-20261207/akvaryum-1440.png`, `akvaryum-390.png`, `bulutcuk-tasarim-390.png` ve her yeni türün sevinç kareleri.
