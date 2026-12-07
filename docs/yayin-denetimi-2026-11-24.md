# Web yayın denetimi · 24 Kasım 2026

## Yayın İçeriği

Ana sayfadaki “Yenilikler” penceresi bu sürüm için tarayıcıda bir kez açılır. “Yenilikleri gör” düğmesiyle yeniden açılabilir. On bir bölümde Akıllı Tahta ve yerel PDF, kum havuzu, matematik araçları, sınıf eklentileri, akvaryum, okuma, ajanda, sınavlar, fen/geometri, belge/poster/kelime araçları, oyunlar ve gezinme güncellemeleri açıklanır. Eski bölüm duyuruları çalışma ekranlarında düğmelerin üstünü kapatmaması için kaldırıldı.

Yerel PDF desteği birden fazla sekme, sayfa görünümleri, klavye ve dokunmatik gezinme, metin seçimi, not kopyalama, notlu PDF ve düzenlenebilir yerel dosya içerir. Tarayıcıda saklama sınırlıdır; kaynak PDF dosyaları buluta yüklenmez. Çevrimdışı paket yalnızca kullanıcı isteğiyle hazırlanır.

Ek denetimde 3B desteği olmadığında Hücre Laboratuvarı'nın 2B çalışmaları ve değerlendirmeleri çalışır durumda bırakıldı. Belge Stüdyosu formül alanı ve Poster Yazıcı önizleme araçları küçük ekranlara sığdırıldı.

## Yayın Öncesi Sonuçlar

- `npm test`: **1.053 geçti, 0 başarısız**.
- Derleme: **914** genel web dosyası; mobil uygulamalar, testler, belgeler, bağımlılık klasörleri ve SQL yayın paketine dahil değil.
- Statik denetim: **1.699** yerel bağlantı ve **277** betik/inline betik; eksik dosya veya ayrıştırma hatası yok.
- Chromium ve WebKit: ana sayfa duyurusu 1440×900, 390×844, 320×568 ve 667×375; kapatma, yeniden açma, sürüm bazlı tek gösterim, klavye odağı ve kaydırma.
- PDF: iki tarayıcıda 390/1440 genişlik; sekmelerde ayrı sayfa/not/geri alma, sayfa düzenleri, metin seçimi, kopyala-yapıştır, kaydırma, döndürülmüş sayfa hizası, yakınlaştırma temas noktası, yerel proje ve PDF çıktısı.
- İnternet kapalıyken yeniden yükleme, kaldığı PDF'ye devam, yan yana görünüm ve yerel PDF çıktısı doğrulandı.
- Fosforlu/karakalem saydamlığı, kumda yazma ve geri alma, eklenti yaşam döngüsü ve ses göstergesi tam ekranı doğrulandı.
- Okuma → sorular → karne, Akademi, e-kitap sayfa geçişleri; ajanda görev/yoklama/sınıf ayrımı ve yeniden yükleme; sınav ve analiz akışları örnek verilerle doğrulandı.
- Sınav yerleşimi 320 piksel telefondan tablete ve masaüstüne sekiz görünümde; yönetim menüsü ve matematik kütüphanesi iki tarayıcıda kaydırma ve klavye ile doğrulandı.
- Poster Yazıcı, Kelime Avı, Belge Stüdyosu ve iki yeni 3B oyun; iki tarayıcıda masaüstü/mobil açılış ve çalışma kontrolü. Oyun sahneleri dolu, hareket ediyor, duraklatma/devam çalışıyor; sahne görüntülerinde piksel farkları ölçüldü. Gerçek çok sayfalı poster PDF çıktısı açılarak doğrulandı.
- Hücre laboratuvarında dış 3B dosyası engellendiğinde 2B diyagramlar ve değerlendirmeler iki tarayıcıda 390/1440 genişlikte çalışıyor.

## Yayın Yöntemi Ve Sınırlar

Mevcut çalışma klasöründeki değişiklikler korunarak `origin/main` üzerine ayrı yayın kopyası hazırlandı. Netlify mevcut `scripts/build-web.cjs` ve `.publish` düzeniyle yayınlanır. Yayından sonra `scripts/verify-live-release.cjs` bütün genel dosyaların HTTP durumunu, JS/CSS/WASM türlerini, kritik yeni dosyaların içerik özetini, ana sayfa sürümünü ve `/ads.txt` işlevini doğrular. Canlı tarayıcıda ana sayfa, PDF, araç listesi ve çevrimdışı akış da yeniden sınanır.

Gerçek öğrenci kayıtlarına test verisi yazılmadı; hesaplı işlemler örnek verilerle sınandı. Veritabanı değişikliği, reklam etkinleştirme veya Android/iOS mağaza yayını yapılmadı. Telefon/tablet kontrolleri tarayıcı benzetimidir; fiziksel okul akıllı tahtasında donanım testi yapılmadı.

## Canlı Doğrulama

`1f78a5a53a3edf44192acac8aa765a6677c346f7` sürümü mevcut `main` dalına gönderildi ve **https://kemalogretmenim.com.tr** üzerinde gözlendi.

- Yayın kopyasının 914 genel dosyası çalışma kaynağıyla içerik özeti düzeyinde eşleşti; ayrı yayın kopyasında da 1.053 test geçti.
- Canlıdaki **914/914** dosya HTTP 200 döndürdü. JS, CSS ve WASM içerik türleri doğru; kritik **16** yeni dosyanın SHA-256 özeti yerel paketle eşleşti. `/ads.txt` doğru yanıt verdi. Doğrulamada **0 hata**.
- Ana sayfa duyurusu iki tarayıcıda dört ekran boyutunda canlıda test edildi: otomatik tek gösterim, elle yeniden açma, kapatma, odak ve kaydırma geçti.
- Canlı PDF'de iki tarayıcıda 390/1440 genişlikte yazma, sayfa düzenleri, metin seçimi, kopyalama, klavye gezinmesi, sanallaştırılmış kaydırma ve temas noktasını koruyan yakınlaştırma geçti.
- Canlı sitenin çevrimdışı paketi hazırlanıp ağ kapatıldı; yeniden yükleme, yerel PDF'ye devam ve PDF çıktısı geçti. Saklama alanında yalnızca sınırlı oturum/kaynak kayıtları bulundu.
- Canlı matematik araç kütüphanesi iki tarayıcıda üç ekran boyutunda kaydırma, klavye ve Chromium'da gerçek dokunma olaylarıyla sınandı; son geometri bağlantısına erişildi.

Bu son doğrulama kaydı yerel denetim belgesidir; yalnızca belgeyi güncellemek için ikinci bir üretim yayını tetiklenmedi.

## 25 Kasım · AdSense düzeltmeleri için yayın listesi

Kullanıcı, AdSense'in “Düşük değere sahip içerik” sonucu sonrasında sunulan sekiz maddelik planı onayladı. Google tekil sorunlu sayfaları belirtmedi; aşağıdaki içerik ve kurulum düzenlemeleri bu değerlendirmeyi iyileştirmek için hazırlanmıştır. Onay sonucu Google tarafından verilir.

- **Özgün içerik:** Hesap istemeyen dört tamamlanmış etkinlik rehberi ve katalog: okuma-anlama (özgün hikâye ve kanıt soruları), ritmik sayma (sayı doğrusu ve açıklamalı diziler), kesirler (eş parçalar ve eşdeğerlik), akıllı tahtada ders (eşit paylaşma problemi ve çıkış sorusu). Sınıf düzeyi, uygulama adımları, açıklamalı cevaplar, yayın tarihi ve ilgili gerçek araç bağlantıları içerir.
- **Giriş sayfaları:** Hızlı Okuma, Sınıf Kaynakları, Öğretmen Araçları ve Oyunlar girişlerine özgün açıklama, kullanım adımları ve rehber bağlantıları; E-Kitaplık'a çalışma önerisi eklendi. Aktif çalışma ekranlarına açıklama veya reklam eklenmedi.
- **Başlangıçta görünür içerik:** Ana sayfa ilk HTML yanıtında gerçek rehber başlıklarını ve bağlantılarını sunar. Canlı katalog hata verdiğinde hazır içerikler korunur; hesap/sınıf erişim kuralları korunarak katalog toparlandığında güncel listeye geçilir.
- **Sınıf ve ders yolları:** Beş sınıf sayfasına düzeye uygun özgün örnekler eklendi. Parametreli ders yönlendirme şablonu, tamamlanmamış makale şablonu ve özel hesap/sonuç ekranları arama dizininden hariç tutulur. Gezinme bağlantıları çalışmaya devam eder. Yayındaki metin türündeki eski vitrin makalesi sorgusu bu kontrolde sıfır kayıt döndürdü; yayımlanmamış içerik dizine açılmadı. Yeni rehberlerin tamamı ayrı ve taranabilir adreslerdedir.
- **Gizlilik:** Gerçek hesap, çalışma, yerel depolama ve hizmet sağlayıcıları temel alan gizlilik ve çerez açıklamaları ile ortak alt menü bağlantıları eklendi. Öğrenci verileri reklam koduna hedefleme parametresi olarak eklenmez. Rehber ve gizlilik sayfalarında okuma alanını kapatan kısayol çubuğu gösterilmez.
- **Reklam izin kodu:** Google etiketi, yalnızca etkin ve seçili, görünür bir giriş alanına yaklaşılınca reklam istekleri duraklatılmış hâlde yüklenir. Google'ın yayımlanmış CMP mesajı ve geç gelen gerçek TCF API'si desteklenir. İzin belirsiz/eksik/reddedilmişse birim isteği yoktur. İlk istek öncesinde ayar yeniden okunur; bu sıradaki admin kapatması da geçerlidir. Tüm birimler NPA/PPT kişiselleştirme kapalı ve çocuklara yönelik TFAT=1 işareti taşır. İzin geri alma bağlantısı çerez sayfasındadır.
- **Admin kontrolü:** Reklamları açmadan önce AdSense “Hazır”, yayımlanmış ve sınanmış izin mesajı, otomatik reklamların kapalı ve hassas engellerin kontrol edilmiş olduğunu doğrulayan üç kontrol gerekir. Acil kapatma bunlara bağlı değildir. İnceleme sonucu gelene kadar reklam yayını kapalı kalır.
- **Site haritası:** Özgün rehberler, gizlilik sayfaları ve öğretmen araçları eklendi; parametreli ders şablonları çıkarıldı. Ortak SEO kodu sayfanın açık `noindex` tercihini korur.

**Son adımlar:** Yayın ve canlı doğrulama; AdSense içinde Türkçe Google ziyaretçi tercih mesajının ilk katmanda reddetme ve seçenek yönetimiyle kurulması; canlı izin akışının kontrolü; ardından yeniden inceleme isteği. Bu adımların gerçekleşen durumu aşağıdaki doğrulama kaydına işlenecek.


### 26 Kasım · Yayın öncesi doğrulama

- Çalışma klasöründe **1.063/1.063** test geçti. Kullanıcının 26 Kasım tarihli açık yayın onayı bütün bekleyen web güncellemelerini kapsıyor; güncel yayın kopyasıyla karşılaştırmada bekleyen Ritmik Yılan değişiklikleri ve ilgili testleri birleşik pakete eklendi. Birleşik yayın kopyasında da **1.063/1.063** test geçti; 922 dosya, 1.817 bağlantı ve 277 betik denetimi hatasız tamamlandı. Ritmik Yılan iki oyuncu görünümü 390×844 önizlemede açıldı; yeniden başlatma ve duraklatma doğrulandı, aktif oyunda reklam birimi veya Google reklam betiği yok.
- Yayın paketi **922** genel dosya; **1.817** yerel bağlantı ve **277** betik/inline betik kontrolünde hata yok.
- Tarayıcı önizlemesinde 390×844 ve 1440×900, açık/koyu tema, dört rehber ve iki gizlilik sayfası kontrol edildi; yatay taşma yok. Açıklamalı cevaplar açılıyor. Hızlı okumada sınıf seçilince giriş açıklaması gizleniyor; çalışma alanında Google reklam betiği yüklenmiyor.
- Google hesabında Türkçe “Kemal Öğretmenim – Ziyaretçi reklam tercihleri” mesajı **Taslak** durumunda kaydedildi. İlk katmanda reddetme tüm bölgeler için açık; kapatma reddetme olarak açık; mesaj optimizasyonu kapalı. Canlı gizlilik sayfası doğrulandıktan sonra mesaj yayımlanacak.
- AdSense incelemesi ve gerçek ziyaretçi izin akışının son kontrolü henüz tamamlanmadı; reklamlar etkinleştirilmedi.

- **Birleşik yayın kapsamı:** Ritmik Yılan oyunundaki telefon/tablet dokunmatik yönlendirme, iki oyuncu için ayrı dokunma alanları, hareketli düğmeler, otomatik hafif grafik ve üstten görünüm, gölge/çizim yükünün azaltılması ve ses güncellemesi de bu yayına dahil. Diğer web dosyaları içerik özetiyle yayın kopyasıyla karşılaştırıldı; Unicode dosya adı farkı aynı görselin ikinci kopyası olarak eklenmedi.

### Bölgesel ziyaretçi tercihi

Google’ın Avrupa mesajı Türkiye için küresel bir CMP gibi varsayılmadı. Gerçek Google TCF API’si `gdprApplies=false` bildirdiğinde site, sayfa içinde birinci taraf reklam çerezi tercihi sunar. Bu sinyal kendiliğinden izin sayılmaz; ziyaretçi açıkça izin verene kadar reklam birimi isteği yapılmaz. İzin/ret, sürüm ve zaman 90 gün cihazda saklanır; depolama veya bölge sinyali belirsizse kapalı kalır. GDPR uygulanıyorsa yerel tercih hiçbir zaman gerçek TCF izninin yerine geçmez. Geri alma başka açık sekmedeki birimi de kaldırır. Her iki yolda NPA/PPT ve TFAT=1 korunur. Bu akış ziyaretçinin veya yetkili temsilcisinin geçerli tercih vermesi gerekliliğinin yerine geçmez.

- Bölgesel tercih eklendikten sonraki son birleşik kontrolde **1.066/1.066** test geçti; 922 dosya, 1.818 bağlantı ve 277 betik denetimi hatasız. `052ce2e` birleşik sürümünün Netlify kaydı **Published** olarak görüldü (26 Kasım 00:10, dağıtım `6b074ed16661fbc8bc278527`). Bölgesel tercih sürümü aynı onay kapsamında güncelleniyor.


### 26 Kasım · Canlı yayın ve AdSense yeniden inceleme sonucu

- Kullanıcının tüm bekleyen web değişikliklerini birlikte yayımlama onayıyla `facd0593294b2a23d149fc6ee890abd8b9d4ed02` sürümü GitHub `main` dalına gönderildi. Netlify dağıtımı `6b07504f38243554d43db727`, **26 Kasım 00:17 — Published**, 11 saniye olarak görüldü. Birleşik kapsam dört özgün rehber, giriş açıklamaları, gizlilik/çerez sayfaları, bölgesel reklam tercihi, yönetici kontrolleri ve bekleyen Ritmik Yılan güncellemelerini içerir.
- Son birleşik pakette **1.066/1.066 test** geçti. **922 genel dosya**, **1.818 yerel bağlantı**, **277 betik** kontrolünde hata yok. Bu görevde değişen **40/40 genel dosya canlıda HTTP 200** döndürdü; HTML dışındaki dosyalar yayın paketiyle SHA-256 düzeyinde eşleşti. HTML başlıkları ve son bölgesel tercih açıklamaları doğrulandı. `/ads.txt` HTTP 200 ile doğru yayıncı kaydını veriyor.
- Google AdSense hesabındaki **“Kemal Öğretmenim – Ziyaretçi reklam tercihleri”** mesajı, doğru site ve Türkçe dil ile **Yayınlandı** durumunda doğrulandı. İlk katmanda reddetme ve kapatma=ret açık; mesaj optimizasyonu kapalı. Özel reklam iş ortakları yalnızca Google Advertising Products (755); yeni ortakları otomatik ekleme kapalı; meşru menfaat varsayılanı kapalı; yedek mesaj otomasyonu kapalı.
- **Yeniden inceleme gönderildi.** “Sorunları giderdiğimi onaylıyorum” işaretlenip “İnceleme iste” gönderildikten sonra gerçek hesap durumu **“Hazırlanıyor”**, ayrıntı **“İnceleme istendi”** oldu. Google sonucu henüz vermedi. Ekranda değerlendirmenin genellikle birkaç gün, bazı durumlarda 2–4 hafta sürebileceği yazıyor; onay garantisi yok.
- **Canlı izin kontrolünün sınırı:** Google etiketi duraklatılmış olarak yüklendi; normal tercih düğmesi ve Google'ın belgelenmiş GDPR önizleme adresinde henüz gerçek CMP/TCF tercih ekranı görünmedi. Google yayın penceresi mesajın görünmesinin bir saate kadar sürebileceğini belirtti; gecikmenin kesin nedeni bu kontrolde doğrulanamadı. Siteye ait `.site-ad-unit` oluşturulmadı; Google'ın eklediği görünmeyen `adsbygoogle-noablate` düğümü reklam birimi olarak sayılmadı. Gerçek izin/ret/geri alma akışı doğrulanmadan reklam açılışı tamamlanmış sayılmaz.
- **Reklam anahtarı kapatıldı ve doğrulandı:** İlk son kontrolde `enabled=true` bulundu; önceki kapalı varsayımı düzeltildi. Kullanıcı yönetici oturumunu açtıktan sonra Google Reklamları bölümünden **Reklamları kapat** işlemi tamamlandı. Panelde **“Reklam yayını kapalı.”** sonucu görüldü ve bağımsız salt okunur canlı sorguda **`enabled=false`** doğrulandı. Google onayı ve gerçek canlı izin/ret/geri alma kontrolü tamamlanana kadar reklam yayını kapalı tutulacak. Açma öncesindeki üç doğrulama işareti seçilmedi.

Bu kayıt yerel yayın denetim belgesidir; yalnızca doğrulama kaydını güncellemek için yeni bir üretim dağıtımı tetiklenmedi.

### 30 Kasım birleşik yayın tamamlandı

Kullanıcının tüm bekleyen değişiklikleri tek paketle yayınlama onayı ve Netlify oturumunu açması üzerine `03521fc0e6be4973af53d5b9fba38337b3dab6e4` sürümü `origin/main` dalına gönderildi. Önceki canlı `facd059` korunarak ayrı `codex/release-20261130` yayın kopyasında birleştirme yapıldı. Çalışma klasörü sıfırlanmadı; diğer çalışmalar korunuyor.

- Netlify dağıtımı `6b0dcfa32b3c9b342a321b1a`, **30 Kasım 22:33 — Published**. Yapım ve toplam yayın süresi 13 saniye. Üç sunucu işlevi, dört yönlendirme ve iki başlık kuralı başarıyla yayınlandı. İkinci üretim yayını tetiklenmedi.
- Başlangıçta 168,5 kredi; yayın sonrası panelde 153,5 kredi. Üretim yayın sayısı 6'dan 7'ye, kullanılan yayın kredisi 90'dan 105'e çıktı.
- Çalışma kaynağında ve son canlı üzerine birleştirilmiş yayın kopyasında **1.092/1.092 test geçti**. Eski testlerin anında yeniden bağlantı beklentileri, yeni artan bekleme davranışını kontrollü saatle doğrulayacak şekilde güncellendi; puan korunması ve toparlanma beklentileri kaldırılmadı.
- Paket: **941 genel dosya, 1.841 yerel bağlantı, 281 betik**; statik denetimde sıfır hata. Yayın kopyasının genel dosyaları çalışma paketinin tamamıyla içerik özeti düzeyinde aynı. SQL, özel belgeler, testler ve mobil uygulama kaynak klasörleri genel pakete dahil değil.
- Canlıda **941/941** dosya HTTP 200; JS/CSS/WASM türleri doğru. Kritik 16 dosyanın özeti eşleşti. Bu yayında değişen **34 genel dosyanın** tamamı ayrıca karşılaştırıldı: HTML dışı dosyalarda SHA-256 eşit; HTML'de yalnız Netlify'nin `.html`/`index.html` bağlantı kısaltması, göreli adresi köke göre yazması ve nitelik sıralaması/tırnak biçimi farkları var. Diğer DOM/içerik eşleşiyor; sıfır kalan hata.
- Canlı örnek akvaryumda 12 canlı açıldı; Deniz'e örnek puan verilince 2'den 3'e yükseldi ve besleme bildirimi çıktı. Baloncuk Avı açıldı; Çarpma oyununda 9×8 sorusuna 72 yanıtıyla 10 oyun puanı verildi. Tarayıcı hata kaydı yok. Gerçek öğrenci hesabına test puanı yazılmadı.
- Auth sağlık, sıfır sonuç isteyen profil bağlantısı ve genel ayarlar bağlantısı HTTP 200. Gerçek parola girişi ve fiziksel cihazlar arası eşitleme bu kontrolde denenmedi. Disk IO/bellek baskısının kalıcı azaldığı yalnız bu yayın kontrolünden çıkarılamaz; gerçek kullanım altında ayrıca ölçülmeli.

Bu sürümde yeni BİLSEM bölümü, saat oyunu görselleri, ajanda analiz/rapor ve içe aktarma düzenlemeleri, sınav optik formu, poster hizalama ve akvaryum eşitleme yük azaltmaları birlikte yer alıyor. Önceki oyunlar, akıllı tahta, okuma ve ajanda güncellemeleri korunuyor. Yeni APK derlemesi, veritabanı şeması, erişim politikası, reklam anahtarı veya ücretli plan değişikliği yapılmadı. Bu son kayıt yereldir; yalnız raporu güncellemek için ek yayın yapılmadı.
