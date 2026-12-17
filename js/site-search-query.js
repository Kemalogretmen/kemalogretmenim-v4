/* Site içi arama: doğal yazımı anlayan sorgu çözümleme ve sıralama.
 * "kesirler 3. sınıf oyun" -> { grade: 3, type: 'game', terms: ['kesirler'] }
 * Türkçe ekleri için kelime kökü karşılaştırması yapar (kesirler ~ kesir). */
(function(root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.kemalSearchQuery = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
  'use strict';

  function norm(value) {
    return String(value == null ? '' : value)
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[’'`]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  // Tür: içerik feed'indeki type/contentType değerleri.
  var TYPE_WORDS = [
    { type: 'game', words: ['oyun', 'oyunu', 'oyunlar', 'oyunlari', 'oyunlu'], label: 'Oyun' },
    { type: 'exam', words: ['sinav', 'sinavi', 'sinavlar', 'test', 'testi', 'testler', 'deneme', 'denemesi', 'denemeler', 'quiz', 'yazili'], label: 'Sınav ve test' },
    { type: 'reading', words: ['okuma', 'okumalar', 'metin', 'metni', 'metinler', 'hikaye', 'hikayesi', 'hikayeler', 'oyku', 'okuma metni'], label: 'Okuma' },
    { type: 'document', words: ['dokuman', 'dokumani', 'dokumanlar', 'calisma kagidi', 'calisma kagitlari', 'calisma yapragi', 'yaprak test', 'etkinlik', 'etkinlikler', 'pdf', 'fasikul'], label: 'Doküman' },
    { type: 'video', words: ['video', 'videosu', 'videolar', 'ders videosu'], label: 'Video' },
    { type: 'tool', words: ['arac', 'araci', 'araclar'], label: 'Araç' }
  ];

  var SUBJECT_WORDS = [
    { key: 'matematik', words: ['matematik', 'mat'] },
    { key: 'turkce', words: ['turkce'] },
    { key: 'fen', words: ['fen', 'fen bilimleri', 'fen bilgisi'] },
    { key: 'hayat', words: ['hayat bilgisi', 'hayat'] },
    { key: 'sosyal', words: ['sosyal', 'sosyal bilgiler'] },
    { key: 'ingilizce', words: ['ingilizce', 'english'] },
    { key: 'din', words: ['din kulturu', 'din'] },
    { key: 'okuma', words: ['okuma anlama'] }
  ];

  var STOP = { 've': 1, 'ile': 1, 'icin': 1, 'bir': 1, 'en': 1, 'da': 1, 'de': 1, 'ki': 1, 'sinif': 1, 'sinifi': 1, 'sinifa': 1, 'sinifta': 1, 'seviye': 1, 'konu': 1, 'konusu': 1, 'ile ilgili': 1, 'ilgili': 1 };

  function stem(word) {
    if (word.length <= 4) return word;
    // Türkçe çekim ve iyelik eklerini kaba olarak at; en az 4 harf bırak.
    var w = word.replace(/(lerinden|larindan|lerini|larini|leri|lari|ler|lar|nin|nun|in|un|den|dan|ten|tan|de|da|te|ta|si|su|i|u|e|a)$/, '');
    return w.length >= 4 ? w : word.slice(0, 4);
  }

  function takePhrase(text, phrase) {
    var re = new RegExp('(^| )' + phrase.replace(/ /g, ' +') + '(?= |$)');
    if (!re.test(text)) return null;
    return text.replace(re, ' ').replace(/ +/g, ' ').trim();
  }

  function parse(raw) {
    var original = String(raw || '');
    // "3. sınıf", "3.sınıf", "3 sınıf", "3 sinif", "3sınıf" -> grade
    var text = original.toLocaleLowerCase('tr-TR').replace(/(\d)\s*\.\s*(?=s)/g, '$1 ');
    text = norm(text);
    var out = { raw: original, grade: null, level: null, type: null, typeLabel: '', typeWord: '', subject: null, terms: [] };
    var m = text.match(/(^| )([1-8]) ?(sinif|sinifi|sinifa|sinifta|siniflar|sinifin|sinf)( |$)/);
    if (m) {
      out.grade = Number(m[2]);
      text = text.replace(m[0], ' ').trim();
    } else {
      var m2 = text.match(/(^| )sinif ([1-8])( |$)/);
      if (m2) { out.grade = Number(m2[2]); text = text.replace(m2[0], ' ').trim(); }
    }
    var lvl = takePhrase(text, 'ilkokul');
    if (lvl !== null) { out.level = 'ilkokul'; text = lvl; }
    lvl = takePhrase(text, 'ortaokul');
    if (lvl !== null) { out.level = 'ortaokul'; text = lvl; }
    // Çok kelimeli ifadeleri önce dene.
    TYPE_WORDS.forEach(function(entry) {
      if (out.type) return;
      entry.words.slice().sort(function(a, b) { return b.length - a.length; }).some(function(word) {
        var rest = takePhrase(text, word);
        if (rest === null) return false;
        out.type = entry.type;
        out.typeLabel = entry.label;
        out.typeWord = word;
        text = rest;
        return true;
      });
    });
    SUBJECT_WORDS.forEach(function(entry) {
      if (out.subject) return;
      entry.words.slice().sort(function(a, b) { return b.length - a.length; }).some(function(word) {
        var rest = takePhrase(text, word);
        if (rest === null) return false;
        out.subject = entry.key;
        text = rest;
        return true;
      });
    });
    out.terms = text.split(' ').filter(function(word) { return word && !STOP[word] && !/^\d+$/.test(word) || /^\d{2,}$/.test(word); });
    return out;
  }

  var KNOWN_TYPES = { game: 'game', exam: 'exam', reading: 'reading', video: 'video', document: 'document', worksheet: 'document', tool: 'tool' };

  function itemType(item) {
    var t = String(item && (item.type || item.contentType) || '').toLowerCase();
    if (KNOWN_TYPES[t]) return KNOWN_TYPES[t];
    var label = ' ' + norm(item && item.contentTypeLabel) + ' ';
    if (/ oyun/.test(label)) return 'game';
    if (/ (sinav|test|deneme)/.test(label)) return 'exam';
    if (/ (okuma|hizli okuma)/.test(label)) return 'reading';
    if (/ video/.test(label)) return 'video';
    if (/ (dokuman|calisma)/.test(label)) return 'document';
    if (/ (arac|simulasyon)/.test(label)) return 'tool';
    return t || 'page';
  }

  function itemGrades(item) {
    var list = Array.isArray(item && item.grades) ? item.grades.slice() : [];
    if (item && item.grade) list.push(item.grade);
    var label = norm(item && item.gradeLabel);
    var range = label.match(/([1-8]) ?[–-] ?([1-8])/);
    if (range) for (var g = Number(range[1]); g <= Number(range[2]); g += 1) list.push(g);
    (label.match(/(^| )([1-8]) sinif/g) || []).forEach(function(part) { list.push(Number(part.replace(/\D/g, ''))); });
    if (/ilkokul/.test(label)) list.push(1, 2, 3, 4);
    if (/ortaokul/.test(label)) list.push(5, 6, 7, 8);
    return list.map(Number).filter(function(g) { return g >= 1 && g <= 12; });
  }

  function isGeneral(item) {
    var label = norm(item && item.gradeLabel);
    return !itemGrades(item).length && (!label || /genel|ogretmen/.test(label));
  }

  function blobOf(item) {
    return {
      title: norm(item && item.title),
      rest: norm([item && item.subjectLabel, item && item.subject, item && item.contentTypeLabel, item && item.sourceLabel, item && item.gradeLabel, item && item.keywords, item && item.href].join(' '))
    };
  }

  function termHit(term, text) {
    if (!text) return false;
    if (text.indexOf(term) !== -1) return true;
    var s = stem(term);
    if (s.length < 3) return false;
    var words = text.split(' ');
    for (var i = 0; i < words.length; i += 1) {
      if (words[i].indexOf(s) === 0 || (words[i].length >= 4 && stem(words[i]) === s)) return true;
    }
    return false;
  }

  function subjectHit(subject, item) {
    var text = norm([item.subject, item.subjectLabel, item.title].join(' '));
    var entry = SUBJECT_WORDS.filter(function(e) { return e.key === subject; })[0];
    return entry ? entry.words.some(function(w) { return w.length > 3 && text.indexOf(w) !== -1; }) || text.indexOf(subject) !== -1 : false;
  }

  // filters: { grade, type } seçili çipler (sorgudaki değerlerin üstüne yazar).
  function score(item, query, filters) {
    filters = filters || {};
    var grade = filters.grade || query.grade;
    var type = filters.type || query.type;
    var blob = blobOf(item);
    var points = 0;
    var kind = itemType(item);
    if (type) {
      if (kind !== type) return -1;
      points += 2;
    }
    if (grade) {
      var grades = itemGrades(item);
      if (grades.length) {
        if (grades.indexOf(Number(grade)) === -1) return -1;
        points += 3;
      } else if (!isGeneral(item) || (!query.terms.length && !query.subject)) {
        return -1;
      }
    } else if (query.level) {
      var gl = itemGrades(item);
      var wanted = query.level === 'ilkokul' ? [1, 2, 3, 4] : [5, 6, 7, 8];
      if (gl.length && !gl.some(function(g) { return wanted.indexOf(g) !== -1; })) return -1;
    }
    if (query.subject) {
      if (subjectHit(query.subject, item)) points += 4;
      else if (!query.terms.length) return -1;
    }
    for (var i = 0; i < query.terms.length; i += 1) {
      var term = query.terms[i];
      if (blob.title.indexOf(term) !== -1) points += blob.title.indexOf(term) === 0 ? 8 : 6;
      else if (termHit(term, blob.title)) points += 5;
      else if (termHit(term, blob.rest)) points += 2;
      else return -1;
    }
    if (!query.terms.length && !query.subject && !type && !grade && !query.level) return -1;
    if (/^static:/.test(String(item.uid || '')) && !query.terms.length) points -= 1;
    return points;
  }

  function rank(items, query, filters) {
    var ranked = [];
    (items || []).forEach(function(item, index) {
      if (!item || !item.title) return;
      var s = score(item, query, filters);
      if (s >= 0) ranked.push({ item: item, score: s, index: index });
    });
    return ranked;
  }

  function search(items, raw, filters, limit) {
    var query = typeof raw === 'string' ? parse(raw) : raw;
    var ranked = rank(items, query, filters);
    // "Eğitim oyunları" gibi: tür kelimesi aslında başlığın parçasıysa düz kelime olarak dene.
    if (!ranked.length && query.type && query.typeWord && !(filters && filters.type)) {
      var loose = Object.assign({}, query, { type: null, terms: query.terms.concat(query.typeWord.split(' ')) });
      ranked = rank(items, loose, filters);
      if (ranked.length) query = loose;
    }
    ranked.sort(function(a, b) { return b.score - a.score || a.index - b.index; });
    return { query: query, total: ranked.length, items: ranked.slice(0, limit || 36).map(function(r) { return r.item; }) };
  }

  // Bir içeriğe benzer içerikler: aynı sınıf + aynı ders, başlıkta ortak kelime.
  function similar(items, base, limit) {
    if (!base) return [];
    var baseGrades = itemGrades(base);
    var baseWords = norm(base.title).split(' ').filter(function(w) { return w.length >= 4 && !STOP[w]; }).map(stem);
    var baseSubject = norm(base.subjectLabel || base.subject);
    var out = [];
    (items || []).forEach(function(item, index) {
      if (!item || !item.title || item === base || (base.href && item.href === base.href)) return;
      var s = 0;
      var g = itemGrades(item);
      if (baseGrades.length && g.length) {
        if (!g.some(function(x) { return baseGrades.indexOf(x) !== -1; })) return;
        s += 2;
      }
      if (baseSubject && norm(item.subjectLabel || item.subject) === baseSubject) s += 3;
      var words = norm(item.title).split(' ').filter(function(w) { return w.length >= 4; }).map(stem);
      baseWords.forEach(function(w) { if (words.indexOf(w) !== -1) s += 2; });
      if (itemType(item) !== itemType(base)) s += 1;
      if (s >= 4) out.push({ item: item, score: s, index: index });
    });
    out.sort(function(a, b) { return b.score - a.score || a.index - b.index; });
    return out.slice(0, limit || 6).map(function(r) { return r.item; });
  }

  return { norm: norm, parse: parse, search: search, similar: similar, itemType: itemType, itemGrades: itemGrades, stem: stem };
});
