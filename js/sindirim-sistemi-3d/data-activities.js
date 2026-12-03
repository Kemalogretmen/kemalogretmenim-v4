// data-activities.js — 6 İnteraktif Konu Sonu Etkinliği + 3 Sanal Sindirim Laboratuvarı Deneyi

const ACTIVITIES_DATA = (() => {
  // Etkinlik 1: Fiziksel (F) mi Kimyasal (K) mı? (Görsel 4'teki 8 ifade + 2 pekiştirme ifadesi = 10 madde!)
  const ACTIVITY_1_FK = [
    {
      id: 'a',
      text: 'Ekmeğin ağızda çiğnenerek ufalanması',
      answer: 'F',
      explanation: 'Dişlerle çiğneme yoluyla besinin yalnızca parça boyutu küçülür; enzim kullanılmadığı için FİZİKSEL (mekanik) sindirimdir.',
    },
    {
      id: 'b',
      text: 'Tükürükteki amilazın nişasta sindirimini başlatması',
      answer: 'K',
      explanation: 'Amilaz, nişasta zincirlerini daha küçük parçalara ayırır. Bu bir kimyasal değişimdir.',
    },
    {
      id: 'c',
      text: 'Mide öz suyundaki enzimlerin proteinlere etki etmesi',
      answer: 'K',
      explanation: 'Mide öz suyundaki enzimler proteinlerin kimyasal bağlarını parçaladığı için KİMYASAL sindirimdir.',
    },
    {
      id: 'd',
      text: 'Mide kaslarının besinleri çalkalayıp bulamaç hâline getirmesi',
      answer: 'F',
      explanation: 'Mide kaslarının kasılıp gevşemesiyle yapılan ezme ve çalkalama işlemi FİZİKSEL sindirimdir.',
    },
    {
      id: 'e',
      text: 'Safra sıvısının yağları küçük yağ damlacıklarına ayırması',
      answer: 'F',
      explanation: 'Safra yağları damlacıklara dağıtır ve toplam yüzeylerini artırır. Yağ moleküllerinin yapısı aynı kaldığı için bu fiziksel bir değişimdir.',
    },
    {
      id: 'f',
      text: 'Yağların ince bağırsakta enzimlerle yapı taşlarına ayrılması',
      answer: 'K',
      explanation: 'Lipaz yağ moleküllerini daha küçük ürünlere ayırır. Bu bir kimyasal değişimdir.',
    },
    {
      id: 'g',
      text: 'Midenin kasılıp gevşeyerek besinleri karıştırması',
      answer: 'F',
      explanation: 'Kas hareketleriyle besinlerin karıştırılıp ufalanması FİZİKSEL (mekanik) sindirimdir.',
    },
    {
      id: 'h',
      text: 'İnce bağırsakta pankreas öz suyundaki enzimlerin besinlere etki etmesi',
      answer: 'K',
      explanation: 'Pankreas öz suyundaki enzimler karbonhidrat, protein ve yağların KİMYASAL sindirimini gerçekleştirir.',
    },
    {
      id: 'i',
      text: 'Etin dişlerle küçük parçalara ayrılması',
      answer: 'F',
      explanation: 'Yüzey alanını artırıp besini küçük parçalara ayırmak FİZİKSEL sindirimdir ve kimyasal sindirimi hızlandırır.',
    },
    {
      id: 'j',
      text: 'Besinlerin ince bağırsakta enzim ve su yardımıyla kana geçebilecek yapı taşlarına dönüştürülmesi',
      answer: 'K',
      explanation: 'Sindirim enzimleri ve su, besin moleküllerini daha küçük ve emilebilir ürünlere ayırır.',
    },
  ];

  // Etkinlik 2: Sindirim Kanalı Sıralaması (Görsel 5 üst)
  // 7 doğru organ + 2 şaşırtıcı yardımcı organ (Karaciğer, Pankreas) — kanalın parçası OLMADIKLARINI pekiştirir!
  const ACTIVITY_2_SEQUENCE = {
    correctOrder: ['agiz', 'yutak', 'yemek_borusu', 'mide', 'ince_bagirsak', 'kalin_bagirsak', 'anus'],
    pool: [
      { id: 'mide', label: 'Mide', icon: '🫃' },
      { id: 'kalin_bagirsak', label: 'Kalın bağırsak', icon: '💧' },
      { id: 'agiz', label: 'Ağız', icon: '👄' },
      { id: 'karaciger', label: 'Karaciğer', icon: '🫁', isTrap: true, trapNote: 'Karaciğer sindirime YARDIMCI organdır; besin karaciğerin içinden geçmez!' },
      { id: 'yemek_borusu', label: 'Yemek borusu', icon: '📏' },
      { id: 'anus', label: 'Anüs', icon: '🚪' },
      { id: 'yutak', label: 'Yutak', icon: '🗣️' },
      { id: 'pankreas', label: 'Pankreas', icon: '🧪', isTrap: true, trapNote: 'Pankreas sindirime YARDIMCI organdır; besin pankreasın içinden geçmez!' },
      { id: 'ince_bagirsak', label: 'İnce bağırsak', icon: '🧬' },
    ],
  };

  // Etkinlik 3 & 4: Numaralı Model (Görsel 6'daki 1-9 numaraları birebir!)
  // 1: Ağız, 2: Yemek borusu, 3: Karaciğer, 4: Pankreas, 5: Anüs, 6: Yutak, 7: Mide, 8: Kalın bağırsak, 9: İnce bağırsak
  const ACTIVITY_3_DIAGRAM = {
    pins: [
      { num: 1, id: 'agiz',           name: 'Ağız',           x: 156, y: 66,  side: 'left'  },
      { num: 6, id: 'yutak',          name: 'Yutak',          x: 173, y: 74,  side: 'right' },
      { num: 2, id: 'yemek_borusu',   name: 'Yemek borusu',   x: 175, y: 128, side: 'left'  },
      { num: 3, id: 'karaciger',      name: 'Karaciğer',      x: 150, y: 184, side: 'left'  },
      { num: 7, id: 'mide',           name: 'Mide',           x: 196, y: 196, side: 'right' },
      { num: 4, id: 'pankreas',       name: 'Pankreas',       x: 178, y: 214, side: 'left'  },
      { num: 8, id: 'kalin_bagirsak', name: 'Kalın bağırsak', x: 206, y: 244, side: 'right' },
      { num: 9, id: 'ince_bagirsak',  name: 'İnce bağırsak',  x: 176, y: 266, side: 'right' },
      { num: 5, id: 'anus',           name: 'Anüs',           x: 174, y: 318, side: 'left'  },
    ],
    questions: [
      { key: 'a', prompt: 'Kimyasal sindirimin gerçekleştiği organlar hangileridir?', answerNums: [1, 7, 9], hint: 'Ağız (1), Mide (7) ve İnce bağırsak (9).' },
      { key: 'b', prompt: 'Sindirime yardımcı organlar hangileridir?', answerNums: [3, 4], hint: 'Karaciğer (3) ve Pankreas (4).' },
      { key: 'c', prompt: 'Karbonhidrat, protein ve yağların kimyasal sindiriminde görevli salgıyı üreten organ hangisidir?', answerNums: [4], hint: 'Pankreas öz suyunu üreten Pankreas (4).' },
      { key: 'd', prompt: 'Proteinlerin kimyasal sindiriminin başladığı organ hangisidir?', answerNums: [7], hint: 'Mide (7).' },
      { key: 'e', prompt: 'Yağların fiziksel sindirimine yardımcı olan safrayı üreten organ hangisidir?', answerNums: [3], hint: 'Karaciğer (3).' },
      { key: 'f', prompt: 'Sindirimi tamamlanan besinlerin büyük bölümünün emildiği organ hangisidir?', answerNums: [9], hint: 'Villusları içeren İnce bağırsak (9).' },
      { key: 'g', prompt: 'Sindirim sonucu oluşan atıklardan suyun geri emildiği organ hangisidir?', answerNums: [8], hint: 'Kalın bağırsak (8).' },
      { key: 'h', prompt: 'Besinlerin bulamaç hâline getirilmesinde görevli organ hangisidir?', answerNums: [7], hint: 'Mide (7).' },
      { key: 'ı', prompt: 'Sindirim sonucu oluşan atıkların vücuttan uzaklaştırıldığı yapı hangisidir?', answerNums: [5], hint: 'Anüs (5).' },
      { key: 'i', prompt: 'Besinin ağızdan mideye taşınmasında görevli olan yapı ve organlar hangileridir?', answerNums: [6, 2], hint: 'Yutak (6) ve Yemek borusu (2).' },
    ],
  };

  // Etkinlik 4: 3'lü Organ Gruplandırma & Besin İçerikleri Sindirim Matrisi
  const ACTIVITY_4_GROUPING = {
    groups: [
      { id: 'digest', label: 'Sindirimin Gerçekleştiği Organlar', color: '#7c3aed' },
      { id: 'helper', label: 'Sindirime Yardımcı Organlar', color: '#059669' },
      { id: 'none',   label: 'Başlıca Görevi Taşıma, Su Emilimi veya Atık Çıkışı Olan Yapılar', color: '#db2777' },
    ],
    items: [
      { id: 'agiz', label: 'Ağız', group: 'digest' },
      { id: 'yutak', label: 'Yutak', group: 'none' },
      { id: 'yemek_borusu', label: 'Yemek borusu', group: 'none' },
      { id: 'mide', label: 'Mide', group: 'digest' },
      { id: 'karaciger', label: 'Karaciğer', group: 'helper' },
      { id: 'pankreas', label: 'Pankreas', group: 'helper' },
      { id: 'ince_bagirsak', label: 'İnce bağırsak', group: 'digest' },
      { id: 'kalin_bagirsak', label: 'Kalın bağırsak', group: 'none' },
      { id: 'anus', label: 'Anüs', group: 'none' },
    ],
    nutrientMatrix: [
      { nutrient: 'Karbonhidrat', start: 'Ağız', end: 'İnce bağırsak', optionsStart: ['Ağız', 'Mide', 'İnce bağırsak', 'Sindirilmez'], optionsEnd: ['Mide', 'İnce bağırsak', 'Kalın bağırsak', 'Sindirilmez'] },
      { nutrient: 'Protein', start: 'Mide', end: 'İnce bağırsak', optionsStart: ['Ağız', 'Mide', 'İnce bağırsak', 'Sindirilmez'], optionsEnd: ['Mide', 'İnce bağırsak', 'Kalın bağırsak', 'Sindirilmez'] },
      { nutrient: 'Yağ', start: 'Ağız ve mide (sınırlı)', end: 'İnce bağırsak', optionsStart: ['Ağız ve mide (sınırlı)', 'Mide ve kalın bağırsak', 'İnce bağırsak', 'Sindirilmez'], optionsEnd: ['Mide', 'İnce bağırsak', 'Kalın bağırsak', 'Sindirilmez'] },
      { nutrient: 'Su, Vitamin ve Mineral', start: 'Sindirilmez', end: 'Sindirilmez', optionsStart: ['Ağız', 'Mide', 'İnce bağırsak', 'Sindirilmez'], optionsEnd: ['Mide', 'İnce bağırsak', 'Kalın bağırsak', 'Sindirilmez'] },
    ],
  };

  // Etkinlik 5: Fabrika Benzetimi + Villus Emilim Yüzeyi Karşılaştırma
  const ACTIVITY_5_ANALOGY = [
    { organ: 'Ağız', correct: 'Giriş ve parçalama ünitesi', hint: 'Besinler ilk olarak buraya girer ve dişlerle parçalanır.' },
    { organ: 'Yutak ve Yemek Borusu', correct: 'Taşıma bandı', hint: 'Sindirim olmadan besinleri mideye iletir.' },
    { organ: 'Mide', correct: 'Karıştırma ve asit tankı', hint: 'Kaslarla çalkalar, mide öz suyu (asit + enzim) ile proteinleri parçalar.' },
    { organ: 'İnce Bağırsak', correct: 'Rafineri (arıtma) ve dağıtım merkezi', hint: 'Sindirimin büyük bölümü tamamlanır. Villuslar emilim yüzeyini artırır.' },
    { organ: 'Kalın Bağırsak', correct: 'Geri kazanım ve atık hazırlama', hint: 'Atıklardaki su ve mineralleri geri kazanır, kalan posayı dışkı hâline getirir.' },
  ];

  // Etkinlik 6: 4 Bölmeli Sindirim Sıvısı Deneyi (Görsel 7 birebir!) + 2 İnteraktif Sanal Laboratuvar Deneyi
  const ACTIVITY_6_LAB = {
    trayExperiment: {
      intro: 'Bu sanal deneyde mide öz suyu pepsinle, tükürük amilazla temsil edilir. Artı işareti (+) seçilen enzimin besine etki ettiğini gösterir.',
      compartments: [
        { num: 'I',   mide: '-', tukuruk: '-', pankreas: '+', answer: 'Yağ',          visualColor: '#facc15', note: 'Bu deneyde I. bölmeye yalnızca pankreas öz suyundaki lipaz etki eder. Bu nedenle besin yağdır.' },
        { num: 'II',  mide: '-', tukuruk: '+', pankreas: '+', answer: 'Karbonhidrat', visualColor: '#fde68a', note: 'Tükürük (+) ve pankreas öz suyu (+) etki ettiği için II numaralı besin KARBONHİDRATTIR.' },
        { num: 'III', mide: '+', tukuruk: '-', pankreas: '+', answer: 'Protein',      visualColor: '#fca5a5', note: 'Mide öz suyu (+) ve pankreas öz suyu (+) etki ettiği için III numaralı besin PROTEİNDİR.' },
        { num: 'IV',  mide: '-', tukuruk: '+', pankreas: '+', answer: 'Karbonhidrat', visualColor: '#d8b4fe', note: 'Tükürük (+) ve pankreas öz suyu (+) etki ettiği için IV numaralı besin de KARBONHİDRATTIR.' },
      ],
      choices: ['Karbonhidrat', 'Protein', 'Yağ', 'Su ve Mineral'],
    },
  };

  return {
    ACTIVITY_1_FK,
    ACTIVITY_2_SEQUENCE,
    ACTIVITY_3_DIAGRAM,
    ACTIVITY_4_GROUPING,
    ACTIVITY_5_ANALOGY,
    ACTIVITY_6_LAB,
  };
})();
