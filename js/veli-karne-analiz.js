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

  function analyse(data) {
    const exams = Array.isArray(data?.exams) ? data.exams : [];
    const sum = summary(exams);
    const subjectList = subjects(exams);
    const split = strengths(subjectList, sum.mean);
    const ans = answers(exams);
    const att = attendance(data?.attendance);
    const books = Array.isArray(data?.books) ? data.books : null;
    return { sum, subjects: subjectList, split, answers: ans, attendance: att, books,
      bookMean: books && books.length ? round1(mean(books.map(b => b.percent))) : null,
      insights: insights({ sum, subjectList, split, ans, att, books }), tips: tips(split.growth), level: level(sum.mean) };
  }

  return { analyse, summary, subjects, strengths, answers, attendance, insights, level, slope, stdev, chrono, LEVELS, clamp };
});
