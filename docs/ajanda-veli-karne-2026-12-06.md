# Ajanda Karnelerini Veliyle Paylaşma

## Etkinleştirme

1. Önce Supabase veritabanının yedeğini alın. Mevcut öğretmen/veli panelleri ve `teacher_agenda_states` zaten kurulmuş olmalı.
2. SQL Editor içinde yalnızca `supabase-ajanda-veli-karne-20261206.sql` dosyasını çalıştırın. Tekrar çalıştırılabilir. Eski kurulum SQL dosyalarını yeniden çalıştırmak gerekmez. Bu güncelleme admin hesaplarını, kullanıcı rollerini, mevcut öğrenci bağlantılarını veya ajanda verisini değiştirmez.
3. Web kaynaklarını mevcut yayın yöntemiyle yayımlayın. Mobil kaynaklar için `npm run agenda:generate`, testler ve yeni uygulama derlemesi gerekir. Eski APK'ya web yayınıyla yeni yerel ekran gelmez.
4. İlk denemeyi örnek bir öğrenci, iki veli ve ilgisiz üçüncü bir hesapla yapın. Üretimde uygulamalı e-posta gönderimi henüz doğrulanmadı.

## Öğretmen Akışı

- Ajanda > Analiz ve Karneler > **Veliyle Paylaş**.
- Kaydedilmiş ajanda sınıfı için davet kodu oluşturun. Kodu yalnızca o sınıfın velilerine iletin. Kod yenilenebilir veya başvurular kapatılabilir; bu işlemler önceden onaylanmış bağlantıları silmez.
- Veli ad-soyad, okul numarası ve yakınlık bilgisiyle başvurur. Kod hiçbir öğrenci listesini veya karneyi açmaz.
- Öğretmen başvuruyu inceleyerek doğru ajanda öğrencisini seçer. Hesabın e-posta adresinin gerçekten o öğrencinin velisine ait olduğunu ayrıca doğrulayıp **Eşleştir ve Onayla** der. İsim veya okul numarası otomatik onay sebebi değildir.
- Bir öğrenciye en fazla iki veli hesabı onaylanır. Bir veli birden fazla çocuk için ayrı ayrı başvurabilir. Yanlış bağlantı kaldırılıp yeniden eşleştirilebilir.
- Öğrencileri, sınavları, alıcı velileri ve paylaşılacak verileri seçin. Başarı yüzdesi temel karne verisidir. Doğru/yanlış/boş/net, puan, ders ayrıntıları, anonim sınıf ortalaması, sınıf sırası ve ayrıca yazılan veli notu ayrı seçilir.
- Ortalama ve sıra, sınıfın en az beş geçerli sonucunda gösterilir. Diğer öğrencilerin adları, sonuç satırları, telefon/adres/sağlık bilgileri, fotoğraflar ve ajanda iç notları hiçbir paylaşım alanında yoktur.
- **Seçilen Karneleri Onayla ve Paylaş** yalnızca seçilen ve onaylı alıcılara bireysel karne kopyaları oluşturur. Ajanda önce güvenli sürüm kontrolüyle buluta kaydedilir; çakışma veya kaydetme hatasında yayımlama yapılmaz.
- Sonuçlar daha sonra düzeltilse bile önceden onaylanan kopya kendiliğinden değişmez. Tekrar paylaşmak sürümü artırır ve önceki alıcı listesini yeni seçilen listeyle değiştirir. Yeni bir veliye geçmiş karneler otomatik açılmaz.
- **Paylaşımı Geri Çek** erişimi kapatır. Daha önce görülmüş veya dışarıya alınmış bilginin geri alınamayacağı unutulmamalı.

## Veli Akışı

- Web: Veli Paneli > Çocuklarım > Ajanda Sınıfına Katıl. Mobil: Öğretmen Onaylı Karneler > Ajanda Sınıfına Katıl.
- Öğretmen onayı ve ayrıca karne paylaşımı gerekir. Öğrencinin kendi site hesabının olması gerekmez.
- Web ve mobilde **Öğretmen Karneleri** yalnızca bu hesabın onaylandığı çocuklar için yayımlanmış karneleri gösterir. Çocuk seçimi, arama, 10'lu sayfalama ve karne içi ders grafikleri vardır.
- Karne açıldığında okunmamış sayısı azalır. Yeni sürüm tekrar yeni karne sayılır. Web görünürken 60 saniyede bir listeyi yeniler; mobil ekran tekrar açıldığında yeniler.
- Hesap e-postası değişirse öğretmen yeniden onaylayana kadar erişim kapanır. Öğrenci sınıftan silinirse, veli bağlantısı kaldırılırsa veya öğretmen/veli hesabı pasifleşirse yeni okuma istekleri reddedilir.
- Bu yeni bağlantı, eski `parent_student_links` ödev/mesaj bağlantılarından ayrıdır. Eski bağlantılar değiştirilmez veya güvenli eşleştirme atlanarak otomatik taşınmaz.

## E-posta Bildirimleri (İsteğe Bağlı)

Panel içi karne bildirimi SQL ve web yayınıyla çalışır. Gerçek e-posta için ayrıca sunucuda gönderim hizmeti yapılandırılmalıdır. Supabase'in kısıtlanmış varsayılan kayıt e-postası hizmeti kullanılmaz.

Netlify ortam değişkenleri:

| Değişken | Değer |
| --- | --- |
| `SUPABASE_URL` | Projenin `https://...supabase.co` adresi |
| `SUPABASE_SERVICE_ROLE_KEY` | Yalnızca sunucuda tutulan service-role anahtarı |
| `RESEND_API_KEY` | E-posta sağlayıcısının sunucu anahtarı |
| `FAMILY_MAIL_FROM` | Sağlayıcıda doğrulanmış gönderici, ör. `Kemal Öğretmenim <bildirim@alanadiniz>` |

Bu anahtarları sohbet mesajına, HTML/JS dosyasına veya `EXPO_PUBLIC_` değişkenlerine koymayın. Bunlar olmadan görev hiçbir e-posta göndermez. Web ve mobildeki bildirim tercihi açıkça isteğe bağlıdır ve varsayılan olarak kapalıdır.

`agenda-family-mail` yayımlanmış Netlify dağıtımında 10 dakikada bir kuyruk denetler. Veli bildirimleri açmışsa ve öğretmen paylaşımda e-posta seçeneğini işaretlemişse gönderim kuyruğa alınır. Sonradan bildirim açmak geçmiş karneler için e-posta oluşturmaz. Birden fazla karne ayrı bildirimler oluşturabilir. Sağlayıcı kotaları/geçici hatalar gecikmeye sebep olabilir.

Kuyruk güncel onay, hesap e-postası, izin ve paylaşım durumunu yeniden kontrol eder. Kiralama ve aynı gönderim anahtarı tekrarları azaltır; en fazla beş deneme ve 23 saatlik tekrar penceresi vardır. Sağlayıcı teslimatının alıcının gelen kutusuna ulaşacağı garanti edilmez. E-posta içeriğinde öğrenci adı, puan, karne eki veya erişim tokenı bulunmaz; veli kendi hesabıyla giriş yapmalıdır.

**E-posta sahipliği:** Supabase'de `Confirm email` kapalıysa `email_confirmed_at` tek başına bağımsız e-posta sahipliği kanıtı değildir. Öğretmenin veli ve hesap adresini kontrol ederek onaylaması zorunludur. Güvenilir gönderim hizmeti kurulduğunda kayıt e-posta doğrulamasını ayrıca etkinleştirin. Bu güncelleme mevcut kayıt/giriş ayarlarını değiştirmez.

## Güvenlik ve Test

Yeni tablolar RLS ile kapalıdır; istemcilerde doğrudan okuma/yazma izni yoktur. Yetkili işlevler kullanıcı kimliği, öğretmen sahipliği, seçili öğrenci/sınıf, güncel onay ve belirlenmiş alıcıyı kontrol eder. Yeni ekranlar genel admin/karne merkezlerine yönlenmez ve öğretmenin ham ajanda JSON'unu veliye vermez.

- `node --test tests/agenda-family.test.cjs`
- `node tests/agenda-family-sql.cjs /gecici/klasor/node_modules/@electric-sql/pglite`
- `tests/browser/agenda-family.cjs`: 1440/390/320 px web akışları.
- `tests/browser/mobile-family-reports.cjs`: 320/390/738 px gerçek React Native bileşenleri, açık/koyu tema. Bu test fiziksel Android cihaz testi değildir.
- Mobil TypeScript denetimi ve ajanda paket doğrulaması.

Kaynaklar: [Supabase güvenli veritabanı işlevleri](https://supabase.com/docs/guides/database/functions), [Netlify zamanlanmış işlevler](https://docs.netlify.com/build/functions/scheduled-functions/), [Resend gönderim API'si](https://resend.com/docs/api-reference/emails/send-email).
