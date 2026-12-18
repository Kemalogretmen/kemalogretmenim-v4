/* Kemal Öğretmenim - Sesli okuma akıcılığı ölçümü (hesaplama)
 * Öğretmen öğrenciyi dinler, yanlış okunan kelimelere dokunur. Mikrofon ve ses kaydı
 * kullanılmaz; sonuçlar yalnızca öğretmenin cihazında saklanır.
 * Düzeyler: kelime tanıma yüzdesine göre bağımsız (%99+), öğretim (%90-98),
 * endişe (%89 ve altı) ayrımı (Türkiye'de yaygın kullanılan okuma düzeyi ölçütü).
 * Prozodi: dört boyutlu akıcılık ölçeği (ifade ve ses, gruplama, akıcılık, hız), her biri 1-4.
 */
(function(root) {
  'use strict';

  var PROSODY = [
    { id: 'ifade', name: 'İfade ve ses', levels: ['Tekdüze, sesi zor duyuluyor', 'Yer yer ifadeli, ses düzensiz', 'Çoğunlukla ifadeli, ses uygun', 'Anlama uygun ifade, ses tonu değişken ve uygun'] },
    { id: 'gruplama', name: 'Anlam birimleri', levels: ['Kelime kelime okuyor', 'İki-üç kelimelik gruplar', 'Çoğunlukla cümle bölümlerine uygun', 'Cümle ve vurguya uygun gruplama'] },
    { id: 'akicilik', name: 'Akıcılık', levels: ['Sık duraksama, tekrar ve heceleme', 'Birkaç zor yerde duraksama', 'Ara sıra takılıyor, kendini düzeltiyor', 'Takılmadan, kendiliğinden düzeltiyor'] },
    { id: 'hiz', name: 'Hız', levels: ['Çok yavaş ve zorlanarak', 'Yavaş ve düzensiz', 'Konuşma hızına yakın, ara sıra düzensiz', 'Konuşma hızında, tutarlı'] }
  ];

  function stripHtml(html) {
    return String(html || '')
      .replace(/<(br|\/p|\/div|\/h[1-6]|\/li)[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'");
  }

  // Metni kelimelere böler; noktalama kelimeye yapışık kalır, paragraf sonları korunur.
  function tokenize(text) {
    var out = [];
    String(text || '').replace(/\r/g, '').split(/\n{2,}|\n/).forEach(function(par, pi, all) {
      var words = par.split(/\s+/).filter(function(w) { return /[\p{L}\p{N}]/u.test(w); });
      words.forEach(function(w, wi) { out.push({ w: w, br: wi === words.length - 1 && pi < all.length - 1 }); });
    });
    return out;
  }

  function level(accuracy) {
    if (accuracy >= 99) return { id: 'bagimsiz', name: 'Bağımsız düzey', text: 'Metni kendi başına rahatça okuyabiliyor.' };
    if (accuracy >= 90) return { id: 'ogretim', name: 'Öğretim düzeyi', text: 'Bu metni öğretmen desteğiyle okuyabilir; zorlandığı kelimelerle çalışılmalı.' };
    return { id: 'endise', name: 'Endişe düzeyi', text: 'Metin şu an için zor; daha kolay metinlerle ve kelime tanıma çalışmalarıyla desteklenmeli.' };
  }

  // wordsRead: okunan kelime sayısı (son okunan kelimenin sırası + 1), errors: hata sayısı, ms: süre
  function compute(wordsRead, errors, ms, targetWpm) {
    var read = Math.max(0, Math.floor(Number(wordsRead) || 0));
    var err = Math.max(0, Math.min(read, Math.floor(Number(errors) || 0)));
    var seconds = Math.max(1, Math.round((Number(ms) || 0) / 1000));
    var correct = read - err;
    var wcpm = read ? Math.round(correct * 60 / seconds) : 0;
    var wpm = read ? Math.round(read * 60 / seconds) : 0;
    var accuracy = read ? Math.round(correct / read * 1000) / 10 : 0;
    var target = Number(targetWpm) || 0;
    return {
      read: read,
      errors: err,
      correct: correct,
      seconds: seconds,
      wcpm: wcpm,
      wpm: wpm,
      accuracy: accuracy,
      level: level(accuracy),
      target: target || null,
      targetRatio: target ? Math.round(wcpm / target * 100) : null
    };
  }

  function prosodyTotal(scores) {
    var s = scores || {};
    var filled = PROSODY.filter(function(p) { return s[p.id] >= 1 && s[p.id] <= 4; });
    if (filled.length !== PROSODY.length) return null;
    var total = filled.reduce(function(sum, p) { return sum + Number(s[p.id]); }, 0);
    return { total: total, max: 16, note: total >= 12 ? 'Akıcı okuyor' : (total >= 8 ? 'Akıcılığı gelişiyor' : 'Akıcılık desteği gerekiyor') };
  }

  function formatTime(ms) {
    var s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  // Aynı öğrencinin geçmiş ölçümlerinden eğilim (son ölçüm ile ilk ölçüm farkı)
  function trend(records) {
    var list = (records || []).slice().sort(function(a, b) { return String(a.date).localeCompare(String(b.date)); });
    if (list.length < 2) return null;
    var first = list[0].wcpm, last = list[list.length - 1].wcpm;
    return { count: list.length, first: first, last: last, change: last - first };
  }

  function csv(records) {
    var head = ['Tarih', 'Öğrenci', 'Sınıf', 'Metin', 'Süre (sn)', 'Okunan kelime', 'Hata', 'Doğru kelime/dk', 'Doğruluk %', 'Düzey', 'Prozodi (16)', 'Not'];
    var cell = function(v) { var t = String(v == null ? '' : v); return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    return '\ufeff' + [head].concat((records || []).map(function(r) {
      return [r.date, r.student, r.className, r.title, r.seconds, r.read, r.errors, r.wcpm, String(r.accuracy).replace('.', ','), r.levelName, r.prosody == null ? '' : r.prosody, r.note];
    })).map(function(row) { return row.map(cell).join(';'); }).join('\n');
  }

  var api = { PROSODY: PROSODY, stripHtml: stripHtml, tokenize: tokenize, level: level, compute: compute, prosodyTotal: prosodyTotal, formatTime: formatTime, trend: trend, csv: csv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.kemalFluency = api;
})(typeof window !== 'undefined' ? window : globalThis);
