/* Veli karnesi için ölçme-değerlendirme analizleri (saf fonksiyonlar, tarayıcı ve Node). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KemalVeliAnaliz = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const mean = list => { const v = list.filter(num); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const round1 = v => num(v) ? Math.round(v * 10) / 10 : null;
  const clamp = v => Math.max(0, Math.min(100, v));

  // Başarı düzeyi bantları (ilkokul/ortaokul ölçme-değerlendirme uygulamalarındaki dörtlü ölçek).
  const LEVELS = [
    { min: 85, key: 'cok-iyi', label: 'Çok iyi' },
    { min: 70, key: 'iyi', label: 'İyi' },
    { min: 50, key: 'orta', label: 'Orta' },
    { min: -1, key: 'gelistirilmeli', label: 'Geliştirilmeli' }
  ];
  function level(p) { return num(p) ? LEVELS.find(l => p >= l.min) : null; }

  // En küçük kareler eğimi: sınav başına ortalama puan değişimi.
  function slope(values) {
    const pts = values.map((v, i) => [i, v]).filter(([, v]) => num(v));
    if (pts.length < 2) return null;
    const mx = mean(pts.map(p => p[0])), my = mean(pts.map(p => p[1]));
    const den = pts.reduce((s, [x]) => s + (x - mx) ** 2, 0);
    return den ? pts.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / den : 0;
  }
  function stdev(values) {
    const v = values.filter(num); if (v.length < 2) return null;
    const m = mean(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1));
  }

  function chrono(exams) {
    return (Array.isArray(exams) ? exams : []).filter(e => num(e?.total?.percent))
      .slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }

  // Farklı türdeki sınavlar (genel deneme, yazılı, BİLSEM…) aynı çizgide karşılaştırılmaz:
  // birden çok tür varsa eğilim ve özet en çok sınavı olan türden (eşitlikte genel deneme) hesaplanır.
  const CATEGORY_NAMES = { general: 'genel deneme', subject: 'ders bazlı değerlendirme', bilsem: 'BİLSEM denemesi', individual: 'bireysel deneme', other: 'diğer sınav' };
  const CATEGORY_ORDER = ['general', 'subject', 'bilsem', 'individual', 'other'];
  function primaryExams(exams) {
    const list = chrono(exams);
    const groups = new Map();
    list.forEach(e => { const k = CATEGORY_NAMES[e.category] ? e.category : ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); });
    if (groups.size < 2 || groups.has('')) return { list, category: null, partial: false };
    const [category, chosen] = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || CATEGORY_ORDER.indexOf(a[0]) - CATEGORY_ORDER.indexOf(b[0]))[0];
    if (chosen.length < 2) return { list, category: null, partial: false };
    return { list: chosen, category, label: CATEGORY_NAMES[category], partial: true };
  }

  function summary(exams) {
    const list = chrono(exams);
    const scores = list.map(e => e.total.percent);
    const last = list.at(-1), prev = list.at(-2);
    const diffs = list.filter(e => num(e.class_average)).map(e => e.total.percent - e.class_average);
    const ranks = list.filter(e => num(e.rank) && num(e.participant_count) && e.participant_count > 0);
    const lastRank = ranks.at(-1);
    const sd = stdev(scores);
    return {
      count: list.length,
      mean: round1(mean(scores)),
      last: last ? last.total.percent : null,
      lastName: last?.name || '',
      delta: last && prev ? round1(last.total.percent - prev.total.percent) : null,
      best: list.length ? list.reduce((a, b) => (b.total.percent > a.total.percent ? b : a)) : null,
      worst: list.length ? list.reduce((a, b) => (b.total.percent < a.total.percent ? b : a)) : null,
      classMean: round1(mean(list.map(e => e.class_average))),
      vsClass: diffs.length ? round1(mean(diffs)) : null,
      slope: round1(slope(scores)),
      stdev: round1(sd),
      consistency: sd === null ? null : sd <= 6 ? 'Çok istikrarlı' : sd <= 12 ? 'İstikrarlı' : 'Dalgalı',
      topPercent: lastRank ? Math.max(1, Math.round((lastRank.rank / lastRank.participant_count) * 100)) : null,
      first: list[0]?.date || '', lastDate: last?.date || ''
    };
  }

  function subjects(exams) {
    const list = chrono(exams);
    const map = new Map();
    list.forEach((e, index) => {
      Object.entries(e.subjects || {}).forEach(([name, v]) => {
        if (!num(v?.percent)) return;
        if (!map.has(name)) map.set(name, { name, points: [], classPoints: [] });
        const s = map.get(name);
        s.points.push({ index, date: e.date, exam: e.name, value: v.percent });
        if (num(v.class_average)) s.classPoints.push(v.class_average);
      });
    });
    return [...map.values()].map(s => {
      const values = s.points.map(p => p.value);
      const m = mean(values), cm = mean(s.classPoints);
      return { name: s.name, points: s.points, count: values.length, mean: round1(m), last: values.at(-1),
        classMean: round1(cm), vsClass: num(cm) ? round1(m - cm) : null, slope: round1(slope(values)), level: level(m) };
    }).sort((a, b) => b.mean - a.mean);
  }

  function strengths(subjectList, overallMean) {
    const ref = num(overallMean) ? overallMean : mean(subjectList.map(s => s.mean));
    const strong = subjectList.filter(s => s.mean >= 70 && (s.mean >= ref + 3 || s.mean >= 85 || (num(s.vsClass) && s.vsClass >= 5))).slice(0, 3);
    const growth = subjectList.slice().reverse().filter(s => !strong.includes(s) && (s.mean < 60 || s.mean <= ref - 5 || (num(s.vsClass) && s.vsClass <= -5))).slice(0, 3);
    return { strong, growth };
  }

  function answers(exams) {
    const list = chrono(exams).filter(e => ['d', 'y', 'b'].every(k => num(e.total?.[k])));
    if (!list.length) return null;
    const t = list.reduce((s, e) => ({ d: s.d + e.total.d, y: s.y + e.total.y, b: s.b + e.total.b }), { d: 0, y: 0, b: 0 });
    const all = t.d + t.y + t.b, answered = t.d + t.y;
    return { exams: list.map(e => ({ name: e.name, date: e.date, d: e.total.d, y: e.total.y, b: e.total.b })), ...t, total: all,
      accuracy: answered ? round1((t.d / answered) * 100) : null, blankRate: all ? round1((t.b / all) * 100) : null };
  }

  function attendance(a) {
    if (!a) return null;
    const keys = ['present', 'late', 'excused', 'sick', 'absent'];
    const total = keys.reduce((s, k) => s + (Number(a[k]) || 0), 0);
    if (!total) return { total: 0 };
    return { total, rate: round1(((Number(a.present || 0) + Number(a.late || 0)) * 100) / total), counts: Object.fromEntries(keys.map(k => [k, Number(a[k]) || 0])) };
  }

  const fmt = v => String(Math.abs(round1(v))).replace('.', ',');
  function insights({ sum, subjectList, split, ans, att, books }) {
    const out = [];
    if (sum.count >= 3 && num(sum.slope)) {
      if (sum.slope >= 1.5) out.push({ tone: 'good', text: `Son ${sum.count} sınavda yükseliş eğilimi var: her sınavda ortalama ${fmt(sum.slope)} puan artış.` });
      else if (sum.slope <= -1.5) out.push({ tone: 'warn', text: `Son ${sum.count} sınavda düşüş eğilimi var (sınav başına ortalama ${fmt(sum.slope)} puan). Nedenlerini birlikte konuşmak faydalı olabilir.` });
      else out.push({ tone: 'info', text: `Başarısı son ${sum.count} sınavda ${sum.consistency === 'Dalgalı' ? 'dalgalı ama genel olarak dengede' : 'istikrarlı'} seyrediyor.` });
    } else if (num(sum.delta)) {
      out.push({ tone: sum.delta >= 0 ? 'good' : 'warn', text: `Son sınavda bir öncekine göre ${fmt(sum.delta)} puan ${sum.delta >= 0 ? 'yükseldi' : 'geriledi'}.` });
    }
    if (num(sum.vsClass)) {
      if (sum.vsClass >= 3) out.push({ tone: 'good', text: `Sınavlarda sınıf ortalamasının ortalama ${fmt(sum.vsClass)} puan üzerinde.` });
      else if (sum.vsClass <= -3) out.push({ tone: 'warn', text: `Sınavlarda sınıf ortalamasının ortalama ${fmt(sum.vsClass)} puan altında.` });
      else out.push({ tone: 'info', text: 'Sonuçları sınıf ortalamasıyla aynı düzeyde.' });
    }
    if (split.strong[0]) out.push({ tone: 'good', text: `En güçlü olduğu ders ${split.strong[0].name} (ortalama %${fmt(split.strong[0].mean)}).` });
    if (split.growth[0]) out.push({ tone: 'warn', text: `${split.growth[0].name} dersinde desteğe ihtiyacı var (ortalama %${fmt(split.growth[0].mean)}).` });
    const rising = subjectList.filter(s => s.count >= 3 && s.slope >= 3).sort((a, b) => b.slope - a.slope)[0];
    if (rising) out.push({ tone: 'good', text: `${rising.name} dersinde belirgin ilerleme var.` });
    if (ans && ans.total >= 20) {
      if (ans.blankRate >= 15) out.push({ tone: 'warn', text: `Soruların %${fmt(ans.blankRate)} kadarını boş bırakıyor. Süreyi yönetme ve her soruyu deneme alışkanlığı kazanması önemli.` });
      else if (num(ans.accuracy) && ans.accuracy < 70 && ans.y > ans.b) out.push({ tone: 'warn', text: `Cevapladığı soruların %${fmt(100 - ans.accuracy)} kadarı yanlış. Soruyu dikkatli okuma ve işlemi kontrol etme üzerine çalışılabilir.` });
      else if (num(ans.accuracy) && ans.accuracy >= 85) out.push({ tone: 'good', text: `Cevapladığı soruların %${fmt(ans.accuracy)} kadarı doğru; dikkatli çalışıyor.` });
    }
    if (att && att.total >= 10) {
      if (att.rate < 90) out.push({ tone: 'warn', text: `Devam oranı %${fmt(att.rate)}. Düzenli devam başarıyı doğrudan etkiler.` });
      else if (att.rate >= 97) out.push({ tone: 'good', text: `Devamı çok düzenli (%${fmt(att.rate)}).` });
    }
    if (Array.isArray(books) && books.length >= 2) out.push({ tone: 'good', text: `${books.length} kitap değerlendirmesine katıldı; okuma alışkanlığı gelişiyor.` });
    return out.slice(0, 6);
  }

  // Evde destek önerileri (gelişime açık derslere göre).
  const TIPS = [
    [/türkçe|okuma/i, 'Her gün 20 dakika birlikte kitap okuyun; okuduğunu kendi cümleleriyle anlatmasını isteyin.'],
    [/matematik/i, 'Alışveriş, saat ve ölçme gibi günlük durumları küçük problemlere dönüştürün; işlemlerin sağlamasını yaptırın.'],
    [/fen|hayat bilgisi/i, 'Çevresindeki olayları gözlemlemesini ve "neden?" sorusunu sormasını destekleyin; basit deneyler yapın.'],
    [/sosyal|tarih|coğrafya/i, 'Harita, belgesel ve müze gezileriyle konuları günlük yaşamla ilişkilendirin.'],
    [/ingilizce|yabancı/i, 'Kısa şarkılar, resimli kelime kartları ve çizgi filmlerle her gün birkaç yeni kelime tekrar edin.']
  ];
  function tips(growth) {
    const seen = new Set();
    return growth.map(s => { const hit = TIPS.find(([re]) => re.test(String(s.name).toLocaleLowerCase('tr'))); return hit && !seen.has(hit[1]) ? (seen.add(hit[1]), { subject: s.name, text: hit[1] }) : null; }).filter(Boolean);
  }

  /* ---------- Kişisel dönüt: öğrenciye ve veliye ayrı mesaj ---------- */
  // Aynı öğrenci için rapor her açılışta aynı metni üretsin diye rastgele değil, isimden türetilen sabit seçim.
  function seedOf(text) { let h = 7; for (const ch of String(text || '')) h = (h * 31 + ch.codePointAt(0)) % 100003; return h; }
  const pick = (list, seed, salt = 0) => list[(seed + salt * 7) % list.length];
  const cap = t => t ? t.charAt(0).toLocaleUpperCase('tr') + t.slice(1) : t;
  const joinNames = names => names.length > 1 ? `${names.slice(0, -1).join(', ')} ve ${names.at(-1)}` : (names[0] || '');

  function firstName(full) {
    const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '';
    return parts.length >= 3 ? parts.slice(0, -1).join(' ') : parts[0];
  }

  function trendOf(sum) {
    if (sum.count >= 3 && num(sum.slope)) return sum.slope >= 1.5 ? 'up' : sum.slope <= -1.5 ? 'down' : 'flat';
    if (sum.count === 2 && num(sum.delta)) return sum.delta >= 3 ? 'up' : sum.delta <= -3 ? 'down' : 'flat';
    return 'flat';
  }

  // Öğrencinin kendi yapabileceği somut çalışmalar.
  const STUDENT_TIPS = [
    [/türkçe|okuma/, 'her gün en az 20 dakika kitap okumayı ve okuduğun bölümü birine iki üç cümleyle anlatmayı'],
    [/matematik/, 'her gün 10–15 soru çözmeyi, yanlış yaptığın soruları bir deftere yazıp birkaç gün sonra yeniden çözmeyi'],
    [/fen|hayat bilgisi/, 'konuyu okuduktan sonra kısa bir özet çıkarmayı ve anahtar kavramları kendi cümlelerinle açıklamayı'],
    [/sosyal|tarih|coğrafya|inkılap/, 'konuları harita ve zaman çizelgesiyle çalışmayı, önemli kavramları küçük kartlara yazmayı'],
    [/ingilizce|yabancı|almanca/, 'her gün 5 yeni kelimeyi cümle içinde kullanmayı ve kısa metinleri sesli okumayı'],
    [/din|değerler/, 'konuları kısa notlarla özetlemeyi ve öğrendiklerini günlük hayattan örneklerle ilişkilendirmeyi']
  ];
  const studentTip = name => (STUDENT_TIPS.find(([re]) => re.test(String(name).toLocaleLowerCase('tr'))) || [null, 'bu dersin konularını her gün kısa sürelerle tekrar etmeyi ve takıldığın yerleri öğretmenine sormayı'])[1];

  const OPEN = {
    'cok-iyi': {
      up: S => [`${S} ile çok iyi düzeydesin ve sonuçların sınavdan sınava yükseliyor. Bu başarı tesadüf değil, düzenli emeğinin sonucu. Seni içtenlikle tebrik ediyorum!`, `Harika bir dönem geçiriyorsun: ${S} ve her sınavda biraz daha yukarı çıkıyorsun. Emeğinin karşılığını alıyorsun, tebrikler!`],
      flat: S => [`${S} ile çok iyi düzeydesin ve bu başarını sınavdan sınava koruyorsun. Seni içtenlikle tebrik ediyorum!`, `Tebrikler! ${S} ile çok iyi bir düzeyde ve istikrarlı bir çizgidesin.`],
      down: S => [`${S} ile hâlâ çok iyi düzeydesin, tebrik ederim. Son sınavlarda küçük bir düşüş var; bunu bir uyarı olarak görüp eski temponu kolayca yakalayabilirsin.`]
    },
    iyi: {
      up: S => [`${S} ve sonuçların yükseliyor; doğru yoldasın, tebrikler! Bu tempoyla "çok iyi" düzeyine ulaşman çok yakın.`, `Sonuçların her sınavda biraz daha iyileşiyor; ${S} ile iyi düzeydesin. Bu çıkışı sürdürmen için sana güveniyorum.`],
      flat: S => [`${S} ile iyi bir düzeydesin. Temelin sağlam; biraz daha düzenli tekrarla bir üst basamağa çıkabilirsin.`, `İyi bir yoldasın: ${S}. Şimdi küçük eksiklerini tamamlayarak "çok iyi" düzeyine çıkma zamanı.`],
      down: S => [`${S} ile iyi düzeydesin ama son sınavlarda bir düşüş var. Bunu birlikte toparlayabiliriz; önce eksik kalan konuları belirleyelim.`]
    },
    orta: {
      up: S => [`Son sınavlarda yükselişe geçtin, bu çok sevindirici! ${S}; bu çıkışı sürdürürsen kısa sürede iyi düzeye ulaşabilirsin.`],
      flat: S => [`${S}. Bildiğin çok şey var ama henüz gerçek potansiyelini sınavlara tam yansıtamıyorsun. Küçük ama düzenli adımlarla bunu değiştirebilirsin.`, `${S}. Temelin var; şimdi düzenli çalışmayla bu sonucu bir üst düzeye taşıyabilirsin.`],
      down: S => [`${S} ve son sınavlarda bir düşüş var. Bunu açıkça söylemem gerekiyor, ama bilmeni isterim ki bu durum değiştirilebilir ve sana bu konuda yardım etmeye hazırım.`]
    },
    gelistirilmeli: {
      up: S => [`Son sınavlarda ilerleme kaydettin; bu, çalışınca başarabildiğinin kanıtı. ${S}; yolun başındayız ama doğru yöne gidiyorsun.`],
      flat: S => [`${S} ve bu, şu an olması gereken düzeyin gerisinde. Bu senin yapamayacağın anlamına gelmiyor; eksik kalan temel konuları adım adım birlikte tamamlayacağız.`],
      down: S => [`${S} ve son sınavlarda düşüş var. Bu tabloyu birlikte değiştirebiliriz; önce küçük ve ulaşılabilir hedefler koyalım.`]
    }
  };
  const CLOSE = {
    'cok-iyi': ['Seninle gurur duyuyorum!', 'Böyle devam et, seninle gurur duyuyorum!'],
    iyi: ['Sana güveniyorum, başarabilirsin!', 'Daha iyisini yapabileceğine inanıyorum!'],
    orta: ['Başarabileceğine inanıyorum; her gün küçük bir adım yeter.', 'Sana güveniyorum, birlikte başaracağız!'],
    gelistirilmeli: ['Yanındayım; birlikte başaracağız.', 'Her gün küçük bir adım at, gerisi gelecek. Sana güveniyorum!']
  };

  function studentFeedback(R, name, seed, trend) {
    const s = R.sum, lv = R.level;
    const S = s.count > 1 ? `ortalaman %${fmt(s.mean)}` : `sınav sonucun %${fmt(s.mean)}`;
    const paragraphs = [cap(pick(OPEN[lv.key][trend](S), seed))];
    if (num(s.vsClass) && s.vsClass >= 3) paragraphs[0] += ` Sınıf ortalamasının da üzerindesin.`;

    const strong = R.split.strong.map(x => x.name);
    const growthNames = R.split.growth.map(x => x.name);
    const rising = R.subjects.filter(x => x.count >= 3 && x.slope >= 3 && !strong.includes(x.name) && !growthNames.includes(x.name)).sort((a, b) => b.slope - a.slope)[0];
    const praise = [];
    if (strong.length) praise.push(`${joinNames(R.split.strong.map(x => `${x.name} (%${fmt(x.mean)})`))} ${strong.length > 1 ? 'derslerinde' : 'dersinde'} gerçekten güçlüsün. Bu ${strong.length > 1 ? 'derslerde' : 'derste'} kullandığın çalışma yöntemini diğer derslere de taşıyabilirsin.`);
    if (rising) praise.push(`${rising.name} dersindeki ilerlemen de çok güzel; emeğinin karşılığını görmeye başladın.`);
    if (praise.length) paragraphs.push(praise.join(' '));

    const growth = R.split.growth.slice(0, 2);
    if (growth.length) {
      const g = growth[0];
      let t = g.count >= 3 && g.slope >= 3
        ? `${g.name} dersinde ilerleme başladı, bu çok güzel; ama bu dersteki ortalaman (%${fmt(g.mean)}) hâlâ en çok emek isteyen yer. Bu çıkışı sürdürmek için`
        : `Şimdi en çok odaklanman gereken ders ${g.name} (%${fmt(g.mean)}). Bunun için`;
      t += ` ${studentTip(g.name)} alışkanlık haline getir.`;
      if (growth[1]) t += ` ${growth[1].name} dersinde de ${studentTip(growth[1].name)} deneyebilirsin.`;
      paragraphs.push(t);
    }

    const habits = [];
    const a = R.answers;
    if (a && a.total >= 20) {
      if (a.blankRate >= 15) habits.push(`Sınavlarda soruların yaklaşık %${fmt(a.blankRate)} kadarını boş bırakıyorsun. Önce bildiğin soruları çöz, sonra kalanlara dön; her soruyu en az bir kez okuyup düşünmeden geçme.`);
      else if (num(a.accuracy) && a.accuracy < 70) habits.push('Cevapladığın soruların bir kısmında acele ve dikkat hataları olabilir. Soruyu okurken önemli kelimelerin altını çiz, işlemini bitirince bir kez kontrol et.');
      else if (num(a.accuracy) && a.accuracy >= 85) habits.push(`Cevapladığın soruların %${fmt(a.accuracy)} kadarı doğru; dikkatli çalışman çok değerli.`);
    }
    if (R.attendance && R.attendance.total >= 10 && R.attendance.rate < 90) habits.push('Okula düzenli gelmen, derste öğrendiklerini pekiştirmenin en kolay yolu; kaçırdığın derslerin konularını mutlaka tamamla.');
    if (Array.isArray(R.books) && R.books.length >= 2) habits.push(`${R.books.length} kitap değerlendirmesine katıldın${num(R.bookMean) && R.bookMean >= 70 ? ' ve çok güzel sonuçlar aldın' : ''}; okumayı sürdür, okumak her derste işine yarar.`);
    if (habits.length) paragraphs.push(habits.join(' '));

    let goal;
    if (lv.key === 'cok-iyi') {
      const low = R.subjects.slice().reverse().find(x => x.mean < 85);
      goal = low ? `Bu düzeyini korumak ve ${low.name} dersini de %85'in üzerine taşımak.` : 'Bu düzeyini korumak ve yeni konularda kendini zorlamaya devam etmek.';
    } else {
      const base = Math.max(num(s.last) ? s.last : 0, num(s.mean) ? s.mean : 0);
      const target = Math.min(100, Math.ceil((base + 5) / 5) * 5);
      goal = `Bir sonraki sınavda %${target} ve üzeri. Bu hedef ulaşılabilir; her gün düzenli olarak biraz çalışman yeterli.`;
    }
    return { greeting: name ? `Sevgili ${name},` : 'Sevgili öğrencim,', paragraphs, goal, closing: pick(CLOSE[lv.key], seed, 1) };
  }

  const APPROACH = {
    'cok-iyi': 'Bu başarıyı notla değil emekle ilişkilendirerek takdir edin ("Çok çalıştın ve karşılığını aldın" gibi). Mükemmel olma baskısından kaçının; bir sınavdaki küçük düşüş doğaldır. Merakını besleyen kitaplar, projeler ve yeni ilgi alanlarıyla gelişimini destekleyebilirsiniz.',
    iyi: 'Çabasını görünür biçimde takdir edin ve hedefleri onunla birlikte belirleyin. "Neden daha yüksek değil?" yerine "Bir sonraki adımda neyi geliştirebiliriz?" diye sormak motivasyonunu korur.',
    orta: 'Sonuçlar üzerinde baskı kurmak yerine çalışma alışkanlığına odaklanın. Başkalarıyla kıyaslamaktan kaçının; kendi önceki sonuçlarına göre ilerlemesini birlikte izleyin ve her küçük başarıyı fark edip söyleyin.',
    gelistirilmeli: 'Bu dönemde en önemli şey özgüvenini korumak. Eleştiri ve kıyaslama yerine sakin ve destekleyici bir dil kullanın; "Birlikte halledeceğiz" mesajı çok etkilidir. Küçük, ulaşılabilir hedefler koyun ve her ilerlemeyi takdir edin.'
  };

  function parentFeedback(R, name, seed, trend) {
    const s = R.sum, lv = R.level;
    const who = 'Çocuğunuzun';
    let overview = s.count > 1
      ? `${who} ${s.count} sınavdaki genel başarı ortalaması %${fmt(s.mean)} ve bu "${lv.label}" düzeyine karşılık geliyor.`
      : `${who} paylaşılan sınavdaki başarısı %${fmt(s.mean)} ve bu "${lv.label}" düzeyine karşılık geliyor.`;
    if (s.count >= 2) {
      if (trend === 'up') overview += num(s.slope) && s.count >= 3 ? ` Sonuçlar sınavdan sınava yükseliyor (sınav başına ortalama ${fmt(s.slope)} puan).` : ' Son sınavda belirgin bir yükseliş var.';
      else if (trend === 'down') overview += num(s.slope) && s.count >= 3 ? ` Son sınavlarda düşüş eğilimi görülüyor (sınav başına ortalama ${fmt(s.slope)} puan).` : ' Son sınavda bir gerileme görülüyor.';
      else overview += ` Sonuçlar ${s.consistency === 'Dalgalı' ? 'dalgalı ama genel olarak dengeli' : 'istikrarlı'} bir seyir izliyor.`;
    }
    if (num(s.vsClass)) overview += s.vsClass >= 3 ? ` Sonuçları sınıf ortalamasının yaklaşık ${fmt(s.vsClass)} puan üzerinde.` : s.vsClass <= -3 ? ` Sonuçları sınıf ortalamasının yaklaşık ${fmt(s.vsClass)} puan altında.` : ' Sonuçları sınıf ortalamasıyla aynı düzeyde.';
    const strong = R.split.strong.map(x => x.name), growth = R.split.growth.slice(0, 2).map(x => x.name);
    if (strong.length || growth.length) overview += `${strong.length ? ` ${joinNames(strong)} ${strong.length > 1 ? 'derslerinde' : 'dersinde'} güçlü;` : ''}${growth.length ? ` ${joinNames(growth)} ${growth.length > 1 ? 'derslerinde' : 'dersinde'} desteğe ihtiyacı var.` : ''}`.replace(/;$/, '.');

    let approach = APPROACH[lv.key];
    if (trend === 'down' && lv.key === 'cok-iyi') approach += ' Son sınavlardaki hafif düşüşü büyütmeden, sakin bir sohbette yorgunluk ya da zorlandığı bir konu olup olmadığını konuşabilirsiniz.';
    else if (trend === 'down') approach += ' Son sınavlardaki düşüşün nedenini suçlamadan, sakin bir sohbetle anlamaya çalışın: uyku düzeni, ekran süresi, arkadaş ilişkileri ya da anlamakta zorlandığı bir konu etkili olabilir.';
    else if (trend === 'up' && s.count >= 2) approach += ' Son dönemdeki yükselişi onunla konuşun ve nelerin işe yaradığını fark etmesine yardım edin; bu, çalışma alışkanlığını kalıcı hale getirir.';

    const minutes = lv.key === 'cok-iyi' || lv.key === 'iyi' ? '40–60' : '30–40';
    const plan = [`Her gün aynı saatte, sessiz ve ekransız bir ortamda ${minutes} dakikalık çalışma zamanı ayırın; 20–25 dakikalık bölümler arasında kısa molalar verin.`,
      'O gün okulda işlenen dersleri aynı akşam kısaca tekrar etmesini sağlayın; düzenli tekrar, unutmayı büyük ölçüde azaltır.'];
    R.split.growth.slice(0, 2).forEach(g => plan.push(`${g.name}: haftada en az 3 gün 20 dakikalık ek çalışma planlayın ve yanlış yaptığı soruları birlikte gözden geçirin.`));
    const a = R.answers;
    if (a && a.total >= 20 && a.blankRate >= 15) plan.push('Evde süre tutarak kısa denemeler çözmesi, sınavda zamanı yönetmesine ve soru boş bırakmamasına yardımcı olur.');
    else if (a && a.total >= 20 && num(a.accuracy) && a.accuracy < 70) plan.push('Çözdüğü soruları bitirdikten sonra kontrol etme alışkanlığını destekleyin; acele etmemesini hatırlatın.');
    if (R.attendance && R.attendance.total >= 10 && R.attendance.rate < 90) plan.push('Okula düzenli devamına özen gösterin; kaçırılan dersler zamanla konu eksiklerine dönüşür.');
    plan.push(Array.isArray(R.books) && R.books.length ? 'Günlük 20 dakikalık okuma alışkanlığını sürdürün; mümkünse ailece okuma saati yapın.' : 'Her gün 20 dakika kitap okuma alışkanlığı edinmesine yardım edin; mümkünse ailece okuma saati yapın.');
    if (lv.key === 'gelistirilmeli' || lv.key === 'orta' || trend === 'down') plan.push('Düzenli uyku ve sınırlı ekran süresi dikkati doğrudan etkiler; yatmadan önceki bir saati ekransız geçirmeye çalışın.');
    if ((lv.key === 'cok-iyi' || lv.key === 'iyi') && strong[0]) plan.push(`${strong[0]} dersindeki ilgisini kitap, belgesel ya da küçük proje çalışmalarıyla zenginleştirebilirsiniz.`);
    plan.push('Hafta sonu 20–30 dakika ayırıp haftayı birlikte değerlendirin ve gelecek haftanın planını onunla hazırlayın.');

    const closing = lv.key === 'gelistirilmeli' || (trend === 'down' && lv.key === 'orta')
      ? 'Durumu birlikte değerlendirip ortak bir plan yapmak için kısa bir görüşme planlamamız faydalı olur. Ev ile okul arasındaki iş birliği bu süreçte çok belirleyicidir.'
      : trend === 'down' ? 'Son sınavlardaki gidişatı birlikte yakından takip edelim; gerekli görürseniz kısa bir görüşme planlayabiliriz.'
      : pick(['Gelişimini birlikte izlemeye devam edelim. Merak ettiğiniz her konuda benimle iletişime geçebilirsiniz.', 'Desteğiniz için teşekkür ederim. Gelişimini birlikte izlemeye devam edelim; aklınıza takılan her konuda benimle iletişime geçebilirsiniz.'], seed, 2);
    return { greeting: 'Sayın Veli,', paragraphs: [overview, approach], plan: plan.slice(0, 7), closing };
  }

  function feedback(R, studentName) {
    if (!R || !R.sum || !R.sum.count || !R.level) return null;
    const name = firstName(studentName);
    const seed = seedOf(`${studentName}|${R.sum.count}`);
    const trend = trendOf(R.sum);
    return { level: R.level, trend, student: studentFeedback(R, name, seed, trend), parent: parentFeedback(R, name, seed, trend) };
  }

  function analyse(data) {
    const exams = Array.isArray(data?.exams) ? data.exams : [];
    const main = primaryExams(exams);
    const sum = summary(main.list);
    const subjectList = subjects(exams);
    const split = strengths(subjectList, sum.mean);
    const ans = answers(exams);
    const att = attendance(data?.attendance);
    const books = Array.isArray(data?.books) ? data.books : null;
    return { sum, trendExams: main.list, trendLabel: main.partial ? main.label : '', subjects: subjectList, split, answers: ans, attendance: att, books,
      bookMean: books && books.length ? round1(mean(books.map(b => b.percent))) : null,
      insights: insights({ sum, subjectList, split, ans, att, books }), tips: tips(split.growth), level: level(sum.mean) };
  }

  return { analyse, feedback, firstName, primaryExams, CATEGORY_NAMES, summary, subjects, strengths, answers, attendance, insights, level, slope, stdev, chrono, LEVELS, clamp };
});
