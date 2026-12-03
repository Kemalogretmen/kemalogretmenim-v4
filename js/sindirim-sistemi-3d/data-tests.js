// data-tests.js — Kolaydan Zora Doğru 5 Kavrama Testi (Her Biri 10 Soru = Toplam 50 Soru)

const TESTS_DATA = (() => {
  // Ortak küçük SVG yardımcı şemaları (Soruların içinde yüksek netlikte görseller!)
  function svgMiniOrganDiagram(labels) {
    // labels: Array of { num, x, y, tx, ty }
    const arrows = labels.map((l) => `
      <line x1="${l.x}" y1="${l.y}" x2="${l.tx}" y2="${l.ty}" stroke="#0f172a" stroke-width="1.6" />
      <circle cx="${l.x}" cy="${l.y}" r="3" fill="#0d9488" />
      <rect x="${l.tx - (l.tx < l.x ? 24 : 0)}" y="${l.ty - 10}" width="24" height="20" rx="5" fill="#0f172a" />
      <text x="${l.tx - (l.tx < l.x ? 12 : -12)}" y="${l.ty + 4}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800">${l.num}</text>
    `).join('');

    return `
      <div class="q-visual-box">
        <svg viewBox="0 0 280 230" class="q-svg-diagram" aria-label="Sindirim Sistemi Modeli">
          <!-- İnsan silüeti -->
          <path d="M140,12 C154,12 162,22 162,36 C162,48 156,56 150,60 L150,70 C172,74 190,82 195,98 L206,155 L192,158 L184,114 L182,216 L98,216 L96,114 L88,158 L74,155 L85,98 C90,82 108,74 130,70 L130,60 C124,56 118,48 118,36 C118,22 126,12 140,12 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.4"/>
          <!-- Ağız & Yutak & Yemek Borusu -->
          <ellipse cx="133" cy="44" rx="10" ry="6" fill="#e11d48" opacity="0.8"/>
          <path d="M141,44 Q143,54 142,66 L142,118 Q142,126 149,128" fill="none" stroke="#db6b73" stroke-width="6" stroke-linecap="round"/>
          <!-- Karaciğer -->
          <path d="M110,126 C112,112 136,112 148,120 C142,128 130,132 122,138 C114,142 108,136 110,126 Z" fill="#991b1b" opacity="0.9"/>
          <!-- Safra Kesesi -->
          <ellipse cx="127" cy="135" rx="6" ry="3.6" fill="#16a34a"/>
          <!-- Mide -->
          <path d="M148,122 C164,118 174,132 168,146 C162,158 144,158 139,149 C136,143 145,142 147,135 Z" fill="#f472b6" stroke="#be185d" stroke-width="1"/>
          <!-- Pankreas -->
          <path d="M138,153 C149,151 161,148 167,147 C167,154 156,158 140,159 Z" fill="#eab308" stroke="#a16207" stroke-width="0.9"/>
          <!-- Kalın Bağırsak -->
          <path d="M114,196 L114,162 Q114,154 124,155 L158,155 Q168,155 168,164 L168,194 Q168,204 154,204 L142,204 L142,217" fill="none" stroke="#c27874" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
          <!-- İnce Bağırsak kıvrımları -->
          <path d="M138,156 C125,162 155,166 155,172 C155,178 124,176 124,183 C124,190 156,188 154,195 C152,200 124,198 120,194" fill="none" stroke="#f9a8a4" stroke-width="7.5" stroke-linecap="round"/>
          ${arrows}
        </svg>
      </div>`;
  }

  const svgMeatBeakers = `
    <div class="q-visual-box">
      <div class="q-beaker-row">
        <div class="q-beaker-card">
          <div class="q-beaker-title">I. Kap</div>
          <div class="q-beaker-glass">
            <div class="q-beaker-liquid">
              <span>37 °C</span>
              <span>Mide öz suyu</span>
            </div>
            <div class="q-meat-chunks"><span></span><span></span><span></span><span></span></div>
          </div>
          <div class="q-beaker-foot">20 g parça et</div>
        </div>
        <div class="q-beaker-card">
          <div class="q-beaker-title">II. Kap</div>
          <div class="q-beaker-glass">
            <div class="q-beaker-liquid">
              <span>37 °C</span>
              <span>Mide öz suyu</span>
            </div>
            <div class="q-meat-minced"></div>
          </div>
          <div class="q-beaker-foot">20 g kıyma et</div>
        </div>
      </div>
    </div>`;

  const svgVillusCompare = `
    <div class="q-visual-box">
      <div class="q-villus-row">
        <div class="q-villus-box">
          <svg viewBox="0 0 150 90" width="150" height="90">
            <rect x="6" y="40" width="138" height="42" rx="6" fill="#fda4af" stroke="#be123c" stroke-width="1.5"/>
            <rect x="6" y="64" width="138" height="18" rx="4" fill="#ef4444" opacity="0.45"/>
            <circle cx="35" cy="24" r="4" fill="#eab308"/><circle cx="75" cy="20" r="4" fill="#eab308"/><circle cx="115" cy="26" r="4" fill="#eab308"/>
            <path d="M75,28 L75,46" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="3,2"/>
          </svg>
          <strong>I. Model (Düz Yüzey)</strong>
        </div>
        <div class="q-villus-box">
          <svg viewBox="0 0 150 90" width="150" height="90">
            <path d="M6,52 Q16,14 26,52 Q36,14 46,52 Q56,14 66,52 Q76,14 86,52 Q96,14 106,52 Q116,14 126,52 Q136,14 144,52 L144,82 L6,82 Z" fill="#fda4af" stroke="#be123c" stroke-width="1.5"/>
            <rect x="6" y="64" width="138" height="18" rx="4" fill="#ef4444" opacity="0.5"/>
            <circle cx="22" cy="14" r="3.5" fill="#eab308"/><circle cx="52" cy="14" r="3.5" fill="#eab308"/><circle cx="82" cy="14" r="3.5" fill="#eab308"/><circle cx="112" cy="14" r="3.5" fill="#eab308"/>
          </svg>
          <strong>II. Model (Villuslu Kıvrımlı Yüzey)</strong>
        </div>
      </div>
    </div>`;

  const svgFaultyPancreas = `
    <div class="q-visual-box">
      <svg viewBox="0 0 240 165" width="240" height="165" aria-label="Hatalı Pankreas Kanalı Modeli">
        <!-- Karaciğer -->
        <path d="M35,45 C40,22 90,20 118,34 C105,50 82,58 55,66 C38,70 30,58 35,45 Z" fill="#991b1b"/>
        <ellipse cx="78" cy="64" rx="12" ry="6" fill="#16a34a"/>
        <!-- Safra kanalı ince bağırsağa -->
        <path d="M88,66 Q102,75 104,102" fill="none" stroke="#16a34a" stroke-width="3"/>
        <!-- Mide -->
        <path d="M120,25 C154,20 176,46 164,74 C154,96 118,96 108,82 C104,74 116,70 120,58 Z" fill="#f472b6" stroke="#be185d" stroke-width="1.5"/>
        <!-- İnce bağırsak başlangıcı -->
        <path d="M108,82 C92,88 94,116 112,124 C132,130 156,125 162,138" fill="none" stroke="#f9a8a4" stroke-width="13" stroke-linecap="round"/>
        <!-- Pankreas (sarı) -->
        <path d="M114,104 C138,100 166,94 184,92 C186,104 162,114 116,114 Z" fill="#facc15" stroke="#a16207" stroke-width="1.3"/>
        <!-- HATALI kanal: Pankreastan yukarı MİDEYE bağlanıyor! -->
        <path d="M148,100 L144,78" fill="none" stroke="#dc2626" stroke-width="3.2" stroke-dasharray="4,2"/>
        <circle cx="144" cy="78" r="4" fill="#dc2626"/>
        <text x="156" y="84" font-size="9.5" fill="#dc2626" font-weight="800">Pankreas kanalı</text>
        <text x="150" y="54" font-size="10" fill="#831843" font-weight="800">Mide</text>
        <text x="46" y="44" font-size="10" fill="#ffffff" font-weight="800">Karaciğer</text>
        <text x="128" y="111" font-size="9.5" fill="#713f12" font-weight="800">Pankreas</text>
        <text x="72" y="146" font-size="9.5" fill="#9f1239" font-weight="800">İnce bağırsak başlangıcı</text>
      </svg>
    </div>`;

  // =========================================================================
  // 5 KAVRAMA TESTİ — KOLAYDAN ZORA DOĞRU (5 × 10 = 50 SORU)
  // =========================================================================
  const TESTS = [
    // ==================== TEST 1: KOLAY ★☆☆☆☆ ====================
    {
      id: 'test1',
      level: 1,
      stars: 1,
      difficultyLabel: 'Seviye 1 • Kolay',
      badgeColor: '#16a34a',
      title: 'Temel Kavramlar ve Sindirim Kanalı',
      description: 'Sindirim tanımı, enzim kavramı, besinin izlediği sırayı ve organların temel görevlerini pekiştiren başlangıç testi.',
      questions: [
        {
          q: 'Büyük yapılı besinlerin vücudun emebileceği küçük parçalara ayrılmasına ne ad verilir?',
          options: ['Solunum', 'Sindirim', 'Boşaltım', 'Dolaşım'],
          answer: 1,
          explanation: 'Sindirim, besinlerin vücudun emebileceği daha küçük parçalara ayrılmasıdır.',
        },
        {
          q: 'Kimyasal sindirimde besinlerin daha küçük yapı taşlarına ayrılmasını hızlandıran maddelere ne ad verilir?',
          options: ['Villus', 'Safra', 'Enzim', 'Bulamaç'],
          answer: 2,
          explanation: 'Enzimler, kimyasal sindirimde besinlerin daha küçük ürünlere ayrılmasını hızlandırır.',
        },
        {
          q: 'Vücuda alınan bir besinin sindirim kanalında izlediği doğru sıralama aşağıdakilerden hangisidir?',
          options: [
            'Ağız → Yemek borusu → Yutak → Mide → İnce bağırsak → Kalın bağırsak → Anüs',
            'Ağız → Yutak → Yemek borusu → Mide → Kalın bağırsak → İnce bağırsak → Anüs',
            'Ağız → Yutak → Yemek borusu → Mide → İnce bağırsak → Kalın bağırsak → Anüs',
            'Ağız → Yutak → Mide → Yemek borusu → İnce bağırsak → Kalın bağırsak → Anüs',
          ],
          answer: 2,
          explanation: 'Sindirim kanalı sırası: Ağız → Yutak → Yemek borusu → Mide → İnce bağırsak → Kalın bağırsak → Anüs şeklindedir.',
        },
        {
          q: 'Aşağıdaki organ çiftlerinden hangisi sindirime YARDIMCI organlardır?',
          options: [
            'Mide ve ince bağırsak',
            'Karaciğer ve pankreas',
            'Yutak ve yemek borusu',
            'Kalın bağırsak ve anüs',
          ],
          answer: 1,
          explanation: 'Karaciğer ve pankreas, besinlerin içinden geçmediği ancak salgıladıkları sıvılarla (safra ve pankreas öz suyu) sindirime katkı sağlayan YARDIMCI organlardır.',
        },
        {
          q: 'Aşağıdaki besin içeriklerinden hangileri sindirime uğramadan emilebilir?',
          options: ['Protein', 'Karbonhidrat', 'Yağ', 'Su, vitamin ve mineraller'],
          answer: 3,
          explanation: 'Su, vitaminler ve mineraller emilmeden önce sindirilmek zorunda değildir.',
        },
        {
          q: 'Sindirim sisteminin en uzun organı olan ve sindirimin tamamlandığı organ aşağıdakilerden hangisidir?',
          options: ['İnce bağırsak', 'Yemek borusu', 'Kalın bağırsak', 'Mide'],
          answer: 0,
          explanation: 'İnce bağırsak sindirim kanalının en uzun bölümüdür. Nişasta, protein ve yağların sindirimi burada tamamlanır ve besinlerin büyük bölümü burada emilir.',
        },
        {
          q: 'Besinleri ağızdan yemek borusuna aktaran ve içinde SİNDİRİM GERÇEKLEŞMEYEN yapı hangisidir?',
          options: ['Mide', 'Yutak', 'İnce bağırsak', 'Ağız'],
          answer: 1,
          explanation: 'Yutak, besinlerin ağızdan yemek borusuna iletilmesini sağlar; yutakta fiziksel ya da kimyasal sindirim gerçekleşmez.',
        },
        {
          q: 'Sindirim sisteminde besin yolculuğunun başladığı ilk organ ve sonlandığı son yapı hangisinde doğru verilmiştir?',
          options: [
            'Yutak – Kalın bağırsak',
            'Ağız – İnce bağırsak',
            'Ağız – Anüs',
            'Mide – Anüs',
          ],
          answer: 2,
          explanation: 'Vücuda alınan bir besinin sindirim yolculuğu AĞIZDA başlar, sindirim sisteminin son yapısı olan ANÜSTE sonlanır.',
        },
        {
          q: 'Besinlerin mide kaslarının kasılıp gevşemesiyle karıştırılarak "bulamaç" hâline getirildiği organ hangisidir?',
          options: ['Ağız', 'Yemek borusu', 'Mide', 'Kalın bağırsak'],
          answer: 2,
          explanation: 'Mide, güçlü kaslarının kasılıp gevşemesiyle besinleri çalkalar ve bulamaç hâline getirerek fiziksel sindirimi sürdürür.',
        },
        {
          q: 'Kalın bağırsaktan gelen sindirilememiş besin atıklarının (dışkı) vücuttan dışarı atılmasını sağlayan yapı hangisidir?',
          options: ['Anüs', 'İnce bağırsak', 'Pankreas', 'Yemek borusu'],
          answer: 0,
          explanation: 'Anüs, sindirim sisteminin dışarıya açılan son bölümüdür ve besin atıklarının (dışkı) vücuttan uzaklaştırılmasını sağlar.',
        },
      ],
    },

    // ==================== TEST 2: KOLAY-ORTA ★★☆☆☆ ====================
    {
      id: 'test2',
      level: 2,
      stars: 2,
      difficultyLabel: 'Seviye 2 • Kolay–Orta',
      badgeColor: '#0d9488',
      title: 'Fiziksel ve Kimyasal Sindirim',
      description: 'Fiziksel (mekanik) ve kimyasal sindirim arasındaki farklar, enzimlerin rolü ve organlardaki sindirim çeşitleri.',
      questions: [
        {
          q: 'Fiziksel (mekanik) sindirimin temel amacı aşağıdakilerden hangisidir?',
          options: [
            'Besinleri doğrudan kana geçecek yapı taşlarına dönüştürmek',
            'Besinlerin temas yüzeyini artırarak kimyasal sindirimin daha kolay ve hızlı gerçekleşmesini sağlamak',
            'Su ve mineralleri parçalayarak atık hâline getirmek',
            'Yalnızca kalın bağırsaktaki emilimi durdurmak',
          ],
          answer: 1,
          explanation: 'Fiziksel sindirim besinleri küçük parçalara ayırıp temas yüzeyini genişleterek enzimlerin (kimyasal sindirimin) daha kolay ve hızlı çalışmasını sağlar.',
        },
        {
          q: 'Aşağıdaki olaylardan hangisi KİMYASAL sindirime örnek verilebilir?',
          options: [
            'Ekmeğin dişlerle çiğnenerek ufalanması',
            'Mide kaslarının besinleri çalkalayıp bulamaç yapması',
            'Tükürük sıvısındaki enzimlerin karbonhidratlara etki etmesi',
            'Safra sıvısının yağları küçük damlacıklara ayırması',
          ],
          answer: 2,
          explanation: 'Tükürük sıvısındaki enzimler karbonhidratların kimyasal sindirimini başlatır. Çiğneme, mide kasları ve safra sıvısı ise FİZİKSEL sindirimdir!',
        },
        {
          q: 'Hem fiziksel hem de kimyasal sindirimin ilk kez BAŞLADIĞI organ aşağıdakilerden hangisidir?',
          options: ['Ağız', 'Yutak', 'Mide', 'İnce bağırsak'],
          answer: 0,
          explanation: 'Ağızda dişlerle fiziksel sindirim, tükürükteki amilazla da nişastanın kimyasal sindirimi başlar. Bu yüzden her iki sindirimin başladığı ilk organ AĞIZDIR.',
        },
        {
          q: 'Yemek borusu ile ilgili aşağıda verilen ifadelerden hangisi doğrudur?',
          options: [
            'İçindeki enzimler karbonhidratları sindirir.',
            'Kas hareketleriyle besinlerin fiziksel sindirimini yapar.',
            'Yutaktan gelen besinleri kas hareketleriyle mideye iletir; burada sindirim gerçekleşmez.',
            'Sindirilen besinlerin ilk kez kana emildiği organdır.',
          ],
          answer: 2,
          explanation: 'Yemek borusu besinleri yalnızca kas hareketleriyle mideye taşır; yemek borusunda fiziksel ya da kimyasal SİNDİRİM GERÇEKLEŞMEZ.',
        },
        {
          q: 'Aşağıdaki organların hangisi sindirim enzimi salgılamaz ve kalan suyun emilimine katkıda bulunur?',
          options: ['Ağız', 'Mide', 'İnce bağırsak', 'Kalın bağırsak'],
          answer: 3,
          explanation: 'Kalın bağırsak kalan suyun ve bazı minerallerin emilimine katkı sağlar. Buradaki bakteriler liflerin bir bölümünü parçalayabilir.',
        },
        {
          q: 'Proteinlerin kimyasal sindiriminin ilk kez başladığı organ ve salgı aşağıdakilerden hangisidir?',
          options: [
            'Ağız – Tükürük sıvısı',
            'Mide – Mide öz suyu',
            'İnce bağırsak – Safra sıvısı',
            'Kalın bağırsak – Pankreas öz suyu',
          ],
          answer: 1,
          explanation: 'Proteinlerin kimyasal sindirimi MİDEDE, mide öz suyunda bulunan enzimler yardımıyla başlar ve ince bağırsakta tamamlanır.',
        },
        {
          q: 'Safra sıvısı ile ilgili aşağıda verilen ifadelerden hangisi YANLIŞTIR?',
          options: [
            'Karaciğer tarafından üretilir.',
            'Safra kesesinde depolanır ve kanalla ince bağırsağa gönderilir.',
            'Yağları küçük yağ damlacıklarına ayırarak fiziksel sindirime katkı sağlar.',
            'İçindeki güçlü enzimlerle yağların kimyasal sindirimini tamamlar.',
          ],
          answer: 3,
          explanation: 'Safra sıvısı ENZİM İÇERMEZ! Yağların kimyasal değil, FİZİKSEL (mekanik) sindirimini gerçekleştirir.',
        },
        {
          q: 'Aşağıdaki sindirim olaylarından hangileri FİZİKSEL sindirim grubunda yer alır?\nI. Ekmeğin ağızda çiğnenmesi\nII. Proteinlerin midede pepsin tarafından daha küçük parçalara ayrılması\nIII. Yağların safra sıvısı ile küçük damlacıklara bölünmesi',
          options: ['Yalnız I', 'I ve II', 'I ve III', 'I, II ve III'],
          answer: 2,
          explanation: 'I (çiğneme) ve III (safra sıvısının yağları damlacıklara bölmesi) FİZİKSEL sindirimdir. II (mide öz suyu enzimleri) ise KİMYASAL sindirimdir.',
        },
        {
          q: 'Kimyasal sindirimin gerçekleşebilmesi için besinlere mutlaka hangi iki madde etki etmelidir?',
          options: [
            'Dişler ve kaslar',
            'Enzim ve su',
            'Safra ve dışkı',
            'Villus ve oksijen',
          ],
          answer: 1,
          explanation: 'Sindirim enzimleri ve su, besin moleküllerinin daha küçük ürünlere ayrılmasını sağlar.',
        },
        {
          q: 'Sindirim sistemini oluşturan yapı ve organlarla ilgili aşağıdaki ifadelerden hangisi YANLIŞTIR?',
          options: [
            'İnce bağırsak, safra salgısını üreterek yağların fiziksel sindirimini sağlar.',
            'Midede proteinlerin kimyasal sindirimi başlar.',
            'Kalın bağırsakta su ve minerallerin emilimi gerçekleşir.',
            'Ağızda dişler besinleri küçük parçalara ayırarak fiziksel sindirime yardımcı olur.',
          ],
          answer: 0,
          explanation: 'Safra salgısını ince bağırsak DEĞİL, KARACİĞER üretir! Safra yalnızca bir kanalla ince bağırsağa gönderilerek görev yapar.',
        },
      ],
    },

    // ==================== TEST 3: ORTA ★★★☆☆ ====================
    {
      id: 'test3',
      level: 3,
      stars: 3,
      difficultyLabel: 'Seviye 3 • Orta',
      badgeColor: '#2563eb',
      title: 'Yardımcı Organlar, Besinler ve Villuslar',
      description: 'Karaciğer ve pankreasın görevleri, besin içeriklerinin sindirim başlangıç-bitiş organları ve ince bağırsaktaki villuslar.',
      questions: [
        {
          q: 'Karaciğer ve pankreas hakkında öğrencilerin yaptığı aşağıdaki yorumlardan hangisi DOĞRUDUR?',
          options: [
            'Karaciğer ve pankreas sindirime yardımcıdır, ancak besinlerin ilerlediği sindirim kanalının parçası değildir.',
            'Pankreas salgısı yalnızca proteinlerin kimyasal sindiriminde görev alır.',
            'Karaciğer, yağları kimyasal olarak yapı birimlerine ayırır.',
            'Pankreas salgısı kalın bağırsağa dökülerek sindirimi tamamlar.',
          ],
          answer: 0,
          explanation: 'Besinler karaciğer ve pankreasın içinden geçmez; bu iki organ sindirim kanalının parçası olmayıp salgılarını kanallarla ince bağırsağa gönderen yardımcı organlardır.',
        },
        {
          q: 'Aşağıdaki tabloda bazı besin içeriklerinin kimyasal sindiriminin başladığı ve tamamlandığı organlar verilmiştir.\nBuna göre I, II ve III numaralı besinler sırasıyla hangileridir?',
          visual: `
            <table class="q-table">
              <thead><tr><th>Besin İçeriği</th><th>İlk Kimyasal Etkinin Görüldüğü Bölge</th><th>Kimyasal Sindirimi Nerede Tamamlanır?</th></tr></thead>
              <tbody>
                <tr><td><strong>I</strong></td><td>Ağız ve mide (sınırlı)</td><td>İnce bağırsak</td></tr>
                <tr><td><strong>II</strong></td><td>Ağız (tükürük amilazı)</td><td>İnce bağırsak</td></tr>
                <tr><td><strong>III</strong></td><td>Mide (pepsin)</td><td>İnce bağırsak</td></tr>
              </tbody>
            </table>`,
          options: [
            'Yağ – Karbonhidrat – Protein',
            'Yağ – Su – Protein',
            'Protein – Karbonhidrat – Yağ',
            'Karbonhidrat – Yağ – Su',
          ],
          answer: 0,
          explanation: 'I yağdır. Kimyasal sindiriminin büyük bölümü ince bağırsaktadır. II nişastadır, bir karbonhidrattır. III proteindir.',
        },
        {
          q: 'İnce bağırsağın iç yüzeyinde bulunan ve girintili çıkıntılı bir yapı oluşturan VİLLUSLARIN temel görevi nedir?',
          options: [
            'Besinleri çiğneyerek parçalamak',
            'Besinlerin emilebildiği yüzeyi genişletmek',
            'Safra sıvısı üreterek depolamak',
            'Yemek borusundaki kas hareketlerini başlatmak',
          ],
          answer: 1,
          explanation: 'Villuslar ince bağırsağın emilim yüzeyini büyütür. Basit şeker ve amino asitler kana, yağların büyük bölümü ise önce lenfe geçer.',
        },
        {
          q: 'Sindirim sisteminde salgılanan aşağıdaki sıvılardan hangileri besinlerin KİMYASAL sindiriminde görevlidir?\n(Tükürük sıvısı, Safra sıvısı, Mide öz suyu, Pankreas öz suyu)',
          options: [
            'Tükürük sıvısı ve mide öz suyu',
            'Safra sıvısı ve pankreas öz suyu',
            'Tükürük sıvısı, mide öz suyu ve pankreas öz suyu',
            'Tükürük sıvısı, safra sıvısı, mide öz suyu ve pankreas öz suyu',
          ],
          answer: 2,
          explanation: 'Tükürük, mide öz suyu ve pankreas öz suyu ENZİM içerir ve kimyasal sindirim yapar. Safra sıvısı enzim içermediği için yalnızca fiziksel sindirim yapar!',
        },
        {
          q: 'Karbonhidrat, protein ve yağların TAMAMININ kimyasal sindiriminde görevli enzimleri içeren salgıyı üreten organ hangisidir?',
          options: ['Karaciğer', 'Pankreas', 'Mide', 'Kalın bağırsak'],
          answer: 1,
          explanation: 'Pankreas tarafından salgılanan pankreas öz suyu ince bağırsağa gönderilir ve karbonhidrat, protein ve yağların üçünün de kimyasal sindiriminde görev alır.',
        },
        {
          q: 'Sindirim sistemi organları üç gruba ayrılıyor:\n• Sindirimin gerçekleştiği organlar\n• Sindirime yardımcı organlar\n• Sindirimin gerçekleşmediği yapı ve organlar\nBuna göre aşağıdaki çiftlerden hangisindeki iki organ AYNI grupta yer ALMAZ?',
          options: [
            'Yemek borusu – Kalın bağırsak',
            'Ağız – Mide',
            'Pankreas – Karaciğer',
            'Karaciğer – İnce bağırsak',
          ],
          answer: 3,
          explanation: 'Yemek borusu ve kalın bağırsak sindirim enzimi salgılamaz. Ağız ve midede sindirim gerçekleşir. Pankreas ve karaciğer yardımcı organlardır. Ancak Karaciğer yardımcı organ, İnce bağırsak ise sindirimin gerçekleştiği kanal organıdır!',
        },
        {
          q: 'Bir öğrenci üç sindirim organı için şu notları yazmıştır:\n• K: Besinler kas hareketleriyle karıştırılır, bazı besinlerin kimyasal sindirimi başlar.\n• L: Sindirimin büyük bölümü tamamlanır ve besinler emilir.\n• M: Su ve minerallerin geri emilimi gerçekleşir.\nBuna göre K, L ve M organları sırasıyla hangileridir?',
          options: [
            'Mide – İnce bağırsak – Kalın bağırsak',
            'Ağız – Mide – İnce bağırsak',
            'İnce bağırsak – Kalın bağırsak – Mide',
            'Kalın bağırsak – İnce bağırsak – Yemek borusu',
          ],
          answer: 0,
          explanation: 'K = Mide (kaslarla karıştırma + protein kimyasal sindirimi başlar), L = İnce bağırsak (sindirilen besinler villuslardan emilir), M = Kalın bağırsak (su ve mineral geri emilimi).',
        },
        {
          q: 'Zeytinyağlı salata, ızgara tavuk, tam buğday ekmeği ve su içeren bir öğünde safra hangi içeriği ince bağırsakta küçük damlacıklara dağıtır?',
          options: ['Tam buğday ekmeği (Karbonhidrat)', 'Izgara tavuk (Protein)', 'Zeytinyağı (Yağ)', 'Su'],
          answer: 2,
          explanation: 'Safra, zeytinyağını küçük damlacıklara dağıtır. Bu işlem lipazın yağ moleküllerine ulaşabildiği yüzeyi artırır.',
        },
        {
          q: 'Karaciğerin ürettiği safra salgısının vücuttaki izlediği doğru yol aşağıdakilerden hangisidir?',
          options: [
            'Karaciğer → Safra kesesi → İnce bağırsak',
            'Karaciğer → Mide → İnce bağırsak',
            'Pankreas → Safra kesesi → Kalın bağırsak',
            'Safra kesesi → Karaciğer → Yemek borusu',
          ],
          answer: 0,
          explanation: 'Safra salgısı karaciğerde üretilir, safra kesesinde depolanır ve bir kanalla ince bağırsağa gönderilerek yağların fiziksel sindirimini yapar.',
        },
        {
          q: 'Aşağıdaki besinlerden hangisinin kimyasal sindirimi hem AĞIZDA hem de İNCE BAĞIRSAKTA gerçekleşir?',
          options: ['Tereyağı', 'Yumurta akı', 'Makarna (Karbonhidrat)', 'Maden suyu (Mineral)'],
          answer: 2,
          explanation: 'Karbonhidratların kimyasal sindirimi ağızda tükürükle başlar, ince bağırsakta pankreas öz suyu ve bağırsak enzimleriyle tamamlanır.',
        },
      ],
    },

    // ==================== TEST 4: ORTA-ZOR ★★★★☆ ====================
    {
      id: 'test4',
      level: 4,
      stars: 4,
      difficultyLabel: 'Seviye 4 • Orta–Zor',
      badgeColor: '#7c3aed',
      title: 'Deney Düzeneği, Tablo ve Benzetim Analizi',
      description: 'Laboratuvar deneyleri, numaralı anatomik modeller, bilimsel hata tespiti ve benzetim (analoji) soruları.',
      questions: [
        {
          q: 'Aşağıdaki modelde sindirim sistemine ait bazı yapı ve organlar numaralandırılmıştır. Buna göre besinlerin KİMYASAL SİNDİRİMİNDE doğrudan gerçekleştiği yapı ve organlar hangileridir?',
          visual: svgMiniOrganDiagram([
            { num: 'I',   x: 132, y: 44,  tx: 64,  ty: 44  }, // Ağız
            { num: 'II',  x: 142, y: 95,  tx: 218, ty: 95  }, // Yemek borusu
            { num: 'III', x: 114, y: 174, tx: 60,  ty: 174 }, // Kalın bağırsak
            { num: 'IV',  x: 158, y: 140, tx: 222, ty: 140 }, // Mide
          ]),
          options: ['Yalnız IV', 'I ve II', 'I ve IV', 'I, III ve IV'],
          answer: 2,
          explanation: 'I = Ağız (karbonhidrat kimyasal sindirimi), II = Yemek borusu (sindirim yok), III = Kalın bağırsak (sindirim yok), IV = Mide (protein kimyasal sindirimi). Doğru cevap: I ve IV!',
        },
        {
          q: 'Bir araştırmacı özdeş iki kaba eşit miktarda 37 °C mide öz suyu koyup I. kaba 20 g parça et, II. kaba 20 g kıyma et ekliyor. Belirli bir süre sonra II. kaptaki etin daha kısa sürede sindirildiğini gözlemliyor. Bu durumun temel sebebi aşağıdakilerden hangisidir?',
          visual: svgMeatBeakers,
          options: [
            'Kıymanın, mide öz suyunun asitliğini artırması',
            'Etin küçük parçalara ayrılarak temas yüzeyinin artırılmış olması',
            'Kıyma hâline getirilen etin protein yapısının tamamen değişmesi',
            'Mide öz suyunun yalnızca küçük parçalı besinleri sindirebilmesi',
          ],
          answer: 1,
          explanation: 'Parça etin kıyma hâline getirilmesi fiziksel sindirime benzer şekilde etin TEMAS YÜZEYİNİ artırır; böylece mide öz suyundaki enzimler daha fazla yüzeye aynı anda etki ederek sindirimi hızlandırır.',
        },
        {
          q: 'Bir öğrenci yediği besinin vücuttaki yolculuğunu şöyle anlatıyor:\n"Besinler ilk olarak ağızda hem fiziksel hem kimyasal değişime uğrar. Daha sonra yutak ve yemek borusundan sindirime uğramadan geçer ve mideye iletilir. Proteinlerin kimyasal sindirimi ilk olarak midede başlar. İnce bağırsakta sindirimin büyük bölümü tamamlanır ve besinler emilir. Kalın bağırsakta kendi ürettiği sindirim enzimleriyle proteinlerin sindirimi sürer."\nÖğrencinin anlatımında hangi bölümde BİLİMSEL BİR HATA vardır?',
          options: [
            'Ağızla ilgili bölümde',
            'Yutak ve yemek borusuyla ilgili bölümde',
            'Mide ve ince bağırsakla ilgili bölümde',
            'Kalın bağırsakla ilgili bölümde',
          ],
          answer: 3,
          explanation: 'Kalın bağırsak proteinleri sindiren enzimler salgılamaz. Kalan su ve minerallerin bir bölümünü emer.',
        },
        {
          q: 'İnsan vücudundaki sindirim yolculuğu bir nehirdeki taşımacılığa benzetildiğinde; nehrin suyunun geri çekildiği, zeminin kuruduğu ve sadece çamurlaşmış atıkların kaldığı bölüm hangi organı temsil eder?',
          options: ['Ağız', 'Kalın bağırsak', 'Mide', 'İnce bağırsak'],
          answer: 1,
          explanation: 'Suyun geri emildiği ve geriye yalnızca katılaşmış/çamurlaşmış atıkların (dışkı) kaldığı bölüm KALIN BAĞIRSAĞI temsil eder.',
        },
        {
          q: 'Fen bilimleri öğretmeni sindirim sistemini bir fabrikaya benzetiyor:\n1. Ağız | 2. Yutak ve yemek borusu | 3. Mide | 4. İnce bağırsak | 5. Kalın bağırsak\na. Geri kazanım ve atık hazırlama | b. Karıştırma ve asit tankı | c. Taşıma bandı | d. Rafineri (arıtma) ve dağıtım merkezi | e. Giriş ve parçalama ünitesi\nAşağıdaki eşleştirmelerden hangisi HATALIDIR?',
          options: ['1 – e', '2 – c', '3 – a', '4 – d'],
          answer: 2,
          explanation: '3 (Mide) → "b. Karıştırma ve asit tankı" ile eşleşmelidir! "a. Geri kazanım ve atık hazırlama" ise Kalın bağırsağa (5) aittir. Dolayısıyla 3 – a hatalıdır.',
        },
        {
          q: 'Bir öğrenci safra sıvısının görevini araştırmak için özdeş 3 tüpe eşit miktarda aynı tür yağ ve su koyup aşağıdaki deney sonuçlarını elde ediyor:\nBu deneyde 2. tüpte yağ damlacıklarının küçülmesine rağmen yapı taşlarına ayrılmaması neyi gösterir?',
          visual: `
            <table class="q-table">
              <thead><tr><th>Tüp</th><th>Eklenen Maddeler</th><th>Yağ Damlacıkları</th><th>Yapı Taşlarına Ayrılma</th></tr></thead>
              <tbody>
                <tr><td><strong>1. tüp</strong></td><td>Yağ + su + pankreas öz suyu</td><td>Zamanla küçülür</td><td>Gerçekleşir</td></tr>
                <tr><td><strong>2. tüp</strong></td><td>Yağ + su + safra sıvısı</td><td>Küçük damlacıklara ayrılır</td><td>Gerçekleşmez</td></tr>
                <tr><td><strong>3. tüp</strong></td><td>Yağ + su + safra + pankreas öz suyu</td><td>Küçük damlacıklara ayrılır</td><td>1. tüpe göre daha kısa sürede</td></tr>
              </tbody>
            </table>`,
          options: [
            'Safra sıvısı yağların yapı taşlarına ayrılmasını sağlar.',
            'Safra sıvısı yağların kimyasal sindirimini tek başına gerçekleştirmez.',
            'Safra sıvısı yalnızca pankreas öz suyu bulunmadığında görev yapar.',
            'Safra sıvısı yağların yalnızca kimyasal sindiriminde görev yapar.',
          ],
          answer: 1,
          explanation: '2. tüpte safra yağ damlacıklarını küçültmüş (fiziksel sindirim) ama yapı taşlarına ayıramamıştır. Bu durum safranın kimyasal sindirim yapmadığını (enzim içermediğini) kanıtlar.',
        },
        {
          q: 'Yukarıdaki 3 tüplü deneyde 1. ve 3. tüpler karşılaştırıldığında 3. tüpte yağların kimyasal sindiriminin daha kısa sürede tamamlandığı görülüyor. Bunun nedeni aşağıdakilerden hangisidir?',
          options: [
            'Safra sıvısının yağları doğrudan yapı taşlarına ayırması',
            'Safra sıvısının yağların hem fiziksel hem kimyasal sindirimini tek başına tamamlaması',
            'Pankreas öz suyunun yalnızca safra ile birleştiğinde kimyasal sindirim yapabilmesi',
            'Safra sıvısının yağları küçük damlacıklara ayırarak pankreas öz suyunun etkisini kolaylaştırması',
          ],
          answer: 3,
          explanation: 'Safra sıvısı yağları küçük damlacıklara ayırıp yüzey alanını artırdığı için, 3. tüpte pankreas öz suyu enzimleri yağlara çok daha hızlı etki eder!',
        },
        {
          q: 'Bir öğrenci organ görevleri tablosunda şunları yazmıştır:\n• Ağız: Besinleri dişler yardımıyla küçük parçalara ayırır.\n• Yemek borusu: Besinleri mideye iletir.\n• Mide: Besinlerin kana geçmesini sağlar.\n• İnce bağırsak: Sindirimi tamamlanan besinlerin emilimini sağlar.\nBu tabloyla ilgili hangi değerlendirme doğrudur?',
          options: [
            'Ağızla ilgili bilgi yanlıştır çünkü fiziksel sindirim midede başlar.',
            'Yemek borusuyla ilgili bilgi yanlıştır çünkü yemek borusunda emilim gerçekleşir.',
            'Mideyle ilgili bilgi yanlıştır çünkü besinlerin kana geçişi büyük oranda ince bağırsakta gerçekleşir.',
            'İnce bağırsakla ilgili bilgi yanlıştır çünkü ince bağırsakta yalnızca fiziksel sindirim gerçekleşir.',
          ],
          answer: 2,
          explanation: 'Mide besinlerin kana geçmesini sağlamaz; sindirilen besinlerin kana geçişi (emilimi) büyük oranda İNCE BAĞIRSAKTAKİ villuslar aracılığıyla gerçekleşir.',
        },
        {
          q: 'Aşağıdaki numaralandırılmış modelde SİNDİRİMİN GERÇEKLEŞMEDİĞİ yapı ve organlar hangisinde doğru verilmiştir?',
          visual: svgMiniOrganDiagram([
            { num: '1', x: 141, y: 55,  tx: 64,  ty: 55  }, // Yutak
            { num: '2', x: 158, y: 138, tx: 222, ty: 138 }, // Mide
            { num: '3', x: 122, y: 124, tx: 60,  ty: 124 }, // Karaciğer (besin geçmez, içinde sindirim olmaz)
            { num: '4', x: 154, y: 154, tx: 60,  ty: 154 }, // Pankreas (besin geçmez, içinde sindirim olmaz)
            { num: '5', x: 140, y: 180, tx: 222, ty: 180 }, // İnce bağırsak
            { num: '6', x: 114, y: 192, tx: 60,  ty: 192 }, // Kalın bağırsak
          ]),
          options: ['1 ve 6', '3 ve 4', '1, 3, 4 ve 6', '2 ve 5'],
          answer: 2,
          explanation: '2 (Mide) ve 5 (İnce bağırsak) sindirimin gerçekleştiği organlardır. 1 (Yutak), 6 (Kalın bağırsak) ile besinin içinden geçmediği 3 (Karaciğer) ve 4 (Pankreas) organlarında sindirim olayı gerçekleşmez!',
        },
        {
          q: '3 tüplü safra ve pankreas deneyine göre aşağıdaki çıkarımlardan hangisine ULAŞILAMAZ?\n(1. tüp: Yağ+su+pankreas öz suyu → sindirim olur; 2. tüp: Yağ+su+safra → sadece küçük damlacıklar; 3. tüp: Yağ+su+safra+pankreas → daha hızlı sindirim)',
          options: [
            'Safra sıvısı, yağları yapı taşlarına ayıran sindirim enzimlerini içerir.',
            'Pankreas öz suyu, yağların kimyasal sindiriminde görev alır.',
            'Safra sıvısı, yağ damlacıklarının küçülmesini sağlar.',
            'Safra sıvısı, pankreas öz suyunun yağlara etki etmesini kolaylaştırır.',
          ],
          answer: 0,
          explanation: '2. tüpte yapı taşlarına ayrılma gerçekleşmediği için safra sıvısının sindirim enzimi içerdiği çıkarımına KESİNLİKLE ULAŞILAMAZ!',
        },
      ],
    },

    // ==================== TEST 5: ZOR / YENİ NESİL ★★★★★ ====================
    {
      id: 'test5',
      level: 5,
      stars: 5,
      difficultyLabel: 'Seviye 5 • Zor / Yeni Nesil',
      badgeColor: '#be123c',
      title: 'Beceri Temelli & LGS Tarzı Değerlendirme',
      description: 'Klinik vaka analizi, hatalı anatomik model tespiti, çok basamaklı deney yorumlama ve yeni nesil beceri temelli sorular.',
      questions: [
        {
          q: 'Uzun süredir devam eden ishal rahatsızlığı nedeniyle doktora başvuran bir hastaya doktor şöyle diyor:\n"Uzun süren ishalde vücudun su ve mineral dengesi bozulabilir. Ayrıca sindirim kanalında bazı maddelerin geri emilimi yeterince gerçekleşmediği için bu durum ortaya çıkar."\nBuna göre bu durum hangi sindirim sistemi organının görevleriyle daha doğrudan ilişkilidir?',
          options: ['Kalın bağırsak', 'Yutak', 'Ağız', 'Anüs'],
          answer: 0,
          explanation: 'Besin atıklarından geriye kalan su, bazı mineral ve vitaminlerin geri emilimi KALIN BAĞIRSAKTA gerçekleşir. İshalde bu geri emilim yeterince yapılamadığı için su ve mineral kaybı oluşur.',
        },
        {
          q: 'Bir öğrenci ince bağırsağın iç yüzeyindeki kıvrım ve villusların önemini göstermek için iki farklı yüzey modeli hazırlayıp her ikisine eşit miktarda sindirilmiş besin çözeltisi temas ettiriyor. Bir süre sonra II. modelde çok daha fazla madde geçişi gözlemliyor. Öğrenci bu deneyle neyi göstermek istemiştir?',
          visual: svgVillusCompare,
          options: [
            'Midede kas hareketlerinin sindirime katkı sağladığını',
            'Villusların emilim yüzeyini artırarak besinlerin kana geçişini hızlandırdığını',
            'Safranın kimyasal sindirim yaptığını',
            'Yemek borusunun enzim salgıladığını',
          ],
          answer: 1,
          explanation: 'II. modeldeki kıvrımlı/çıkıntılı villus yapısı yüzey alanını büyük ölçüde genişlettiği için aynı sürede çok daha fazla sindirilmiş besinin kana geçişini (emilimi) sağlar.',
        },
        {
          q: 'Bir gıda fabrikasında taşıma bandı üzerinde ilerleyen büyük parçalı ham maddelerin karıştırma tankına girmekte zorlandığı ve bant üzerinde biriktiği fark edilmiştir. Mühendisler, girişteki parçalama ünitesinin ham maddeleri yeterince küçük parçalara ayırmadığını belirlemiştir.\nBu durum insan sindirim sistemiyle ilişkilendirildiğinde, besinlerin mideye geçişinin kolaylaşması için ne yapılmalıdır?',
          options: [
            'Mide öz suyunun asitlik derecesini artırmak',
            'İnce bağırsaktaki emilimi hızlandırmak',
            'Besinleri ağızda daha çok çiğneyerek fiziksel sindirimi artırmak',
            'Yemek borusundaki kas hareketlerini durdurmak',
          ],
          answer: 2,
          explanation: 'Girişteki parçalama ünitesi AĞIZ, taşıma bandı YEMEK BORUSU, karıştırma tankı MİDEDİR. Lokmaların yemek borusundan rahat ilerleyip midede kolay sindirilmesi için besinler ağızda iyice çiğnenmelidir!',
        },
        {
          q: 'Fen bilimleri öğretmeni öğrencilerine aşağıdaki sindirim sistemi modelini göstererek "Modelin bilimsel uygunluğu hakkında ne söyleyebilirsiniz?" diye soruyor. Hangi öğrencinin yorumu DOĞRUDUR?',
          visual: svgFaultyPancreas,
          options: [
            'Model doğrudur; tüm sindirim sistemi yapı ve organlarının yeri ve bağlantıları düzgündür.',
            'Model hatalıdır; hatanın düzeltilmesi için karaciğer ile pankreasın yerleri değiştirilmelidir.',
            'Model hatalıdır; hatanın düzeltilmesi için mide ile karaciğer doğrudan birbirine bağlanmalıdır.',
            'Model hatalıdır; hatanın düzeltilmesi için pankreasa ait kanal mide ile değil ince bağırsağın ilk bölümü ile bağlantılı olmalıdır.',
          ],
          answer: 3,
          explanation: 'Şekilde pankreas kanalı hatalı olarak MİDEYE bağlanmıştır! Gerçek insan anatomisinde hem safra kanalı hem de pankreas kanalı İNCE BAĞIRSAĞIN ilk bölümüne (onikiparmak bağırsağı) açılır.',
        },
        {
          q: 'Dört bölmeli sanal deneyde, üç sindirim sıvısı seçili enzimleriyle temsil ediliyor. Bu koşullardaki kimyasal sindirim sonuçları (+ etki, − etki yok) tabloda verilmiştir.\nBuna göre I, II, III ve IV bölmelerindeki besin içerikleri sırasıyla hangisi olabilir?',
          visual: `
            <table class="q-table">
              <thead><tr><th>Sindirim Sıvıları</th><th>I</th><th>II</th><th>III</th><th>IV</th></tr></thead>
              <tbody>
                <tr><td>Mide modeli (pepsin)</td><td>–</td><td>–</td><td><strong>+</strong></td><td>–</td></tr>
                <tr><td>Tükürük modeli (amilaz)</td><td>–</td><td><strong>+</strong></td><td>–</td><td><strong>+</strong></td></tr>
                <tr><td>Pankreas öz suyu</td><td><strong>+</strong></td><td><strong>+</strong></td><td><strong>+</strong></td><td><strong>+</strong></td></tr>
              </tbody>
            </table>`,
          options: [
            'I: Yağ, II: Karbonhidrat, III: Protein, IV: Karbonhidrat',
            'I: Protein, II: Yağ, III: Karbonhidrat, IV: Su',
            'I: Karbonhidrat, II: Protein, III: Yağ, IV: Protein',
            'I: Su, II: Karbonhidrat, III: Protein, IV: Yağ',
          ],
          answer: 0,
          explanation: 'I yalnız pankreas öz suyu (+) → YAĞ. II ve IV tükürük (+) + pankreas (+) → KARBONHİDRAT. III mide öz suyu (+) + pankreas (+) → PROTEİN!',
        },
        {
          q: '20 g parça et ve 20 g kıyma etin 37 °C sıcaklıktaki eşit miktarlarda mide öz suyuna bırakıldığı kontrollü deneyde; BAĞIMSIZ değişken, BAĞIMLI değişken ve KONTROL EDİLEN (sabit tutulan) değişken aşağıdakilerin hangisinde doğru verilmiştir?',
          options: [
            'Bağımsız: Sıcaklık | Bağımlı: Et miktarı | Sabit: Etin temas yüzeyi',
            'Bağımsız: Etin parça büyüklüğü (temas yüzeyi) | Bağımlı: Sindirim süresi | Sabit: Sıcaklık, et kütlesi ve mide öz suyu miktarı',
            'Bağımsız: Sindirim süresi | Bağımlı: Mide öz suyu miktarı | Sabit: Etin parça büyüklüğü',
            'Bağımsız: Mide öz suyu türü | Bağımlı: Sıcaklık | Sabit: Sindirim süresi',
          ],
          answer: 1,
          explanation: 'Araştırmacının bilerek farklı tuttuğu değişken (Bağımsız): Etin parça büyüklüğü/temas yüzeyi. Buna bağlı değişen sonuç (Bağımlı): Sindirim süresi. Her iki kapta aynı tutulanlar (Kontrol): 37 °C sıcaklık, 20 g kütle ve mide öz suyu miktarı.',
        },
        {
          q: 'Bir modelde karaciğer ve safra kanalı gösteriliyor, safra kesesi çıkarılıyor. Bu durumda safra üretimi ve depolanması hakkında hangisi söylenebilir?',
          options: [
            'Safra kesesi alındığında pankreas artık hiç enzim üretemez.',
            'Karaciğer safra üretmeye devam eder. Safra, kesede birikmeden kanallar yoluyla ince bağırsağa geçebilir.',
            'Safra kesesi proteinleri sindiren mide öz suyunu üretir.',
            'Safra kesesi alındığında kalın bağırsak su ememez.',
          ],
          answer: 1,
          explanation: 'Safrayı karaciğer üretir. Safra kesesinin görevi öğünler arasında safrayı depolamaktır.',
        },
        {
          q: 'Bir öğrenci eşit miktarda haşlanmış makarna, tereyağı, haşlanmış tavuk göğsü ve maden suyundan oluşan bir öğün yiyor. Bu öğündeki maddelerle ilgili aşağıdaki ifadelerden hangileri DOĞRUDUR?\nI. Tükürük amilazı makarnadaki nişastaya etki etmeye başlar.\nII. Pepsin midede tavuk göğsündeki proteinlere etki etmeye başlar.\nIII. Maden suyundaki su ve mineraller hiçbir organda kimyasal sindirime uğramaz.\nIV. İnce bağırsakta makarna, tereyağı ve tavuk göğsünün kimyasal sindirimi tamamlanır.',
          options: ['I ve II', 'I, II ve IV', 'II, III ve IV', 'I, II, III ve IV'],
          answer: 3,
          explanation: 'Dört ifade de doğrudur. Amilaz nişastaya, pepsin proteine etki eder. Yağların kimyasal sindiriminin büyük bölümü ince bağırsakta gerçekleşir. Su ve mineraller sindirilmeden emilir.',
        },
        {
          q: 'Özdeş iki deney tüpünden X tüpüne "Nişasta (karbonhidrat) + Tükürük sıvısı", Y tüpüne "Yağ + Safra sıvısı" konularak 37 °C ortamda yeterli süre bekletiliyor. Süre sonunda her iki tüp hakkında hangisi kesinlikle doğrudur?',
          options: [
            'Her iki tüpte de besinler kana geçebilecek yapı taşlarına ayrılmıştır.',
            'X tüpünde kimyasal sindirim gerçekleşirken, Y tüpünde yalnızca fiziksel sindirim gerçekleşmiştir.',
            'Y tüpünde kimyasal sindirim gerçekleşirken, X tüpünde yalnızca fiziksel sindirim gerçekleşmiştir.',
            'Her iki tüpte de hiçbir sindirim olayı gerçekleşmemiştir.',
          ],
          answer: 1,
          explanation: 'X tüpünde tükürük sıvısındaki enzimler karbonhidratı KİMYASAL sindirime uğratır. Y tüpünde ise safra sıvısı enzim içermediğinden yağ yalnızca küçük damlacıklara bölünür (FİZİKSEL sindirim).',
        },
        {
          q: 'Sindirim kanalındaki bir besin molekülü yolculuğu boyunca sırasıyla şu olaylara maruz kalıyor:\n1. Lokmayla birlikte ince bağırsağa ulaşıyor.\n2. İnce bağırsağa ulaştığında önce yeşil renkli bir salgı ile küçük damlacıklara bölünüyor.\n3. Pankreas lipazı bu besini parçalıyor. Emilimden sonra ürünlerin büyük bölümü önce lenfe taşınıyor.\nBu besin molekülü ve 2. basamakta etki eden salgı hangisinde doğru eşleştirilmiştir?',
          options: [
            'Protein – Mide öz suyu',
            'Karbonhidrat – Tükürük sıvısı',
            'Yağ – Safra sıvısı',
            'Vitamin – Pankreas öz suyu',
          ],
          answer: 2,
          explanation: 'Yağları safra küçük damlacıklara dağıtır. Pankreas lipazı bu damlacıklardaki yağ moleküllerini parçalar.',
        },
      ],
    },
  ];

  return { TESTS };
})();
