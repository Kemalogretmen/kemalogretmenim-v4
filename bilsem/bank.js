(function (root) {
  'use strict';

  const PILLARS = {
    visual: {
      id: 'visual',
      label: 'Görsel ve Uzamsal Algı',
      short: 'Görsel & Uzamsal',
      color: '#2563eb',
      description: 'Desen tamamlama, parça-bütün, gölge ayırt etme ve 3 boyutlu küp-perspektif becerileri.'
    },
    logic: {
      id: 'logic',
      label: 'Mantıksal Akıl Yürütme',
      short: 'Mantık & Akıl',
      color: '#7c3aed',
      description: 'Matris kurallarını çözme, örüntü keşfetme, gizli şifre bulma ve ilişkilendirme-benzeşim.'
    },
    transform: {
      id: 'transform',
      label: 'Simetri ve Dönüşüm',
      short: 'Simetri & Katlama',
      color: '#0d9488',
      description: 'Ayna yansıması, eksen simetrisi ve katlanmış kâğıtların zihinde açılması.'
    },
    memory: {
      id: 'memory',
      label: 'Bellek ve Görsel Dikkat',
      short: 'Bellek & Dikkat',
      color: '#d97706',
      description: 'Kısa süreli görsel hafıza, sıra ve konum hatırlama, ince farkları yakalama ve döndürme.'
    }
  };

  const TYPE_META = {
    pattern: {
      label: 'Desen Tamamlama',
      pillar: 'visual',
      icon: '🧩',
      tip: 'Eksik parçanın komşu kenarlarındaki renk, çizgi ve açıların kesintisiz devam ettiğini kontrol et.'
    },
    pieces: {
      label: 'Parça – Bütün',
      pillar: 'visual',
      icon: '🧱',
      tip: 'Parçaların kenar renklerini ve şekil oranlarını bütünle tek tek eşleştir.'
    },
    shadow: {
      label: 'Gölge Bulma',
      pillar: 'visual',
      icon: '👤',
      tip: 'Renkleri değil yalnızca dış hatları, çıkıntıları ve yönü (sağ-sol) incele.'
    },
    spatial: {
      label: '3B Küpler ve Perspektif',
      pillar: 'visual',
      icon: '🧊',
      tip: 'Her kuleyi tek tek say; önden veya sağdan bakışta o sütundaki en yüksek kuleyi dikkate al.'
    },
    matrix: {
      label: 'Matris',
      pillar: 'logic',
      icon: '⊞',
      tip: 'Önce satırlardaki kuralı, sonra sütunlardaki şekil, renk, yön veya ekleme kuralını ayrı ayrı incele.'
    },
    sequence: {
      label: 'Örüntü Tamamlama',
      pillar: 'logic',
      icon: '🔁',
      tip: 'Şekillerin, renklerin ve yönlerin kaç adımda bir tekrar ettiğini veya nasıl değiştiğini takip et.'
    },
    code: {
      label: 'Şifre Bulma',
      pillar: 'logic',
      icon: '🔐',
      tip: 'Örneklerde aynı yerde bulunan şekil ve rakamları eşleştirerek gizli anahtarı adım adım çıkar.'
    },
    analogy: {
      label: 'İlişkilendirme ve Benzeşim',
      pillar: 'logic',
      icon: '🔗',
      tip: 'İlk iki görsel arasındaki ilişkiyi veya dönüşümü bulup aynı kuralı üçüncü görsele uygula.'
    },
    symmetry: {
      label: 'Simetri ve Yansıma',
      pillar: 'transform',
      icon: '🪞',
      tip: 'Ayna çizgisine en yakın şekil, yansımada da çizgiye en yakın olur; okların yönü tersine döner.'
    },
    fold: {
      label: 'Kâğıt Katlama',
      pillar: 'transform',
      icon: '📄',
      tip: 'Kâğıdı son katlamadan başlayarak geriye doğru aç ve her deliği kat çizgisinin diğer yanına yansıt.'
    },
    memory: {
      label: 'Hafızada Tutma',
      pillar: 'memory',
      icon: '🧠',
      tip: 'Görsele bakarken renkleri ve soldan sağa sırayı içinden kısaca sayarak kodla.'
    },
    attention: {
      label: 'Dikkat ve Eşleştirme',
      pillar: 'memory',
      icon: '🎯',
      tip: 'İlk bakışta benzeyen şıklarda cep, yön, renk veya küçük ayrıntıları tek tek karşılaştır.'
    }
  };

  const TYPES = Object.fromEntries(Object.entries(TYPE_META).map(([k, v]) => [k, v.label]));
  const TYPES_LIST = Object.keys(TYPES);
  const SHAPES = [
    'daire', 'kare', 'üçgen', 'eşkenar dörtgen', 'yıldız', 'ok',
    'L şekli', 'çapraz', 'yarım daire', 'altıgen', 'hilal', 'bayrak'
  ];
  const COLORS = ['kırmızı', 'sarı', 'mavi', 'yeşil', 'turuncu', 'mor', 'pembe', 'lacivert'];
  const LETTERS_POOL = ['A', 'B', 'C', 'D', 'E', 'K', 'L', 'M', 'N', 'R', 'S', 'T', 'Y', 'Z'];

  // Everyday objects used in association questions.
  const OBJECT_PAIRS = [
    ['hammer', 'nails', 'Çekiç ile çivi çakılır.'],
    ['paintbrush', 'paintbucket', 'Boya fırçası boya kovasıyla birlikte kullanılır.'],
    ['key', 'padlock', 'Anahtar asma kilidi açar.'],
    ['umbrella', 'raincloud', 'Yağmur yağarken şemsiye kullanılır.'],
    ['pencil', 'notebook', 'Kalem ile deftere yazı yazılır.'],
    ['scissors', 'paper', 'Makas ile kâğıt kesilir.'],
    ['rocket', 'planet', 'Roket uzaydaki gezegenlere yolculuk eder.'],
    ['sailboat', 'anchor', 'Yelkenli gemiyi durdurmak için çapa atılır.'],
    ['butterfly', 'flower', 'Kelebekler çiçeklere konar.'],
    ['bird', 'nest', 'Kuşlar yuvada yaşar ve yumurtlar.'],
    ['crown', 'castle', 'Taç ve kale masallarda birbiriyle ilişkilidir.'],
    ['lamp', 'lightbulb', 'Masa lambası ampul sayesinde ışık verir.'],
    ['backpack', 'book', 'Kitaplar okul çantasında taşınır.'],
    ['apple', 'tree', 'Elma ağaçta yetişir.'],
    ['sun', 'sunglasses', 'Güneşli havalarda güneş gözlüğü takılır.'],
    ['bee', 'honeycomb', 'Arılar bal peteğinde bal yapar.'],
    ['dog', 'bone', 'Köpekler kemiği çok sever.'],
    ['drum', 'musicnote', 'Davul ritim çalmak için kullanılır. Nota işareti müziği temsil eder.'],
    ['cat', 'fish', 'Kediler balık yemeyi sever.']
  ];

  const OBJECT_ANALOGIES = [
    {
      pairs: [['hammer', 'nails'], ['pencil', 'notebook'], ['scissors', 'paper']],
      rule: 'Araç kullanıldığında ikinci görseldeki nesneye dokunur.'
    },
    {
      pairs: [['bird', 'nest'], ['bee', 'honeycomb']],
      rule: 'Birinci görseldeki canlı, ikinci görseldeki yapıyı yapar.'
    },
    {
      pairs: [['raincloud', 'umbrella'], ['sun', 'sunglasses']],
      rule: 'İkinci görseldeki eşya, ilk görseldeki hava koşulundan korunmaya yardımcı olur.'
    },
    {
      pairs: [['dog', 'bone'], ['cat', 'fish']],
      rule: 'İkinci görseldeki nesne, ilk görseldeki hayvanın kemirebildiği veya yiyebildiği bir şeydir.'
    }
  ];

  const OBJECT_QUESTIONS = {
    hammer: ['Bu aletle hangisini tahtaya çakabiliriz?'],
    paintbrush: ['Bu fırçayla boyamak için gereken boyayı hangi kaptan alırız?'],
    key: ['Bu eşya hangisini açmak için kullanılır?'],
    umbrella: ['Bu eşya hangi hava olayında ıslanmamızı önler?'],
    pencil: ['Bu kalemle aşağıdakilerden hangisine yazı yazabiliriz?'],
    scissors: ['Bu makasla aşağıdakilerden hangisini kesebiliriz?'],
    rocket: ['Bu araç uzayda nereye yolculuk edebilir?'],
    sailboat: [
      'Bu yelkenliyi açık suda bir yerde tutmak için hangisini suya indiririz?',
      'Bu yelkenlinin durduktan sonra sürüklenmesini önleyen parça hangisidir?',
      'Bu araç suyun üstünde beklerken hangisi suyun dibine tutunur?'
    ],
    butterfly: ['Bu canlı, beslenirken aşağıdakilerden hangisine konar?'],
    bird: [
      'Bu kuşun yumurtalarını bırakmak için hazırladığı yer hangisidir?',
      'Bu kuşun yavrularını büyütmek için dallarla yaptığı yapı hangisidir?',
      'Bu kuş yavrularına yiyecek bulduğunda onu nereye götürür?'
    ],
    crown: ['Masaldaki kral bu tacı takıp hangi yapıda yaşayabilir?'],
    lamp: [
      'Bu lambanın ışık vermesini sağlayan parça hangisidir?',
      'Bu lambanın yanan parçası bozulursa hangisini takarız?',
      'Bu lambanın içinde bulunan ve ışık saçan parça hangisidir?'
    ],
    backpack: ['Bu çantaya hangisini koyup okumak için okula götürebiliriz?'],
    apple: ['Bu meyve, toplanmadan önce hangisinin dalında büyür?'],
    sun: ['Bu ışık gözümüzü kamaştırdığında hangi eşyayı takabiliriz?'],
    bee: ['Bu canlının bal koymak için yaptığı yapı hangisidir?'],
    dog: ['Bu canlı aşağıdakilerden hangisini kemirebilir?'],
    drum: ['Bu çalgıyla yapılan müziği temsil eden işaret hangisidir?'],
    cat: ['Aşağıdakilerden hangisi bu hayvan için bir yiyecek olabilir?']
  };

  // Objects with strong distinct silhouette + parametric variant support
  const SHADOW_OBJECTS_ASYM = [
    'hammer', 'paintbrush', 'key', 'umbrella', 'sailboat', 'bird',
    'fish', 'cat', 'teapot', 'car', 'house', 'bicycle', 'apple', 'flower', 'tree', 'backpack'
  ];
  const SHADOW_OBJECTS_ALL = [
    ...SHADOW_OBJECTS_ASYM, 'rocket', 'butterfly', 'crown', 'robot', 'lamp', 'clock', 'drum', 'scissors', 'castle', 'sun', 'bee'
  ];
  const MATCH_OBJECTS = [
    'backpack', 'soccerball', 'skateboard', 'bicycle', 'hammer', 'paintbucket', 'paintbrush', 'lamp',
    'umbrella', 'rocket', 'sailboat', 'butterfly', 'flower', 'bird', 'fish', 'crown', 'castle',
    'book', 'apple', 'tree', 'house', 'robot', 'cat', 'teapot', 'car', 'clock', 'bee', 'dog', 'drum', 'key', 'padlock'
  ];
  const PHOTO_NAMES = [
    'elma', 'portakal', 'muz', 'üzüm',
    'okul çantası', 'kalem', 'defter', 'makas',
    'oyuncak araba', 'futbol topu', 'sulama kabı', 'bisiklet',
    'yağmur çizmesi', 'şemsiye', 'kupa', 'masa lambası'
  ];

  // 8 progressive exam blueprints per grade (24 full exams total, 1,068 unique questions!)
  const EXAM_BLUEPRINTS = [
    {
      number: 1,
      title: 'Başlangıç Keşfi',
      tier: 'Temel',
      level: 1,
      minutes: 35,
      focus: 'Görsel eşleştirme, ilişkilendirme, gölge ve temel hafıza ile BİLSEM sınavına ısınma.',
      dist: { attention: 4, analogy: 4, shadow: 3, sequence: 3, memory: 3, pattern: 3, symmetry: 2, fold: 2, matrix: 2, code: 2, pieces: 1, spatial: 1 }
    },
    {
      number: 2,
      title: 'Görsel Dikkat ve İlişki',
      tier: 'Temel+',
      level: 2,
      minutes: 40,
      focus: 'İnce görsel dikkat, günlük nesne ilişkileri, gölge ayırt etme ve desen tamamlama.',
      dist: { analogy: 4, attention: 4, shadow: 4, pattern: 4, memory: 4, sequence: 3, symmetry: 3, pieces: 3, code: 2, matrix: 2, fold: 2, spatial: 1 }
    },
    {
      number: 3,
      title: 'Örüntü ve Şifre Avı',
      tier: 'Orta',
      level: 3,
      minutes: 45,
      focus: 'Örüntü kuralları, şifre çözme, temel matrisler ve desen tamamlama becerileri.',
      dist: { sequence: 5, code: 5, matrix: 5, pattern: 4, analogy: 4, memory: 3, attention: 3, symmetry: 3, fold: 2, shadow: 2, pieces: 2, spatial: 2 }
    },
    {
      number: 4,
      title: 'Uzamsal Zekâ Atölyesi',
      tier: 'Orta',
      level: 4,
      minutes: 45,
      focus: 'Kâğıt katlama, ayna simetrisi, 3B küpler, perspektif ve parça-bütün yoğun sınav.',
      dist: { fold: 5, symmetry: 5, spatial: 5, pieces: 5, pattern: 4, shadow: 4, matrix: 3, memory: 3, attention: 2, sequence: 2, code: 1, analogy: 1 }
    },
    {
      number: 5,
      title: 'Karma BİLSEM Provası I',
      tier: 'Orta-İleri',
      level: 5,
      minutes: 50,
      focus: '12 soru alanından eşit dağılımlı karma hazırlık denemesi.',
      dist: { pattern: 4, pieces: 4, shadow: 4, spatial: 4, matrix: 4, sequence: 4, code: 4, analogy: 4, symmetry: 4, fold: 4, memory: 4, attention: 4 }
    },
    {
      number: 6,
      title: 'Mantık ve Matris Meydan Okuması',
      tier: 'İleri',
      level: 6,
      minutes: 50,
      focus: 'Çok kurallı matrisler, gizli şifre çıkarma, ileri örüntüler ve görsel bellek.',
      dist: { matrix: 7, code: 6, sequence: 6, analogy: 5, memory: 5, pattern: 4, symmetry: 4, fold: 3, spatial: 3, pieces: 2, attention: 2, shadow: 1 }
    },
    {
      number: 7,
      title: 'Karma BİLSEM Provası II',
      tier: 'İleri+',
      level: 7,
      minutes: 55,
      focus: 'Yüksek ayırt edicilikte 54 soruluk kapsamlı BİLSEM ön değerlendirme simülasyonu.',
      dist: { matrix: 5, pattern: 5, memory: 5, code: 5, sequence: 5, symmetry: 5, fold: 4, spatial: 4, analogy: 4, shadow: 4, pieces: 4, attention: 4 }
    },
    {
      number: 8,
      title: 'Büyük BİLSEM Finali',
      tier: 'Uzman',
      level: 8,
      minutes: 60,
      focus: '60 soruluk, giderek zorlaşan kapsamlı hazırlık denemesi.',
      dist: { pattern: 5, pieces: 5, shadow: 5, spatial: 5, matrix: 5, sequence: 5, code: 5, analogy: 5, symmetry: 5, fold: 5, memory: 5, attention: 5 }
    }
  ];

  const PRACTICE_BLUEPRINTS = [
    {
      number: 9, title: 'Görsel Ayrıntılar', tier: 'Orta', level: 3, minutes: 42,
      focus: 'Nesne fotoğrafları, ayrıntı eşleştirme ve yer değiştiren görseller.',
      dist: { attention: 5, pieces: 5, analogy: 4, memory: 4, code: 4, matrix: 3, sequence: 3, shadow: 3, spatial: 3 }
    },
    {
      number: 10, title: 'Kuş Bakışı ve Küp Açınımları', tier: 'Orta-İleri', level: 5, minutes: 45,
      focus: 'Bir düzene tepeden bak, küpün yüzlerini bul ve katlanan şekilleri zihninde aç.',
      dist: { spatial: 6, fold: 5, symmetry: 5, pattern: 4, pieces: 4, shadow: 4, attention: 3, memory: 3 }
    },
    {
      number: 11, title: 'Fotoğraf Şifreleri ve Bellek', tier: 'İleri', level: 6, minutes: 45,
      focus: 'Fotoğrafların şifresini çöz, sayı ve harf dizilerini hatırla, tablodaki sayı kuralını bul.',
      dist: { code: 6, matrix: 6, sequence: 5, analogy: 4, memory: 5, attention: 4, spatial: 3, pieces: 3, pattern: 3 }
    },
    {
      number: 12, title: 'Karma Hazırlık Provası', tier: 'Uzman', level: 8, minutes: 48,
      focus: 'Yeni görsel soru biçimleriyle birlikte 12 alandan karma sorular.',
      dist: Object.fromEntries(TYPES_LIST.map(type => [type, 4]))
    }
  ];

  // Deterministic PRNG
  function seeded(seed) {
    return function (limit) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor((seed / 4294967296) * limit);
    };
  }

  function shuffle(items, pick) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const range = n => Array.from({ length: n }, (_, i) => i);
  const sample = (items, n, pick) => shuffle(items, pick).slice(0, n);
  const pickOne = (items, pick) => items[pick(items.length)];
  const key = v => JSON.stringify(v);
  const unique = values => [...new Map(values.map(v => [key(v), v])).values()];
  const replace = (arr, idx, val) => arr.map((item, i) => (i === idx ? val : item));

  const sym = (shape, color, turn = 0, dots = 0, extra = {}) => ({ shape, color, turn, dots, ...extra });
  const symbolsVis = (cells, cols, extra = {}) => ({ kind: 'symbols', cells, cols, ...extra });
  const pixelsVis = (cells, cols, extra = {}) => ({ kind: 'pixels', cells, cols, ...extra });
  const objVis = (objectId, opts = {}) => ({ kind: 'object', objectId, ...opts });
  const asText = text => ({ kind: 'text', text: String(text) });

  function makeQuestion(prompt, visual, correct, distractors, explanation, extra = {}) {
    const wrong = unique(distractors).filter(opt => opt && key(opt) !== key(correct));
    if (wrong.length < 3) return null;
    return { prompt, visual, correct, wrong: wrong.slice(0, 3), explanation, ...extra };
  }

  function symbolSignature(picture) {
    return key(picture.cells.map(cell => {
      if (!cell || typeof cell !== 'object') return cell;
      const { shape, color, turn, dots, fill = 'solid', inner, scale = 1, flipX = false, flipY = false } = cell;
      const rotationPeriods = [1, 1, 4, 2, 4, 4, 4, 1, 4, 2, 4, 4];
      const period = Math.max(rotationPeriods[shape], inner ? rotationPeriods[inner.shape] : 1,
        fill === 'half' ? 4 : fill === 'striped' ? 2 : 1);
      return [shape, picture.solid ? 0 : color, (turn || 0) % period, picture.solid ? 0 : dots, fill, inner, scale, flipX, flipY];
    }));
  }

  // Keep published question order and answer letters when a symmetric shape hides a distractor's rotation.
  function separateSymbolOptions(options, answer) {
    if (!options.every(option => option.kind === 'symbols' && !option.solid &&
      option.cells.length === 1 && typeof option.cells[0] === 'object')) return options;
    const signatures = options.map(symbolSignature);
    const kept = new Set([signatures[answer]]);
    const reserved = new Set(signatures);
    return options.map((option, index) => {
      if (index === answer) return option;
      if (!kept.has(signatures[index])) {
        kept.add(signatures[index]);
        return option;
      }
      const cell = option.cells[0];
      for (let shift = 1; shift < COLORS.length; shift++) {
        const candidate = { ...option, cells: [{ ...cell, color: (cell.color + shift) % COLORS.length }] };
        const signature = symbolSignature(candidate);
        if (kept.has(signature) || reserved.has(signature)) continue;
        kept.add(signature);
        return candidate;
      }
      return option;
    });
  }

  // Compute effective cognitive difficulty 1..10 from grade (1..3), examLevel (1..8), wave (0..2)
  // Smoothly escalates across grades, across Deneme 1..8, AND across Wave 0..2 inside every single exam!
  function effectiveDiff(grade, examLevel, wave) {
    const starts = { 1: 1, 2: 2, 3: 4 };
    const spans = { 1: 3, 2: 4, 3: 4 };
    const start = starts[grade] + Math.round(((examLevel - 1) / 7) * spans[grade]);
    return Math.max(1, Math.min(10, start + wave));
  }

  // =========================================================================
  // 1. DESEN TAMAMLAMA (pattern)
  // =========================================================================
  function genPattern(grade, diff, wave, pick) {
    const motifs = ['quarterArc', 'cornerFrame', 'petal', 'diagSplit', 'chevron', 'kilim', 'crossBand'];
    const colsPool = sample(range(COLORS.length), 4, pick);
    const [c1, c2, c3, bgCol] = colsPool;
    const bg = diff <= 3 ? -1 : (pick(2) ? -1 : bgCol);

    if (diff <= 6) {
      // 2x2 radial/symmetric geometric quilt where all 4 quadrants meet seamlessly at center!
      const motifPool = diff <= 3 ? ['quarterArc', 'cornerFrame', 'petal'] : ['quarterArc', 'cornerFrame', 'petal', 'diagSplit', 'kilim', 'crossBand'];
      const motif = pickOne(motifPool, pick);
      // Quadrant rotations matching center: TL=0, TR=1, BL=3, BR=2
      const rots = [0, 1, 3, 2];
      const baseTile = rot => ({ motif, bg, c1, c2, c3, rot, flipX: false, dot: diff >= 5 && pick(2) === 1 });
      const tiles = rots.map(r => baseTile(r));
      const missIdx = pick(4);
      const correctTile = tiles[missIdx];
      const boardTiles = tiles.map((t, i) => (i === missIdx ? null : t));

      const distractors = [
        { ...correctTile, rot: (correctTile.rot + 1) % 4 },
        { ...correctTile, rot: (correctTile.rot + 2) % 4 },
        { ...correctTile, rot: (correctTile.rot + 3) % 4 },
        { ...correctTile, c1: c2, c2: c1 },
        { ...correctTile, c2: c3, c3: c2 }
      ];

      return makeQuestion(
        'Desendeki eksik parçayı tamamlayan kutu hangisidir?',
        { kind: 'patternBoard', size: 2, tiles: boardTiles },
        { kind: 'patternTile', tile: correctTile },
        shuffle(distractors, pick).map(tile => ({ kind: 'patternTile', tile })),
        'Desen merkeze göre simetrik döner. Eksik köşedeki renk ve çizgiler komşu parçalarla kesintisiz birleşmelidir.'
      );
    }

    // 3x3 rich symmetric mosaic (diff 7..10)
    const cornerMotif = pickOne(['quarterArc', 'cornerFrame', 'petal', 'diagSplit'], pick);
    const edgeMotif = pickOne(['kilim', 'crossBand', 'chevron'], pick);
    const centerMotif = pickOne(['kilim', 'crossBand'], pick);
    const makeT = (motif, rot, swap = false) => ({
      motif, bg, c1: swap ? c2 : c1, c2: swap ? c1 : c2, c3, rot, flipX: false, dot: false
    });
    const tiles = [
      makeT(cornerMotif, 0), makeT(edgeMotif, 0), makeT(cornerMotif, 1),
      makeT(edgeMotif, 3), makeT(centerMotif, 0, true), makeT(edgeMotif, 1),
      makeT(cornerMotif, 3), makeT(edgeMotif, 2), makeT(cornerMotif, 2)
    ];
    const missChoices = [0, 2, 6, 8, 1, 3, 5, 7];
    const missIdx = pickOne(missChoices, pick);
    const correctTile = tiles[missIdx];
    const boardTiles = tiles.map((t, i) => (i === missIdx ? null : t));
    const distractors = [
      { ...correctTile, rot: (correctTile.rot + 1) % 4 },
      { ...correctTile, rot: (correctTile.rot + 2) % 4 },
      { ...correctTile, rot: (correctTile.rot + 3) % 4 },
      { ...correctTile, c1: correctTile.c2, c2: correctTile.c1 },
      { ...correctTile, c1: correctTile.c3, c3: correctTile.c1 }
    ];

    return makeQuestion(
      'Büyük desendeki boş kutuya hangi parça gelmelidir?',
      { kind: 'patternBoard', size: 3, tiles: boardTiles },
      { kind: 'patternTile', tile: correctTile },
      shuffle(distractors, pick).map(tile => ({ kind: 'patternTile', tile })),
      '3×3 desende köşeler ve kenarlar merkeze göre simetrik döner. Yönü ve renk sırasını komşu kutularla karşılaştır.'
    );
  }

  // =========================================================================
  // 2. HAFIZADA TUTMA / GÖRSEL BELLEK (memory) — Inspired by Image 1!
  // =========================================================================
  function genMemory(grade, diff, wave, pick) {
    const exposure = diff <= 2 ? 8 : diff <= 6 ? 7 : 6;
    const mode = diff <= 2 ? (pick(2) === 0 ? 'strip' : 'objects')
      : diff <= 5 ? pickOne(['strip', 'objects', 'gridFind'], pick)
        : pickOne(['strip', 'gridLayout', 'gridSlot', 'objectMissing'], pick);

    if (mode === 'strip') {
      // Exact Image 1 feel: crisp outlined colorful shapes lined up horizontally!
      const len = diff <= 3 ? 3 : diff <= 7 ? 4 : 5;
      const directionalPool = [2, 5, 6, 8, 10, 11];
      const basePool = [0, 1, 2, 3, 4, 7, 9];
      const shapes = sample(diff <= 3 ? [0, 1, 2, 3, 4, 5] : [...basePool, ...directionalPool], len, pick);
      const cols = sample(range(COLORS.length), len, pick);
      const items = shapes.map((sh, i) => {
        const isDir = directionalPool.includes(sh);
        const turn = isDir ? (sh === 2 ? pickOne([0, 1, 3], pick) : pick(4)) : 0;
        return sym(sh, cols[i], turn);
      });
      const correct = symbolsVis(items, len, { strip: true });
      const distractors = [];
      // Reversed strip
      distractors.push(symbolsVis(items.slice().reverse(), len, { strip: true }));
      // Adjacent swaps
      for (let i = 0; i < len - 1; i++) {
        const sw = items.slice();
        [sw[i], sw[i + 1]] = [sw[i + 1], sw[i]];
        distractors.push(symbolsVis(sw, len, { strip: true }));
      }
      // Rotate a directional shape in place (exact Image 1 distractor style!)
      const dirIdx = items.findIndex(it => directionalPool.includes(it.shape));
      if (dirIdx >= 0) {
        const flipped = items.map((it, idx) => idx === dirIdx ? { ...it, turn: (it.turn + 2) % 4 } : it);
        distractors.push(symbolsVis(flipped, len, { strip: true }));
      }
      // Color swap between first two
      const colSwap = items.map((it, idx) => idx === 0 ? { ...it, color: items[1].color } : idx === 1 ? { ...it, color: items[0].color } : it);
      distractors.push(symbolsVis(colSwap, len, { strip: true }));

      return makeQuestion(
        'Az önce gördüğün şekil dizisi hangisiydi?',
        null,
        correct,
        shuffle(distractors, pick),
        'Şekillerin soldan sağa sırasını, renklerini ve baktıkları yönü birlikte hatırlamalısın.',
        { cue: correct, exposure }
      );
    }

    if (mode === 'objects' || mode === 'objectMissing') {
      const count = diff <= 2 ? 3 : 4;
      const chosen = sample(MATCH_OBJECTS, count + 4, pick);
      const shown = chosen.slice(0, count);
      const unseen = chosen.slice(count);
      const cue = { kind: 'objectRow', objects: shown };
      if (mode === 'objectMissing') {
        const answerObj = unseen[0];
        const wrongObjs = sample(shown, 3, pick);
        return makeQuestion(
          'Az önce gördüğün kartta HANGİ NESNE YOKTU?',
          null,
          objVis(answerObj),
          wrongObjs.map(id => objVis(id)),
          'Diğer üç nesne gösterilen kartta vardı; doğru seçenekteki nesne kartta yoktu.',
          { cue, exposure }
        );
      }
      const target = pickOne(shown, pick);
      return makeQuestion(
        'Az önce gördüğün kartta hangi nesne vardı?',
        null,
        objVis(target),
        unseen.slice(0, 3).map(id => objVis(id)),
        'Bu nesne az önce gösterilen hafıza kartının içinde bulunuyordu.',
        { cue, exposure }
      );
    }

    // Spatial memory grid (2x2, 3x2, or 3x3)
    const cols = diff <= 4 ? 2 : 3;
    const rows = diff <= 6 ? 2 : 3;
    const total = cols * rows;
    const count = Math.min(total - 1, diff <= 4 ? 3 : diff <= 7 ? 4 : 5);
    const slots = sample(range(total), count, pick).sort((a, b) => a - b);
    const shapes = sample(range(10), count, pick);
    const colors = sample(range(COLORS.length), count, pick);
    const pieces = shapes.map((sh, i) => sym(sh, colors[i], sh >= 5 && sh !== 7 && sh !== 9 ? pick(4) : 0));
    const cells = range(total).map(i => (slots.includes(i) ? pieces[slots.indexOf(i)] : null));
    const cue = symbolsVis(cells, cols);

    if (mode === 'gridFind' || mode === 'gridSlot') {
      const targetSlot = pickOne(slots, pick);
      const targetSym = cells[targetSlot];
      const promptGrid = symbolsVis(cells.map((_, i) => (i === targetSlot ? '?' : null)), cols);
      const others = pieces.filter(p => key(p) !== key(targetSym));
      const extraSym = sym((targetSym.shape + 2) % 10, (targetSym.color + 1) % COLORS.length);
      return makeQuestion(
        'Soru işareti (?) olan kutuda az önce hangi şekil vardı?',
        promptGrid,
        symbolsVis([targetSym], 1),
        shuffle([...others, extraSym], pick).map(p => symbolsVis([p], 1)),
        'Soru işaretinin bulunduğu satır ve sütunda az önce bu şekil duruyordu.',
        { cue, exposure }
      );
    }

    // gridLayout: pick exact matching layout
    const distractors = [];
    for (let i = 1; i < slots.length; i++) {
      const swapped = cells.slice();
      swapped[slots[0]] = cells[slots[i]];
      swapped[slots[i]] = cells[slots[0]];
      distractors.push(symbolsVis(swapped, cols));
    }
    const emptySlots = range(total).filter(i => !cells[i]);
    emptySlots.slice(0, 2).forEach(es => {
      const moved = cells.slice();
      moved[es] = cells[slots[0]];
      moved[slots[0]] = null;
      distractors.push(symbolsVis(moved, cols));
    });
    distractors.push(symbolsVis(cells.slice().reverse(), cols));

    return makeQuestion(
      'Az önce gördüğün şekillerin doğru yerleşimi hangisidir?',
      null,
      cue,
      shuffle(distractors, pick),
      'Her şeklin satır ve sütun konumu gösterilen karttakiyle bire bir aynı olmalıdır.',
      { cue, exposure }
    );
  }

  // =========================================================================
  // 3. ŞİFRE BULMA (code) — Explicit Legend (easy) + True Deduction Cipher (mid/hard!)
  // =========================================================================
  function genCode(grade, diff, wave, pick) {
    const useLetters = diff >= 5 && pick(2) === 1;
    const pool = useLetters ? LETTERS_POOL : ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

    if (diff <= 3) {
      // Visual key legend -> decode 3-4 item sequence
      const keySize = diff === 1 ? 3 : 4;
      const shapes = sample(range(10), keySize, pick);
      const colors = sample(range(COLORS.length), keySize, pick);
      const tokens = sample(pool, keySize, pick);
      const entries = shapes.map((sh, i) => [sym(sh, colors[i]), tokens[i]]);
      const queryLen = diff === 1 ? 3 : (pick(2) ? 3 : 4);
      const idxs = sample(range(keySize), queryLen, pick);
      const ansArr = idxs.map(i => tokens[i]);
      const values = idxs.map(i => entries[i][0]);
      const distractors = [
        ansArr.slice().reverse(),
        ansArr.slice(1).concat(ansArr[0]),
        ...range(queryLen).map(pos => replace(ansArr, pos, tokens.find(t => t !== ansArr[pos])))
      ];
      return makeQuestion(
        'Yukarıdaki şifre anahtarına göre şekillerin şifresi nedir?',
        { kind: 'code', entries, values },
        asText(ansArr.join(' ')),
        shuffle(distractors, pick).map(a => asText(a.join(' '))),
        'Anahtarda her şeklin karşısındaki rakamı/harfi bulup soldan sağa sırayla yazmalısın.'
      );
    }

    // TRUE BİLSEM DEDUCTION CIPHER (Gizli Şifre Çözme!)
    // 2 or 3 visual equation rows -> deduce the code for a target row!
    const symCount = diff <= 6 ? 4 : 5;
    const rowLen = diff <= 6 ? 3 : 4;
    const shapes = sample(range(11), symCount, pick);
    const colors = sample(range(COLORS.length), symCount, pick);
    const tokens = sample(pool, symCount, pick);
    const vocab = shapes.map((sh, i) => ({ s: sym(sh, colors[i]), t: tokens[i] }));

    // Build 2 or 3 example rows guaranteed to cover all symbols used in query!
    const exampleCount = diff <= 6 ? 2 : 3;
    const rows = [];
    const covered = new Set();
    for (let r = 0; r < exampleCount; r++) {
      const idxs = sample(range(symCount), rowLen, pick);
      idxs.forEach(i => covered.add(i));
      rows.push({
        symbols: idxs.map(i => vocab[i].s),
        code: idxs.map(i => vocab[i].t).join(' ')
      });
    }
    const coveredArr = [...covered];
    if (coveredArr.length < rowLen) return null;

    // Build query from covered symbols (different from example rows, optionally with 1 repeat at diff >= 7!)
    let queryIdxs = sample(coveredArr, rowLen, pick);
    if (diff >= 7 && pick(2) === 1) {
      queryIdxs[rowLen - 1] = queryIdxs[0]; // repeated symbol test!
    }
    const queryCode = queryIdxs.map(i => vocab[i].t);
    if (rows.some(r => r.code === queryCode.join(' '))) return null;

    const distractors = [
      queryCode.slice().reverse(),
      queryCode.slice(1).concat(queryCode[0]),
      replace(queryCode, 0, tokens.find(t => t !== queryCode[0])),
      replace(queryCode, rowLen - 1, tokens.find(t => t !== queryCode[rowLen - 1])),
      replace(queryCode, 1, queryCode[0] !== queryCode[1] ? queryCode[0] : tokens.find(t => t !== queryCode[1]))
    ];

    return makeQuestion(
      'Verilen örneklere bakarak soru işaretli (?) sıranın şifresini bul.',
      { kind: 'deduceCode', rows, query: queryIdxs.map(i => vocab[i].s) },
      asText(queryCode.join(' ')),
      shuffle(distractors, pick).map(a => asText(a.join(' '))),
      'Örnek satırlarda her şeklin aynı sıradaki rakam veya harfle eşleştiğini bularak son satırın şifresini çıkarabilirsin.'
    );
  }

  // =========================================================================
  // 4. MATRİS (matrix) — True Raven Progressive Matrices (2x2 & 3x3)
  // =========================================================================
  function genMatrix(grade, diff, wave, pick) {
    if (diff <= 2) {
      // 2x2 crisp matrix
      const shapes = sample([0, 1, 2, 3, 4, 9], 2, pick);
      const colors = sample(range(COLORS.length), 2, pick);
      const mode = pick(3); // 0: row shape + col color, 1: row shape + hollow/solid, 2: row shape + dots 1->2
      const cells = range(4).map(i => {
        const r = Math.floor(i / 2), c = i % 2;
        if (mode === 0) return sym(shapes[r], colors[c]);
        if (mode === 1) return sym(shapes[r], colors[r], 0, 0, { fill: c === 0 ? 'solid' : 'hollow' });
        return sym(shapes[r], colors[r], 0, c + 1);
      });
      const ans = cells[3];
      const wrong = [
        cells[0], cells[1], cells[2],
        { ...ans, color: (ans.color + 1) % COLORS.length },
        { ...ans, shape: (ans.shape + 1) % 6 },
        { ...ans, fill: ans.fill === 'hollow' ? 'solid' : 'hollow' }
      ];
      const expl = [
        'Her satırda aynı şekil, her sütunda aynı renk kullanılır.',
        'Sol sütundaki şekiller dolu, sağ sütundaki şekiller içi boştur.',
        'Soldan sağa geçerken şekil aynı kalır ve nokta sayısı 1 artar.'
      ][mode];
      return makeQuestion(
        'Tablodaki soru işareti (?) yerine hangi şekil gelmelidir?',
        symbolsVis(replace(cells, 3, '?'), 2, { matrix: true }),
        symbolsVis([ans], 1),
        shuffle(wrong, pick).map(w => symbolsVis([w], 1)),
        expl
      );
    }

    // 3x3 Matrix Subtypes scaling with diff (3..10)
    const subtypePool = diff <= 4 ? ['latin', 'dots', 'rotate']
      : diff <= 7 ? ['latin', 'rotate', 'innerOuter', 'fillCycle']
        : ['rotateDual', 'innerOuter', 'fillCycle', 'superpose', 'xor'];
    const sub = pickOne(subtypePool, pick);

    if (sub === 'superpose' || sub === 'xor') {
      // Raven 3x3 mini-grid addition (Col1 U Col2 = Col3) or XOR!
      const color = pick(COLORS.length);
      const rows = [];
      for (let r = 0; r < 3; r++) {
        const idx = sample(range(9), 6, pick);
        let a, b, c;
        if (sub === 'superpose') {
          a = idx.slice(0, 2);
          b = idx.slice(2, 4);
          c = [...a, ...b].sort((x, y) => x - y);
        } else {
          const shared = idx[0];
          a = [shared, idx[1], idx[2]].sort((x, y) => x - y);
          b = [shared, idx[3], idx[4]].sort((x, y) => x - y);
          c = [idx[1], idx[2], idx[3], idx[4]].sort((x, y) => x - y);
        }
        rows.push([a, b, c]);
      }
      const toMini = dots => ({ kind: 'miniDots', dots, color });
      const cells = rows.flatMap(r => r.map(toMini));
      const ans = cells[8];
      const ansDots = rows[2][2];
      const otherDots = range(9).filter(i => !ansDots.includes(i));
      const wrong = [
        rows[2][0],
        rows[2][1],
        [...ansDots, otherDots[0]].sort((x, y) => x - y),
        ansDots.slice(1),
        replace(ansDots, 0, otherDots[0]).sort((x, y) => x - y),
        [...new Set([...rows[2][0], ...rows[2][1]])].sort((x, y) => x - y)
      ].map(toMini);

      return makeQuestion(
        'Tablodaki kuralı bularak soru işareti (?) yerine gelecek kutuyu seç.',
        { kind: 'miniMatrix', cells: replace(cells, 8, '?') },
        ans,
        shuffle(wrong, pick),
        sub === 'superpose'
          ? 'Her satırda 1. ve 2. kutudaki kareler üst üste birleştirilerek 3. kutuyu oluşturur.'
          : 'Her satırda 1. ve 2. kutu birleşirken aynı yere denk gelen ortak kare silinir, diğerleri kalır.'
      );
    }

    const shapes = sample([0, 1, 2, 3, 4, 7, 9], 3, pick);
    const dirShapes = sample([2, 5, 6, 8, 10, 11], 3, pick);
    const colors = sample(range(COLORS.length), 3, pick);
    const fills = ['solid', 'striped', 'hollow'];
    const startTurn = pick(4);

    let cells = [];
    let explanation = '';
    if (sub === 'latin') {
      const shift = pickOne([1, 2], pick);
      cells = range(9).map(i => {
        const r = Math.floor(i / 3), c = i % 3;
        return sym(shapes[(r + c) % 3], colors[(r + c * shift) % 3]);
      });
      explanation = 'Her satırda ve her sütunda 3 farklı şekil ile 3 farklı renk birer kez yer alır.';
    } else if (sub === 'dots') {
      cells = range(9).map(i => {
        const r = Math.floor(i / 3), c = i % 3;
        return sym(shapes[r], colors[c], 0, c + 1);
      });
      explanation = 'Her satırda şekil aynı kalır, sütuna göre renk değişir ve soldan sağa nokta sayısı 1 artar.';
    } else if (sub === 'rotate' || sub === 'rotateDual') {
      cells = range(9).map(i => {
        const r = Math.floor(i / 3), c = i % 3;
        const turn = (startTurn + r + c) % 4;
        const color = sub === 'rotateDual' ? colors[(r + c) % 3] : colors[r];
        const dots = sub === 'rotateDual' ? c + 1 : 0;
        return sym(dirShapes[r], color, turn, dots);
      });
      explanation = sub === 'rotateDual'
        ? 'Her adımda şekil bir çeyrek tur döner, renk sırayla değişir ve nokta sayısı 1 artar.'
        : 'Her satırda şekil soldan sağa doğru her kutuda bir çeyrek tur (90°) döner.';
    } else if (sub === 'innerOuter') {
      const innerShapes = sample([0, 1, 2, 3, 4], 3, pick);
      const innerColor = (colors[2] + 2) % COLORS.length;
      cells = range(9).map(i => {
        const r = Math.floor(i / 3), c = i % 3;
        return sym(shapes[r], colors[r], 0, 0, { fill: 'hollow', inner: { shape: innerShapes[c], color: colors[c] === colors[r] ? innerColor : colors[c] } });
      });
      explanation = 'Dış şekil her satırda aynıdır; içteki küçük şekil ise her sütunda aynıdır.';
    } else {
      // fillCycle
      cells = range(9).map(i => {
        const r = Math.floor(i / 3), c = i % 3;
        return sym(shapes[(r + c) % 3], colors[r], 0, 0, { fill: fills[(r + c) % 3] });
      });
      explanation = 'Her satırda şekiller ve dolgu desenleri (dolu, çizgili, boş) birer kez tekrar eder.';
    }

    const ans = cells[8];
    const wrong = [
      cells[5], cells[7], cells[6],
      { ...ans, color: colors[(colors.indexOf(ans.color) + 1) % 3] },
      { ...ans, turn: (ans.turn + 1) % 4 },
      { ...ans, turn: (ans.turn + 2) % 4 },
      { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 1 + 3) % 3] },
      { ...ans, fill: fills[(fills.indexOf(ans.fill || 'solid') + 1) % 3] }
    ];
    return makeQuestion(
      'Tablodaki eksik (?) kutuya hangi şekil gelmelidir?',
      symbolsVis(replace(cells, 8, '?'), 3, { matrix: true }),
      symbolsVis([ans], 1),
      shuffle(wrong, pick).map(w => symbolsVis([w], 1)),
      explanation
    );
  }

  // =========================================================================
  // 5. ÖRÜNTÜ TAMAMLAMA (sequence)
  // =========================================================================
  function genSequence(grade, diff, wave, pick) {
    if (diff >= 4 && pick(3) === 0) {
      // Growing / rhythmic dot-count visual pattern (domino cards!)
      const start = 1 + pick(3);
      const step = diff <= 6 ? pickOne([1, 2], pick) : pickOne([2, 3], pick);
      const alt = diff >= 7 && pick(2) === 1;
      const counts = alt
        ? [start, start + 2, start + 1, start + 3, start + 2, start + 4]
        : range(5).map(i => start + i * step);
      const blankIdx = diff >= 6 && pick(2) ? counts.length - 2 : counts.length - 1;
      const color = pick(COLORS.length);
      const ansCount = counts[blankIdx];
      const cells = counts.map((n, i) => (i === blankIdx ? '?' : { count: n, color }));
      const wrong = shuffle([-2, -1, 1, 2, 3], pick)
        .map(d => ansCount + d)
        .filter(n => n >= 1 && n <= 12)
        .map(n => ({ kind: 'dotCard', count: n, color }));
      return makeQuestion(
        'Nokta örüntüsünde soru işareti (?) yerine hangi kart gelmelidir?',
        { kind: 'dotSequence', cells },
        { kind: 'dotCard', count: ansCount, color },
        wrong,
        alt
          ? 'Nokta sayısı bir adımda 2 artıp bir sonraki adımda 1 azalarak ilerliyor.'
          : `Her adımda nokta sayısı ${step} artarak devam ediyor.`
      );
    }

    const dirShapes = [2, 5, 6, 8, 10, 11];
    if (diff >= 3 && pick(2) === 0) {
      // Rotational + color/fill sequence
      const sh = pickOne(dirShapes, pick);
      const colPair = sample(range(COLORS.length), diff >= 7 ? 3 : 2, pick);
      const startTurn = pick(4);
      const dir = pick(2) ? 1 : 3; // CW or CCW
      const len = diff <= 5 ? 5 : 6;
      const cells = range(len).map(i => sym(sh, colPair[i % colPair.length], (startTurn + i * dir) % 4, diff >= 8 ? (i % 3) + 1 : 0));
      const blankIdx = diff >= 6 && pick(2) ? len - 2 : len - 1;
      const ans = cells[blankIdx];
      const wrong = [
        { ...ans, turn: (ans.turn + 1) % 4 },
        { ...ans, turn: (ans.turn + 2) % 4 },
        { ...ans, turn: (ans.turn + 3) % 4 },
        { ...ans, color: colPair[(colPair.indexOf(ans.color) + 1) % colPair.length] },
        { ...ans, dots: ans.dots ? (ans.dots % 3) + 1 : 0 }
      ];
      return makeQuestion(
        'Örüntüdeki boş (?) kutuya hangi şekil gelmelidir?',
        symbolsVis(replace(cells, blankIdx, '?'), len, { sequence: true }),
        symbolsVis([ans], 1),
        shuffle(wrong, pick).map(w => symbolsVis([w], 1)),
        'Şekil her adımda çeyrek tur dönüyor ve renkler belirli bir sırayla tekrar ediyor.'
      );
    }

    // Periodic or Dual-Track shape/color sequence
    const dual = diff >= 6;
    const period = diff <= 2 ? (pick(2) ? 2 : 3) : diff <= 5 ? 3 : 4;
    const shapes = sample(range(10), dual ? 2 : period, pick);
    const colors = sample(range(COLORS.length), dual ? 3 : period, pick);
    const len = dual ? 7 : Math.min(7, period * 2 + 1);
    const cells = range(len).map(i => sym(shapes[i % shapes.length], colors[i % colors.length]));
    const blankIdx = diff >= 4 && pick(2) ? len - 2 : len - 1;
    const ans = cells[blankIdx];
    const wrong = [
      ...unique(cells),
      { ...ans, color: (ans.color + 1) % COLORS.length },
      { ...ans, shape: (ans.shape + 1) % 10 }
    ];

    return makeQuestion(
      'Örüntüdeki soru işareti (?) yerine hangi şekil gelmelidir?',
      symbolsVis(replace(cells, blankIdx, '?'), len, { sequence: true }),
      symbolsVis([ans], 1),
      shuffle(wrong, pick).map(w => symbolsVis([w], 1)),
      dual
        ? 'Şekiller 2 adımda bir, renkler ise 3 adımda bir tekrar ediyor. İki kuralı ayrı ayrı takip et.'
        : `Şekiller ve renkler her ${period} kutuda bir aynı sırayla tekrar ediyor.`
    );
  }

  // =========================================================================
  // 6. GÖLGE BULMA (shadow) — Rich Vector Object, Directional Shapes & Composite Silhouettes!
  // =========================================================================
  function genShadow(grade, diff, wave, pick) {
    // 3x3 crisp multi-shape silhouette puzzle helper (unlimited unique combinations!)
    function makeShapeShadow(count, withRotate) {
      const slots = sample(range(9), count, pick).sort((a, b) => a - b);
      const shapes = sample(range(SHAPES.length), count, pick);
      const cols = sample(range(COLORS.length), count, pick);
      const pieces = slots.map((_, i) => sym(shapes[i], cols[i], withRotate && shapes[i] >= 2 ? pick(4) : 0));
      const buildGrid = (parts, solid) => ({
        kind: 'symbols',
        cols: 3,
        solid,
        cells: range(9).map(i => (slots.includes(i) ? parts[slots.indexOf(i)] : null))
      });
      const wrong = range(4).map(k => {
        const idx = k % count;
        const altShape = (shapes[idx] + k + 1) % SHAPES.length;
        const altered = replace(pieces, idx, sym(altShape, cols[idx], withRotate ? pick(4) : 0));
        return buildGrid(altered, true);
      });
      return makeQuestion(
        'Yukarıdaki şekillerin gölgesi hangisidir?',
        buildGrid(pieces, false),
        buildGrid(pieces, true),
        wrong,
        'Gölgede renkler siyah görünür ancak her şeklin dış biçimi, konumu ve yönü aynen korunur.'
      );
    }

    if (diff <= 2) {
      if (pick(3) !== 0) {
        const picked = sample(SHADOW_OBJECTS_ALL, 4, pick);
        const target = picked[0];
        const flip = SHADOW_OBJECTS_ASYM.includes(target) && pick(2) === 1;
        return makeQuestion(
          'Yukarıdaki görselin gölgesi hangisidir?',
          objVis(target, { flipX: flip }),
          objVis(target, { silhouette: true, flipX: flip }),
          picked.slice(1).map(id => objVis(id, { silhouette: true })),
          'Gölgede renkler siyah görünür ancak nesnenin dış çizgileri ve şekli bire bir aynı kalır.'
        );
      }
      return makeShapeShadow(2, false);
    }

    if (diff <= 6) {
      const branch = pick(3);
      if (branch === 0) {
        // Subtle structural silhouette variants & horizontal flip on asymmetric objects!
        const target = pickOne(SHADOW_OBJECTS_ASYM, pick);
        const baseFlip = pick(2) === 1;
        const baseVar = pick(2); // 0 or 1
        const otherVar1 = baseVar === 0 ? 1 : 0;
        const otherVar2 = 2;
        const correct = objVis(target, { silhouette: true, variant: baseVar, flipX: baseFlip });
        const distractors = [
          objVis(target, { silhouette: true, variant: otherVar1, flipX: baseFlip }),
          objVis(target, { silhouette: true, variant: otherVar2, flipX: baseFlip }),
          objVis(target, { silhouette: true, variant: baseVar, flipX: !baseFlip }),
          objVis(target, { silhouette: true, variant: otherVar1, flipX: !baseFlip })
        ];
        return makeQuestion(
          'Yukarıdaki nesnenin gerçek gölgesi hangisidir? Ayrıntılara dikkat et!',
          objVis(target, { variant: baseVar, flipX: baseFlip }),
          correct,
          shuffle(distractors, pick),
          'Gerçek gölgede nesnenin yönü (sağ-sol) ve çıkıntıları, kulpu veya kuyruğu gibi ayrıntıları hiç değişmez.'
        );
      }
      if (branch === 1) {
        // Composite 2-object silhouette
        const [a, b] = sample(SHADOW_OBJECTS_ASYM, 2, pick);
        const fa = pick(2) === 1, fb = pick(2) === 1;
        const correct = { kind: 'objectScene', items: [{ id: a, v: 0, flipX: fa }, { id: b, v: 0, flipX: fb }], silhouette: true };
        const distractors = [
          { kind: 'objectScene', items: [{ id: a, v: 0, flipX: !fa }, { id: b, v: 0, flipX: fb }], silhouette: true },
          { kind: 'objectScene', items: [{ id: a, v: 0, flipX: fa }, { id: b, v: 0, flipX: !fb }], silhouette: true },
          { kind: 'objectScene', items: [{ id: b, v: 0, flipX: fb }, { id: a, v: 0, flipX: fa }], silhouette: true },
          { kind: 'objectScene', items: [{ id: a, v: 1, flipX: fa }, { id: b, v: 0, flipX: fb }], silhouette: true }
        ];
        return makeQuestion(
          'Yukarıdaki iki nesnenin birlikte oluşturduğu gölge hangisidir?',
          { kind: 'objectScene', items: [{ id: a, v: 0, flipX: fa }, { id: b, v: 0, flipX: fb }], silhouette: false },
          correct,
          shuffle(distractors, pick),
          'İki nesnenin hem yan yana sırası hem de her birinin kendi yönü gölgede korunmalıdır.'
        );
      }
      return makeShapeShadow(3, true);
    }

    // diff 7..10: Composite 2-object asymmetric scenes OR 3-4 shape rotated composite grids!
    if (pick(2) === 0) {
      const [a, b] = sample(SHADOW_OBJECTS_ASYM, 2, pick);
      const fa = pick(2) === 1, fb = pick(2) === 1;
      const correct = { kind: 'objectScene', items: [{ id: a, v: 0, flipX: fa }, { id: b, v: 0, flipX: fb }], silhouette: true };
      const distractors = [
        { kind: 'objectScene', items: [{ id: a, v: 0, flipX: !fa }, { id: b, v: 0, flipX: fb }], silhouette: true },
        { kind: 'objectScene', items: [{ id: a, v: 0, flipX: fa }, { id: b, v: 0, flipX: !fb }], silhouette: true },
        { kind: 'objectScene', items: [{ id: b, v: 0, flipX: fb }, { id: a, v: 0, flipX: fa }], silhouette: true },
        { kind: 'objectScene', items: [{ id: a, v: 1, flipX: fa }, { id: b, v: 0, flipX: fb }], silhouette: true },
        { kind: 'objectScene', items: [{ id: a, v: 0, flipX: fa }, { id: b, v: 1, flipX: fb }], silhouette: true }
      ];
      return makeQuestion(
        'Yukarıdaki iki nesnenin birlikte oluşturduğu gölge hangisidir?',
        { kind: 'objectScene', items: [{ id: a, v: 0, flipX: fa }, { id: b, v: 0, flipX: fb }], silhouette: false },
        correct,
        shuffle(distractors, pick),
        'İki nesnenin hem yan yana sırası hem de her birinin kendi yönü ve dış hatları gölgede korunmalıdır.'
      );
    }
    return makeShapeShadow(diff >= 9 ? 4 : 3, true);
  }

  // =========================================================================
  // 7. SİMETRİ VE YANSIMA (symmetry) — Exact Mirror Reflection (Pixels + Directional Shapes)
  // =========================================================================
  function genSymmetry(grade, diff, wave, pick) {
    const axis = diff <= 2 ? 'dikey' : (pick(2) === 0 ? 'dikey' : 'yatay');

    if (diff <= 4) {
      // Colored pixel mosaic mirror
      const cols = diff <= 2 ? 2 : 3;
      const rows = diff <= 3 ? 2 : 3;
      const colorSubset = sample(range(COLORS.length), diff <= 2 ? 3 : 4, pick);
      const cells = range(cols * rows).map(() => (pick(5) ? pickOne(colorSubset, pick) : -1));
      const reflectIdx = (i, ax) => ax === 'dikey'
        ? Math.floor(i / cols) * cols + (cols - 1 - (i % cols))
        : (rows - 1 - Math.floor(i / cols)) * cols + (i % cols);
      const reflected = cells.map((_, i) => cells[reflectIdx(i, axis)]);
      if (key(reflected) === key(cells)) return null; // Must not be trivially identical
      const altRef = cells.map((_, i) => cells[reflectIdx(i, axis === 'dikey' ? 'yatay' : 'dikey')]);
      const distractors = [
        cells,
        altRef,
        cells.slice().reverse(),
        ...range(cells.length).map(i => replace(reflected, i, reflected[i] === -1 ? colorSubset[0] : -1))
      ];
      return makeQuestion(
        `Şeklin ${axis === 'dikey' ? 'sağdaki' : 'alttaki'} aynadaki yansıması hangisidir?`,
        pixelsVis(cells, cols, { axis }),
        pixelsVis(reflected, cols),
        shuffle(distractors, pick).map(c => pixelsVis(c, cols)),
        axis === 'dikey'
          ? 'Dikey aynada sağ ile sol yer değiştirir; ayna çizgisine yakın kareler yine çizgiye yakın kalır.'
          : 'Yatay aynada üst ile alt yer değiştirir; sütunların sırası aynı kalır.'
      );
    }

    // Directional asymmetric shapes mirror (position AND shape orientation both reflect!)
    const cols = diff <= 6 ? 2 : 3;
    const rows = 2;
    const total = cols * rows;
    const count = diff <= 6 ? 3 : 4;
    const slots = sample(range(total), count, pick);
    // Strictly asymmetric across the active mirror axis so every shape visibly reflects!
    const asymShapes = axis === 'dikey' ? [6, 10, 11] : [2, 5, 6, 8, 11];
    const colsPool = sample(range(COLORS.length), count, pick);

    function reflectItem(it, ax) {
      if (!it) return null;
      return ax === 'dikey' ? { ...it, flipX: !it.flipX } : { ...it, flipY: !it.flipY };
    }

    const cells = range(total).map(() => null);
    slots.forEach((slot, i) => {
      cells[slot] = sym(pickOne(asymShapes, pick), colsPool[i], 0, 0, {
        flipX: axis === 'dikey' && pick(2) === 1,
        flipY: axis === 'yatay' && pick(2) === 1
      });
    });

    const reflectIdx = (i, ax) => ax === 'dikey'
      ? Math.floor(i / cols) * cols + (cols - 1 - (i % cols))
      : (rows - 1 - Math.floor(i / cols)) * cols + (i % cols);

    const reflected = cells.map((_, i) => reflectItem(cells[reflectIdx(i, axis)], axis));
    const wrongNoFlip = cells.map((_, i) => cells[reflectIdx(i, axis)]);
    const wrongAltAxis = cells.map((_, i) => reflectItem(cells[reflectIdx(i, axis === 'dikey' ? 'yatay' : 'dikey')], axis === 'dikey' ? 'yatay' : 'dikey'));
    const firstNonNull = reflected.findIndex(Boolean);
    const wrongOneFlip = reflected.map((it, i) => (i === firstNonNull ? reflectItem(it, axis) : it));

    return makeQuestion(
      `Şekillerin ${axis === 'dikey' ? 'sağdaki' : 'alttaki'} aynada yansıması nasıl görünür?`,
      symbolsVis(cells, cols, { axis }),
      symbolsVis(reflected, cols),
      shuffle([cells, wrongNoFlip, wrongAltAxis, wrongOneFlip], pick).map(c => symbolsVis(c, cols)),
      axis === 'dikey'
        ? 'Dikey aynada hem şekillerin kutu yerleri sağ-sol değişir hem de her şeklin baktığı yön tersine döner.'
        : 'Yatay aynada hem üst-alt satırlar yer değiştirir hem de şekiller baş aşağı yansır.'
    );
  }

  // =========================================================================
  // 8. KÂĞIT KATLAMA (fold) — Authentic Folding & Punching with Shapes!
  // =========================================================================
  function genFold(grade, diff, wave, pick) {
    const size = diff <= 3 ? 4 : (diff <= 5 && pick(2) === 0 ? 4 : 6);
    const twice = diff >= 4 || (diff === 3 && pick(2) === 1);
    const axes = twice ? ['x', 'y'] : [pick(2) === 0 ? 'x' : 'y'];
    const punchCount = diff <= 1 ? 1 : (diff <= 4 ? pickOne([1, 2], pick) : 2);
    const punchShape = pickOne(['circle', 'diamond', 'square'], pick);

    // Active quadrant after folding (right half if 'x', bottom half if 'y')
    const kept = range(size * size).filter(i =>
      (!axes.includes('x') || (i % size) >= size / 2) &&
      (!axes.includes('y') || Math.floor(i / size) >= size / 2)
    );
    const punched = sample(kept, Math.min(punchCount, kept.length - 1), pick).sort((a, b) => a - b);

    const flipIdx = (i, ax) => ax === 'x'
      ? Math.floor(i / size) * size + (size - 1 - (i % size))
      : (size - 1 - Math.floor(i / size)) * size + (i % size);

    const opened = unique(axes.reduce((acc, ax) => acc.concat(acc.map(i => flipIdx(i, ax))), punched)).sort((a, b) => a - b);

    const makeHoles = (cells, withAxes = []) => ({
      kind: 'holes',
      size,
      cells: cells.slice().sort((a, b) => a - b),
      axes: withAxes,
      punchShape
    });

    const oneAxisOnly = unique(punched.concat(punched.map(i => flipIdx(i, axes[0]))));
    const wrongAxis = unique(punched.concat(punched.map(i => flipIdx(i, axes[0] === 'x' ? 'y' : 'x'))));
    const freeCells = shuffle(range(size * size).filter(i => !opened.includes(i)), pick);
    const shifted1 = replace(opened, 0, freeCells[0]);
    const shifted2 = opened.length > 1 ? replace(opened, opened.length - 1, freeCells[1]) : [freeCells[0], freeCells[1]];
    const missingOne = opened.length > 2 ? opened.slice(1) : [freeCells[2]];

    return makeQuestion(
      `${twice ? 'İki kez' : 'Ortadan'} katlanıp delinen kâğıt tamamen açıldığında nasıl görünür?`,
      makeHoles(punched, axes),
      makeHoles(opened),
      shuffle([punched, oneAxisOnly, wrongAxis, shifted1, shifted2, missingOne], pick).map(c => makeHoles(c)),
      twice
        ? 'Kâğıt iki kez katlandığı için açıldığında her delik hem yatay hem dikey kat çizgisine göre yansıyarak 4 katına çıkar.'
        : 'Kâğıt açıldığında her delik kat çizgisinin diğer yanına aynı uzaklıkta yansır.'
    );
  }

  // =========================================================================
  // 9. İLİŞKİLENDİRME VE BENZEŞİM (analogy)
  // =========================================================================
  function genAnalogy(grade, diff, wave, pick) {
    if (diff <= 3 && pick(3) !== 0) {
      const pairIdx = pick(OBJECT_PAIRS.length);
      const [a, b, reason] = OBJECT_PAIRS[pairIdx];
      const reverse = pick(2) === 1;
      const stimulus = reverse ? b : a;
      const answer = reverse ? a : b;
      const otherPairs = shuffle(OBJECT_PAIRS.filter((_, i) => i !== pairIdx), pick).slice(0, 3);
      const distractors = otherPairs.map(p => p[pick(2)]);
      return makeQuestion(
        'Yukarıdaki görselle en yakından ilişkili olan hangisidir?',
        objVis(stimulus),
        objVis(answer),
        distractors.map(id => objVis(id)),
        reason
      );
    }

    if (diff <= 6 && pick(2) === 0) {
      // Keep existing seeded positions. The displayed example is chosen after the options are placed.
      const [p1, p2, p3, p4, p5] = sample(OBJECT_PAIRS, 5, pick);
      return makeQuestion(
        'İlk iki görsel arasındaki ilişkiye göre soru işareti (?) yerine hangisi gelmelidir?',
        { kind: 'analogy', a: objVis(p1[0]), b: objVis(p1[1]), c: objVis(p2[0]) },
        objVis(p2[1]),
        [p3[1], p4[0], p5[1]].map(id => objVis(id)),
        p2[2]
      );
    }

    // Geometric Transformation Analogy A -> B :: C -> ?
    const shapes = sample([0, 1, 2, 3, 4, 5, 6, 8, 9, 11], 4, pick);
    const colors = sample(range(COLORS.length), 3, pick);
    const rule = diff <= 6 ? pickOne(['fill', 'scale', 'rotate', 'dots'], pick)
      : pickOne(['innerSwap', 'rotateFill', 'doubleCount', 'colorSwap'], pick);

    let a, b, c, d, expl, wrong;
    if (rule === 'fill') {
      a = sym(shapes[0], colors[0], 0, 0, { fill: 'solid' });
      b = sym(shapes[0], colors[0], 0, 0, { fill: 'hollow' });
      c = sym(shapes[1], colors[1], 0, 0, { fill: 'solid' });
      d = sym(shapes[1], colors[1], 0, 0, { fill: 'hollow' });
      wrong = [
        sym(shapes[1], colors[1], 0, 0, { fill: 'striped' }),
        sym(shapes[1], colors[0], 0, 0, { fill: 'hollow' }),
        sym(shapes[0], colors[1], 0, 0, { fill: 'hollow' }),
        sym(shapes[1], colors[1], 0, 0, { fill: 'solid' })
      ];
      expl = 'İlk şekil doludan içi boşa dönüşmüş. Üçüncü şekil de rengi korunarak içi boşa dönüşmelidir.';
    } else if (rule === 'scale') {
      a = sym(shapes[0], colors[0], 0, 0, { scale: 0.62 });
      b = sym(shapes[0], colors[0], 0, 0, { scale: 1.04 });
      c = sym(shapes[1], colors[1], 0, 0, { scale: 0.62 });
      d = sym(shapes[1], colors[1], 0, 0, { scale: 1.04 });
      wrong = [
        sym(shapes[1], colors[1], 0, 0, { scale: 0.62 }),
        sym(shapes[1], colors[0], 0, 0, { scale: 1.04 }),
        sym(shapes[2], colors[1], 0, 0, { scale: 1.04 }),
        sym(shapes[1], colors[1], 0, 0, { scale: 1.04, fill: 'hollow' })
      ];
      expl = 'Küçük şekil aynı renk ve biçimde büyümüş. Üçüncü şeklin büyük hâlini seçmelisin.';
    } else if (rule === 'rotate' || rule === 'rotateFill') {
      const ds = sample([2, 5, 6, 8, 11], 2, pick);
      const t0 = pick(4);
      const delta = pickOne([1, 2], pick);
      const dual = rule === 'rotateFill';
      a = sym(ds[0], colors[0], t0, 0, { fill: 'solid' });
      b = sym(ds[0], colors[0], (t0 + delta) % 4, 0, { fill: dual ? 'hollow' : 'solid' });
      c = sym(ds[1], colors[1], t0, 0, { fill: 'solid' });
      d = sym(ds[1], colors[1], (t0 + delta) % 4, 0, { fill: dual ? 'hollow' : 'solid' });
      wrong = [
        sym(ds[1], colors[1], (t0 + delta + 1) % 4, 0, { fill: d.fill }),
        sym(ds[1], colors[1], (t0 + delta + 2) % 4, 0, { fill: d.fill }),
        sym(ds[1], colors[1], (t0 + delta) % 4, 0, { fill: dual ? 'solid' : 'hollow' }),
        sym(ds[1], colors[0], (t0 + delta) % 4, 0, { fill: d.fill })
      ];
      expl = dual
        ? `Şekil ${delta * 90}° dönmüş ve içi boş hâle gelmiş. Aynı çift dönüşümü uygula.`
        : `İlk şekil ${delta * 90}° dönmüş. Üçüncü şekli de aynı yönde ${delta * 90}° döndür.`;
    } else if (rule === 'dots') {
      a = sym(shapes[0], colors[0], 0, 1);
      b = sym(shapes[0], colors[0], 0, 3);
      c = sym(shapes[1], colors[1], 0, 1);
      d = sym(shapes[1], colors[1], 0, 3);
      wrong = [
        sym(shapes[1], colors[1], 0, 2),
        sym(shapes[1], colors[1], 0, 1),
        sym(shapes[1], colors[0], 0, 3),
        sym(shapes[2], colors[1], 0, 3)
      ];
      expl = 'Şeklin altındaki nokta sayısı 1’den 3’e çıkmış. Aynı artışı üçüncü şekle uygula.';
    } else if (rule === 'innerSwap') {
      // Outer shape and inner shape swap places!
      const sA = shapes[0], sB = shapes[1], sC = shapes[2], sD = shapes[3];
      a = sym(sA, colors[0], 0, 0, { fill: 'hollow', inner: { shape: sB, color: colors[1] } });
      b = sym(sB, colors[1], 0, 0, { fill: 'hollow', inner: { shape: sA, color: colors[0] } });
      c = sym(sC, colors[0], 0, 0, { fill: 'hollow', inner: { shape: sD, color: colors[2] } });
      d = sym(sD, colors[2], 0, 0, { fill: 'hollow', inner: { shape: sC, color: colors[0] } });
      wrong = [
        sym(sD, colors[0], 0, 0, { fill: 'hollow', inner: { shape: sC, color: colors[2] } }),
        sym(sC, colors[2], 0, 0, { fill: 'hollow', inner: { shape: sD, color: colors[0] } }),
        sym(sD, colors[2], 0, 0, { fill: 'hollow', inner: { shape: sB, color: colors[0] } }),
        c
      ];
      expl = 'İçteki küçük şekil dışa, dıştaki büyük şekil ise kendi rengiyle içe geçmiş!';
    } else {
      // colorSwap / doubleCount
      a = symbolsVis([sym(shapes[0], colors[0])], 1);
      b = symbolsVis([sym(shapes[0], colors[0]), sym(shapes[0], colors[0])], 2, { strip: true });
      c = symbolsVis([sym(shapes[1], colors[1])], 1);
      d = symbolsVis([sym(shapes[1], colors[1]), sym(shapes[1], colors[1])], 2, { strip: true });
      wrong = [
        symbolsVis([sym(shapes[1], colors[1]), sym(shapes[1], colors[1]), sym(shapes[1], colors[1])], 3, { strip: true }),
        symbolsVis([sym(shapes[1], colors[0]), sym(shapes[1], colors[0])], 2, { strip: true }),
        symbolsVis([sym(shapes[2], colors[1]), sym(shapes[2], colors[1])], 2, { strip: true }),
        symbolsVis([sym(shapes[1], colors[1]), sym(shapes[0], colors[1])], 2, { strip: true })
      ];
      return makeQuestion(
        'İlk iki kutudaki dönüşüme göre soru işareti (?) yerine hangisi gelmelidir?',
        { kind: 'analogy', a, b, c },
        d,
        shuffle(wrong, pick),
        'Tek olan şekil iki taneye çıkmış. Üçüncü şeklin de iki tane yan yana hâli gelmelidir.'
      );
    }

    return makeQuestion(
      'İlk iki şekil arasındaki kurala göre soru işareti (?) yerine hangisi gelmelidir?',
      { kind: 'analogy', a: symbolsVis([a], 1), b: symbolsVis([b], 1), c: symbolsVis([c], 1) },
      symbolsVis([d], 1),
      shuffle(wrong, pick).map(w => symbolsVis([w], 1)),
      expl
    );
  }

  function clarifyObjectAnalogy(content, options, answer, seen) {
    const stimulus = content.visual.c;
    const first = stimulus.objectId;
    const second = options[answer].objectId;
    const target = OBJECT_PAIRS.find(([id]) => id === first);
    const group = OBJECT_ANALOGIES.find(({ pairs }) =>
      pairs.some(([a, b]) => a === first && b === second));
    const example = group?.pairs.find(([a, b]) => a !== first &&
      options.every(({ objectId }) => objectId !== a && objectId !== b));
    const candidates = OBJECT_QUESTIONS[first].map(prompt => ({
      prompt, visual: stimulus, explanation: target[2]
    }));

    if (example) {
      candidates.unshift({
        prompt: 'İki sırada da aynı ilişki var. Soru işaretinin yerine hangi görsel gelmeli?',
        visual: { kind: 'analogy', a: objVis(example[0]), b: objVis(example[1]), c: stimulus },
        explanation: `${group.rule} ${target[2]}`
      });
    }
    const fingerprint = item => key([item.prompt, item.visual, second]);
    const candidate = candidates.find(item => !seen.has(fingerprint(item))) || candidates[0];
    seen.add(fingerprint(candidate));
    return candidate;
  }

  // =========================================================================
  // 10. DİKKAT VE EŞLEŞTİRME (attention) — Image 3 Exact Match + Fine Detail + 2D Rotation + Odd One Out
  // =========================================================================
  function genAttention(grade, diff, wave, pick) {
    if (diff <= 2) {
      if (pick(2) === 0) {
        // Exact Image 3 style: Backpack -> Backpack among 4 clear colorful objects!
        const pool = sample(MATCH_OBJECTS, 4, pick);
        const target = pool[0];
        return makeQuestion(
          'Yukarıdaki görselin aynısı hangisidir?',
          objVis(target),
          objVis(target),
          pool.slice(1).map(id => objVis(id)),
          'Yukarıdaki görselle renk ve şekil olarak bire bir aynı olan seçeneği bulmalısın.'
        );
      }
      // Crisp 3-shape visual matching strip
      const shapes = sample([0, 1, 2, 3, 4, 5, 7, 9], 3, pick);
      const cols = sample(range(COLORS.length), 3, pick);
      const items = shapes.map((sh, i) => sym(sh, cols[i]));
      const correct = symbolsVis(items, 3, { strip: true });
      const distractors = [
        symbolsVis(items.slice().reverse(), 3, { strip: true }),
        symbolsVis([items[1], items[0], items[2]], 3, { strip: true }),
        symbolsVis([items[0], items[2], items[1]], 3, { strip: true }),
        symbolsVis(replace(items, 1, { ...items[1], color: cols[0] }), 3, { strip: true })
      ];
      return makeQuestion(
        'Yukarıdaki şekil grubunun aynısı hangisidir?',
        correct,
        correct,
        shuffle(distractors, pick),
        'Üç şeklin soldan sağa sırasını ve renklerini dikkatle eşleştir.'
      );
    }

    if (diff <= 5) {
      // Fine detail match: either illustrated object variants OR 2x2 crisp badge with subtle 1-cell tweaks
      if (pick(2) === 0) {
        const target = pickOne(SHADOW_OBJECTS_ASYM, pick);
        const correct = objVis(target, { variant: 0, flipX: false });
        const distractors = [
          objVis(target, { variant: 1, flipX: false }),
          objVis(target, { variant: 2, flipX: false }),
          objVis(target, { variant: 0, flipX: true }),
          objVis(target, { variant: 1, flipX: true })
        ];
        return makeQuestion(
          'Yukarıdaki görselin bire bir aynısını bul! Küçük farklara dikkat et.',
          correct,
          correct,
          shuffle(distractors, pick),
          'Diğer şıklarda yön, renk veya küçük bir ayrıntı değiştirilmiştir.'
        );
      }
      // 2x2 colorful badge with 1 subtle difference in each distractor
      const shapes = sample([0, 1, 2, 3, 4, 5, 6, 8, 11], 4, pick);
      const colors = sample(range(COLORS.length), 4, pick);
      const cells = shapes.map((sh, i) => sym(sh, colors[i], sh >= 5 ? pick(4) : 0));
      const correct = symbolsVis(cells, 2);
      const distractors = [
        symbolsVis(replace(cells, 0, { ...cells[0], color: colors[1] }), 2),
        symbolsVis(replace(cells, 1, { ...cells[1], shape: shapes[2] }), 2),
        symbolsVis([cells[1], cells[0], cells[2], cells[3]], 2),
        symbolsVis([cells[0], cells[1], cells[3], cells[2]], 2)
      ];
      return makeQuestion(
        'Yukarıdaki şekil kartının aynısı hangisidir?',
        correct,
        correct,
        shuffle(distractors, pick),
        'Dört kutudaki her şeklin hem yerini hem rengini dikkatle karşılaştır.'
      );
    }

    // diff 6..10: 2D Mental Rotation Match ("Döndürüldüğünde hangisi olur?") OR Odd-One-Out!
    // Strictly chiral motifs with 4 distinct colors so NO rotation EVER equals a mirror reflection!
    const [c0, c1, c2, c3] = sample(range(COLORS.length), 4, pick);
    const motif = pickOne(['kilim', 'crossBand', 'pinwheel'], pick);
    const baseTile = { motif, bg: c0, c1, c2, c3, rot: 0, flipX: false, dot: false };

    if (diff >= 8 && pick(2) === 0) {
      // Odd-one-out: 3 options are exact rotations of baseTile, 1 option is mirrored (flipX: true)!
      const rots = sample([0, 1, 2, 3], 3, pick);
      const odd = { kind: 'patternTile', tile: { ...baseTile, rot: pick(4), flipX: true } };
      const same = rots.map(r => ({ kind: 'patternTile', tile: { ...baseTile, rot: r, flipX: false } }));
      return makeQuestion(
        'Aşağıdaki desenlerden 3 tanesi birbirinin döndürülmüş hâlidir. Farklı olan hangisidir?',
        null,
        odd,
        same,
        'Üç seçenek yalnızca döndürülerek birbirine dönüşebilir; farklı olan seçenek aynadan yansıtılmış (ters çevrilmiş) hâlidir.'
      );
    }

    // 2D Mental Rotation Match
    const targetRot = pickOne([1, 2, 3], pick);
    const correct = { kind: 'patternTile', tile: { ...baseTile, rot: targetRot, flipX: false } };
    const distractors = [
      { kind: 'patternTile', tile: { ...baseTile, rot: targetRot, flipX: true } },
      { kind: 'patternTile', tile: { ...baseTile, rot: (targetRot + 1) % 4, flipX: true } },
      { kind: 'patternTile', tile: { ...baseTile, rot: targetRot, c1: c2, c2: c1 } },
      { kind: 'patternTile', tile: { ...baseTile, rot: (targetRot + 2) % 4, flipX: true } }
    ];
    return makeQuestion(
      'Yukarıdaki desen döndürüldüğünde aşağıdakilerden hangisi elde edilir?',
      { kind: 'patternTile', tile: baseTile },
      correct,
      shuffle(distractors, pick),
      'Deseni zihninde saat yönünde çevir. Döndürmede renklerin birbirine göre komşuluk sırası bozulmaz, aynadaki gibi ters dönmez.'
    );
  }

  // =========================================================================
  // 11. PARÇA – BÜTÜN (pieces) — Missing Border-Matching Patch + Tangram Synthesis!
  // =========================================================================
  function genPieces(grade, diff, wave, pick) {
    if (diff >= 4 && pick(2) === 0) {
      // Tangram / Composite Shape Synthesis ("Parçaları birleştirince hangi bütün oluşur?")
      const cols = sample(range(COLORS.length), 3, pick);
      const style = pickOne(['splitSquare', 'houseTower', 'twinTri', 'bandBlock'], pick);
      const correct = { kind: 'tangramWhole', style, colors: cols, swap: 0 };
      const distractors = [
        { kind: 'tangramWhole', style, colors: [cols[1], cols[0], cols[2]], swap: 1 },
        { kind: 'tangramWhole', style, colors: [cols[0], cols[2], cols[1]], swap: 2 },
        { kind: 'tangramWhole', style, colors: [cols[2], cols[1], cols[0]], swap: 3 },
        { kind: 'tangramWhole', style, colors: [cols[0], cols[1], (cols[2] + 1) % COLORS.length], swap: 4 }
      ];
      return makeQuestion(
        'Yukarıdaki parçalar birleştirildiğinde hangi bütün şekil oluşur?',
        { kind: 'tangramParts', style, colors: cols },
        correct,
        shuffle(distractors, pick),
        'Her bir parçanın şeklini ve rengini bütünün içindeki yerleriyle tek tek eşleştir.'
      );
    }

    // Border-matching missing piece in a colorful quilt
    const size = diff <= 4 ? 2 : 3;
    const side = size + 1;
    const target = range(side * side).map(() => pick(COLORS.length));
    const row = pick(2), col = pick(2);
    const indexes = range(size * size).map(i => (row + Math.floor(i / size)) * side + col + (i % size));
    const part = indexes.map(i => target[i]);
    const source = target.map((c, i) => (indexes.includes(i) ? -2 : c));

    const match = range(size).flatMap(i => [
      [i * size + (col ? 0 : size - 1), (row + i) * side + (col ? 0 : side - 1)],
      [(row ? 0 : size - 1) * size + i, (row ? 0 : side - 1) * side + col + i]
    ]);
    const shared = new Map();
    match.forEach(([tile, board]) => {
      if (shared.has(tile)) source[board] = shared.get(tile);
      shared.set(tile, source[board]);
    });
    match.forEach(([tile, board]) => { part[tile] = source[board]; });

    const wrong = shuffle(match.map(p => p[0]), pick).map(i => replace(part, i, (part[i] + 1) % COLORS.length));
    return makeQuestion(
      'Eksik parçayı seç. Kenardaki renkler aynı hizada devam etmelidir.',
      pixelsVis(source, side),
      pixelsVis(part, size),
      wrong.map(c => pixelsVis(c, size)),
      'Boşluğa değen kenarlardaki renk kareleri, parçanın o kenarında aynı sırayla devam etmelidir.'
    );
  }

  // =========================================================================
  // 12. 3B KÜPLER VE PERSPEKTİF (spatial) — Zero-Occlusion Isometric Cubes!
  // =========================================================================
  function buildSeparatedBlocks(size, maxH, pick) {
    const heights = range(size * size).map(() => pick(maxH + 1));
    const usedDiag = new Set();
    shuffle(range(heights.length), pick).forEach(i => {
      const diag = (i % size) - Math.floor(i / size);
      if (usedDiag.has(diag)) heights[i] = 0;
      if (heights[i]) usedDiag.add(diag);
    });
    if (heights.filter(Boolean).length < 2) return null;
    return { kind: 'blocks', size, heights };
  }

  function genSpatial(grade, diff, wave, pick) {
    const size = diff <= 3 ? 2 : 3;
    const maxH = diff <= 2 ? 2 : diff <= 6 ? 3 : 4;

    if (diff >= 7 && pick(3) === 0) {
      // Complete a 2x2xH rectangular prism (strictly zero-occlusion stepped heights: back >= sides >= front!)
      const targetH = diff >= 9 ? 3 : 2;
      const h00 = targetH; // back corner tallest
      const h10 = 1 + pick(targetH); // right-back
      const h01 = 1 + pick(targetH); // left-front
      const h11 = pick(Math.min(h10, h01)); // front corner strictly lower -> 100% visible!
      const heights = [h00, h10, h01, h11];
      const currentTotal = heights.reduce((a, b) => a + b, 0);
      const needed = 4 * targetH - currentTotal;
      if (needed < 1) return null;
      const figure = { kind: 'blocks', size: 2, heights };
      const wrong = shuffle([-2, -1, 1, 2, 3, 4], pick)
        .map(d => needed + d)
        .filter(n => n >= 1)
        .map(asText);
      return makeQuestion(
        `Bu yapıyı 2×2 tabanlı, ${targetH} katlı tam bir bloğa tamamlamak için en az kaç küp daha gerekir?`,
        figure,
        asText(needed),
        wrong,
        `Tam blokta 2 × 2 × ${targetH} = ${4 * targetH} küp olmalıdır. Şekilde ${currentTotal} küp olduğuna göre ${4 * targetH} − ${currentTotal} = ${needed} küp gerekir.`
      );
    }

    const figure = buildSeparatedBlocks(size, maxH, pick);
    if (!figure) return null;
    const { heights } = figure;

    if (diff <= 3 || pick(2) === 0) {
      // Cube counting / tallest tower questions
      const total = heights.reduce((a, b) => a + b, 0);
      const tallest = Math.max(...heights);
      const variant = diff <= 2 ? 0 : pick(3);
      const ans = [total, tallest, heights.filter(h => h === tallest).length][variant];
      const prompts = [
        'Şekilde toplam kaç birim küp vardır?',
        'En yüksek kule kaç birim küpten oluşuyor?',
        'En yüksek kulelerden kaç tane vardır?'
      ];
      const expls = [
        `Her kuledeki küpleri ayrı ayrı sayıp topladığımızda toplam ${total} birim küp buluruz.`,
        `Kule yüksekliklerini karşılaştırdığımızda en yüksek kulenin ${tallest} küplü olduğunu görürüz.`,
        `En yüksek kule ${tallest} katlıdır ve bu yükseklikte ${ans} kule vardır.`
      ];
      const wrong = shuffle([-2, -1, 1, 2, 3, 4], pick)
        .map(d => ans + d)
        .filter(n => n >= 1)
        .map(asText);
      return makeQuestion(prompts[variant], figure, asText(ans), wrong, expls[variant]);
    }

    // Orthographic Perspective Views (Tepeden / Önden / Sağdan)
    const view = diff <= 4 ? pick(2) : pick(3); // 0: Top, 1: Front, 2: Right
    const tileColor = 2; // crisp sky blue
    const topCells = heights.map(h => (h ? tileColor : -1));
    const colMax = range(size).map(i => Math.max(...range(size).map(j =>
      heights[view === 1 ? j * size + i : (size - 1 - i) * size + j]
    )));
    const rows = Math.max(maxH, Math.max(...colMax));
    const vals = view === 0
      ? topCells
      : range(size * rows).map(i => (rows - Math.floor(i / size) <= colMax[i % size] ? tileColor : -1));

    const flipped = vals.map((_, i) => vals[Math.floor(i / size) * size + (size - 1 - (i % size))]);
    const mutations = shuffle(range(vals.length), pick).map(i => replace(vals, i, vals[i] === -1 ? tileColor : -1));
    const viewNames = ['Tepeden', 'Önden', 'Sağdan'];
    figure.view = view;

    return makeQuestion(
      `Bu 3B yapıya ${viewNames[view].toLowerCase()} bakıldığında hangi görünüş oluşur?`,
      figure,
      pixelsVis(vals, size),
      [flipped, ...mutations].map(c => pixelsVis(c, size)),
      view === 0
        ? 'Tepeden bakınca üzerinde en az bir küp bulunan her taban karesi dolu görünür.'
        : 'Ok yönünden bakınca aynı hizadaki kulelerden en yüksek olanı o sütunun yüksekliğini belirler.'
    );
  }

  const tokensVis = tokens => ({ kind: 'tokenStrip', tokens });
  const photo = (id, crop) => ({ kind: 'photo', id, crop });
  const photoGrid = (items, cols, marked = []) => ({ kind: 'photoGrid', items, cols, marked });

  function genPhotoDetail(grade, diff, wave, pick) {
    const [id, ...other] = sample(range(PHOTO_NAMES.length), 4, pick);
    const crop = (grade === 1 ? 126 : grade === 2 ? 100 : 74) - wave * 8 + pick(4) * 4;
    return makeQuestion(
      'Bu ayrıntı hangi nesnenin fotoğrafından alınmıştır?',
      photo(id, crop), photo(id), other.map(n => photo(n)),
      `Yakından gösterilen ayrıntı, ${PHOTO_NAMES[id]} fotoğrafının bir parçası. Aynı renk ve çizgileri bütün fotoğrafta bulabilirsin.`
    );
  }

  function genPhotoSwap(grade, diff, wave, pick) {
    const cols = grade === 1 ? 2 : 3;
    const items = sample(range(PHOTO_NAMES.length), cols * 2, pick);
    const [a, b, c, d] = sample(range(items.length), 4, pick);
    const swap = (i, j) => replace(replace(items, i, items[j]), j, items[i]);
    return makeQuestion(
      'Çerçevesi belirgin olan iki fotoğraf yer değiştirirse tablo nasıl görünür?',
      photoGrid(items, cols, [a, b]), photoGrid(swap(a, b), cols),
      [swap(a, c), swap(b, c), swap(c, d)].map(grid => photoGrid(grid, cols)),
      'Çerçeveli iki fotoğraf birbirinin yerine geçer. Diğer fotoğraflar kendi yerinde kalır.'
    );
  }

  function genPhotoGroup(grade, diff, wave, pick) {
    const group = pick(2);
    const [a, b, c, d] = sample(range(4).map(i => i + group * 4), 4, pick);
    const distractors = sample(range(PHOTO_NAMES.length).filter(i => Math.floor(i / 4) !== group), 3, pick);
    const reason = group === 0 ? 'Bu fotoğraflardaki yiyeceklerin hepsi meyve.' : 'Bu fotoğraflardaki nesneler okul malzemesi.';
    return makeQuestion(
      'Yukarıdaki nesnelerle aynı gruba hangi fotoğraf eklenebilir?',
      photoGrid(grade === 1 ? [a, b, c] : [a, b], grade === 1 ? 3 : 2), photo(d),
      distractors.map(id => photo(id)), reason
    );
  }

  function genPracticeShadow(grade, diff, wave, pick) {
    const [a, b, c, d] = sample(['key', 'umbrella', 'sailboat', 'bird', 'teapot', 'car', 'bicycle'], 4, pick);
    const leftFlip = Boolean(pick(2));
    const rightFlip = Boolean(pick(2));
    if (grade === 1 && wave === 0) {
      const shadow = id => objVis(id, { silhouette: true, flipX: leftFlip });
      return makeQuestion(
        'Hangi gölge üstteki nesnenin dış çizgileriyle eşleşir?',
        objVis(a, { flipX: leftFlip }), shadow(a), [b, c, d].map(shadow),
        'Nesnenin yönü ve çıkıntıları, eşleşen gölgede olduğu gibi kalır.'
      );
    }

    const scene = (x, y, silhouette = true) => ({
      kind: 'objectScene', silhouette, items: [{ id: a, flipX: x }, { id: b, flipX: y }]
    });
    return makeQuestion(
      'İki nesnenin yönünü de koruyan gölge çifti hangisidir?',
      scene(leftFlip, rightFlip, false), scene(leftFlip, rightFlip),
      [scene(!leftFlip, rightFlip), scene(leftFlip, !rightFlip), scene(!leftFlip, !rightFlip)],
      'Soldaki ve sağdaki nesnenin dış çizgilerini ayrı ayrı karşılaştır. İkisinin de yönü aynı kalmalı.'
    );
  }

  function genPhotoCode(grade, diff, wave, pick) {
    const count = grade === 1 ? 3 : 4;
    const list = sample(range(PHOTO_NAMES.length), count, pick);
    const tokens = sample(grade === 3 ? LETTERS_POOL : ['1', '2', '3', '4', '5', '6', '7', '8', '9'], count, pick);
    const order = sample(range(count), count, pick);
    if (grade > 1) order.splice(2, 0, order[0]);
    const solution = order.map(i => tokens[i]);
    const wrong = [solution.slice().reverse(), solution.slice(1).concat(solution[0]),
      replace(solution, 0, tokens.find(t => t !== solution[0]))];
    return makeQuestion(
      'Üstteki anahtarı kullan. Alttaki fotoğraf sırasının şifresi hangisidir?',
      { kind: 'photoCode', entries: list.map((id, i) => [id, tokens[i]]), items: order.map(i => list[i]) },
      tokensVis(solution), wrong.map(tokensVis),
      `Her fotoğrafın anahtardaki karşılığını soldan sağa okuduğunda ${solution.join(' – ')} şifresini bulursun.`
    );
  }

  function genSerialMemory(grade, diff, wave, pick) {
    const isLetters = grade > 1 && pick(2) === 1;
    const pool = isLetters ? LETTERS_POOL : ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const count = Math.min(6, grade + 2 + Number(wave > 0));
    const series = sample(pool, count, pick);
    const at = pick(count - 1);
    const swapped = replace(replace(series, at, series[at + 1]), at + 1, series[at]);
    const wrong = [swapped, series.slice(1).concat(series[0]), series.slice().reverse()];
    return makeQuestion(
      `Az önce gördüğün ${isLetters ? 'harf' : 'rakam'} dizisi hangisiydi?`,
      null, tokensVis(series), wrong.map(tokensVis),
      `Diziyi soldan sağa okuduğunda sıra ${series.join(' – ')} idi.`,
      { cue: tokensVis(series), exposure: grade === 3 ? 8 : 10 }
    );
  }

  function genNumberTable(grade, diff, wave, pick) {
    const start = 1 + pick(grade * 9);
    const step = 1 + pick(grade + 2);
    const rowStep = step + 1 + pick(grade * 3 + 2);
    const cells = range(9).map(i => start + Math.floor(i / 3) * rowStep + (i % 3) * step);
    const hidden = grade === 1 ? 8 : pick(9);
    const answer = cells[hidden];
    return makeQuestion(
      'Sayı tablosundaki düzeni incele. Soru işaretinin yerine hangi sayı gelmeli?',
      { kind: 'numberTable', cells: replace(cells, hidden, '?') }, asText(answer),
      shuffle(unique([answer - 1, answer + 1, answer + step, answer - step, answer + rowStep]).filter(n => n > 0), pick).map(asText),
      `Sağa her adımda sayı ${step}, aşağı her adımda ${rowStep} artar. Eksik sayı ${answer} olmalı.`
    );
  }

  function genTopPlan(grade, diff, wave, pick) {
    const size = grade === 1 ? 2 : 3;
    const colors = sample(range(COLORS.length), grade === 1 ? 3 : grade + 2, pick);
    const slots = sample(range(size * size), colors.length, pick);
    const topColors = range(size * size).map(i => colors[slots.indexOf(i)] ?? -1);
    const vacant = topColors.indexOf(-1);
    const front = cells => pixelsVis(cells, size, { frontEdge: true });
    const wrong = [
      replace(replace(topColors, slots[0], colors[1]), slots[1], colors[0]),
      replace(replace(topColors, slots[1], colors[2]), slots[2], colors[1]),
      replace(replace(topColors, slots[0], -1), vacant, colors[0])
    ];
    return makeQuestion(
      'Küplere tam tepeden bakarsan hangi dizilimi görürsün? Koyu kenar sana en yakın kenardır.',
      { kind: 'blocks', size, heights: topColors.map(c => Number(c >= 0)), topColors, frontEdge: true },
      front(topColors), wrong.map(front),
      'Tepeden her küpün üst yüzünü görürsün. Koyu kenara göre renklerin sağ-sol ve yakın-uzak konumları korunur.'
    );
  }

  const CUBE_NETS = [
    [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1], [1, 2]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]]
  ];
  const neg = v => v.map(n => -n);
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];

  function foldCubeNet(positions) {
    const bases = new Map([[key(positions[0]), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]]]);
    const queue = [positions[0]];
    for (const [x, y] of queue) {
      const [u, v, n] = bases.get(key([x, y]));
      const next = [
        [[x + 1, y], [neg(n), v, u]], [[x - 1, y], [n, v, neg(u)]],
        [[x, y + 1], [u, neg(n), v]], [[x, y - 1], [u, n, neg(v)]]
      ];
      next.forEach(([cell, basis]) => {
        const id = key(cell);
        if (bases.has(id) || !positions.some(pos => key(pos) === id)) return;
        bases.set(id, basis);
        queue.push(cell);
      });
    }
    return positions.map(pos => bases.get(key(pos))[2]);
  }

  function genCubeNet(grade, diff, wave, pick) {
    const template = grade === 1 ? CUBE_NETS[0] : pickOne(CUBE_NETS, pick);
    const turn = pick(4);
    const rotated = template.map(([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][turn]);
    const minX = Math.min(...rotated.map(([x]) => x));
    const minY = Math.min(...rotated.map(([, y]) => y));
    const positions = rotated.map(([x, y]) => [x - minX, y - minY]);
    const normals = foldCubeNet(positions);
    const colors = sample(range(COLORS.length), 6, pick);
    const shapes = sample([0, 1, 2, 3, 4, 7, 8, 9, 10], 6, pick);
    const faces = shapes.map((s, i) => sym(s, colors[i]));
    const given = pick(faces.length);
    const opposite = i => normals.findIndex(n => key(n) === key(neg(normals[i])));
    const sideQuestion = grade === 3 && wave > 0;
    const other = sideQuestion
      ? pickOne(range(faces.length).filter(i => i !== given && i !== opposite(given)), pick)
      : -1;
    const right = sideQuestion ? cross(normals[other], normals[given]) : null;
    const answer = sideQuestion ? normals.findIndex(n => key(n) === key(right)) : opposite(given);
    const first = SHAPES[shapes[given]];
    const second = SHAPES[shapes[other]];
    const distractors = sample(range(6).filter(i => i !== answer && i !== given && i !== other), 3, pick);
    const face = i => symbolsVis([faces[i]], 1);
    return makeQuestion(
      sideQuestion
        ? `Küp kapandığında ${first} üstte, ${second} öndeyse sağ yüzde hangi şekil olur?`
        : `Bu açınım küp olduğunda ${first} olan yüzün karşısında hangi şekil olur?`,
      { kind: 'cubeNet', positions, faces, highlighted: sideQuestion ? [given, other] : [given] },
      face(answer), distractors.map(face),
      sideQuestion
        ? `Üst ve ön yüzü sabitleyince onların sağında ${SHAPES[shapes[answer]]} olan yüz kalır.`
        : `Açınımı katladığında ${first} ve ${SHAPES[shapes[answer]]} olan yüzler karşı karşıya gelir.`
    );
  }

  const PRACTICE_GENERATORS = {
    pieces: genPhotoDetail,
    shadow: genPracticeShadow,
    attention: genPhotoSwap,
    analogy: genPhotoGroup,
    code: genPhotoCode,
    memory: genSerialMemory,
    matrix: genNumberTable,
    spatial: (grade, diff, wave, pick) => (pick(2) ? genTopPlan : genCubeNet)(grade, diff, wave, pick)
  };

  const GENERATORS = {
    pattern: genPattern,
    pieces: genPieces,
    shadow: genShadow,
    spatial: genSpatial,
    matrix: genMatrix,
    sequence: genSequence,
    code: genCode,
    analogy: genAnalogy,
    symmetry: genSymmetry,
    fold: genFold,
    memory: genMemory,
    attention: genAttention
  };

  // Build ordered question type list for an exam in 3 escalating waves, never repeating same type back-to-back
  function buildExamSchedule(dist, pick) {
    const waves = [[], [], []];
    TYPES_LIST.forEach(type => {
      const count = dist[type] || 0;
      for (let k = 0; k < count; k++) {
        // Distribute evenly across wave 0, 1, 2
        waves[k % 3].push(type);
      }
    });
    const schedule = [];
    waves.forEach((list, waveIdx) => {
      const ordered = shuffle(list, pick);
      // Avoid consecutive identical types across wave boundaries or within wave
      for (let i = 0; i < ordered.length; i++) {
        const prev = i === 0 ? schedule.at(-1)?.type : ordered[i - 1];
        if (ordered[i] === prev) {
          const swapIdx = ordered.findIndex((t, j) => j > i && t !== prev);
          if (swapIdx > -1) [ordered[i], ordered[swapIdx]] = [ordered[swapIdx], ordered[i]];
        }
      }
      ordered.forEach(type => schedule.push({ type, wave: waveIdx }));
    });
    return schedule;
  }

  const catalog = [];
  const questionsByExam = new Map();
  const globalSeen = new Set();
  const objectAnalogySeen = new Set();

  // Build the original exams in their established order before sampling the extra practice sets.
  function buildCatalog(blueprints, practice = false) {
    for (const grade of [1, 2, 3]) blueprints.forEach(bp => {
      const id = `${grade}-${bp.number}`;
      const pick = seeded(91873 + grade * 4219 + bp.number * 13007);
      const dist = practice
        ? Object.fromEntries(TYPES_LIST.map(type => [type, bp.dist[type] ?? 2]))
        : bp.dist;
      const schedule = buildExamSchedule(dist, pick);
      const questions = [];

      schedule.forEach(({ type, wave }, qIdx) => {
        const diff = effectiveDiff(grade, bp.level, wave);
        const generate = (practice && PRACTICE_GENERATORS[type]) || GENERATORS[type];
        let builtItem = null;
        for (let attempt = 0; attempt < 260; attempt++) {
          const raw = generate(grade, diff, wave, pick);
          if (!raw) continue;
          const fp = key([type, raw.prompt, raw.visual, raw.cue, raw.correct]);
          if (globalSeen.has(fp)) continue;
          globalSeen.add(fp);
          const options = shuffle([raw.correct, ...raw.wrong], pick);
          const { wrong, correct, ...content } = raw;
          const answer = options.indexOf(correct);
          if (type === 'attention' && content.prompt.startsWith('Yukarıdaki desen döndürüldüğünde')) {
            const turn = correct.tile.rot;
            const rotation = ['tam tur', 'çeyrek tur', 'yarım tur', 'üç çeyrek tur'][turn];
            content.prompt = `Yukarıdaki desen saat yönünde ${rotation} döndürülürse nasıl görünür?`;
          }
          builtItem = {
            ...content,
            ...(type === 'analogy' && content.visual?.a?.kind === 'object'
              ? clarifyObjectAnalogy(content, options, answer, objectAnalogySeen)
              : {}),
            options: separateSymbolOptions(options, answer),
            answer,
            type,
            pillar: TYPE_META[type].pillar,
            difficulty: diff,
            wave,
            id: `${id}-${qIdx + 1}`
          };
          break;
        }
        if (!builtItem) {
          throw new Error(`BİLSEM sorusu üretilemedi: ${id} #${qIdx + 1} (${type}, diff=${diff})`);
        }
        questions.push(builtItem);
      });

      const testedTypes = TYPES_LIST.filter(t => (dist[t] || 0) > 0);
      catalog.push({
        id,
        grade,
        number: bp.number,
        title: bp.title,
        tier: bp.tier,
        level: bp.level,
        minutes: bp.minutes,
        count: questions.length,
        focus: bp.focus,
        testedTypes,
        ...(practice ? { practice: true } : {})
      });
      questionsByExam.set(id, questions);
    });
  }
  buildCatalog(EXAM_BLUEPRINTS);
  buildCatalog(PRACTICE_BLUEPRINTS, true);
  catalog.sort((a, b) => a.grade - b.grade || a.number - b.number);

  const api = {
    PILLARS,
    TYPE_META,
    TYPES,
    TYPES_LIST,
    SHAPES,
    COLORS,
    PHOTO_NAMES,
    catalog,
    questionsFor: id => questionsByExam.get(id)
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BilsemBank = api;
})(globalThis);
