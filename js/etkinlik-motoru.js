/* Kemal Öğretmenim - Etkinlik oluşturucu motoru
 * Öğretmenin yazdığı "soru = cevap" listesini okur, paylaşım bağlantısına
 * çevirir ve oyun şablonları için karışık tur verisi üretir. Ekrana dokunmaz;
 * arayüz js/etkinlik-olusturucu.js içindedir. Veri sunucuya gitmez: paylaşım
 * bağlantısının # kısmında taşınır.
 */
(function(root) {
  'use strict';

  var MAX_PAIRS = 40;
  var MAX_TEXT = 80;
  var MAX_TITLE = 70;

  var TEMPLATES = [
    { id: 'eslestirme', name: 'Eşleştirme', min: 3, desc: 'Soldaki her öğeyi sağdaki karşılığıyla eşleştir.' },
    { id: 'hafiza', name: 'Hafıza kartları', min: 3, desc: 'Kartları ikişer çevir, eşini bul.' },
    { id: 'test', name: 'Test', min: 4, desc: 'Her soru için dört seçenekten doğrusunu seç.' },
    { id: 'kartlar', name: 'Bilgi kartları', min: 1, desc: 'Kartı çevir, cevabı gör; tahtada tekrar için.' },
    { id: 'cark', name: 'Soru çarkı', min: 2, desc: 'Çarkı çevir, gelen soruyu sınıfa sor.' }
  ];

  function clean(text, max) {
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, max || MAX_TEXT);
  }

  // "soru = cevap", "soru<TAB>cevap" ya da "soru - cevap" satırları. Cevapsız satır
  // yalnızca çark ve bilgi kartı için anlamlıdır; cevap boş kalır.
  function parseLines(text) {
    var pairs = [];
    var seen = {};
    String(text || '').split(/\r?\n/).forEach(function(line) {
      var raw = line.trim();
      if (!raw) return;
      var parts;
      if (raw.indexOf('=') !== -1) parts = raw.split('=');
      else if (raw.indexOf('\t') !== -1) parts = raw.split('\t');
      else if (/\s[-–—]\s/.test(raw)) parts = raw.split(/\s[-–—]\s/);
      else parts = [raw, ''];
      var q = clean(parts[0]);
      var a = clean(parts.slice(1).join(' '));
      if (!q) return;
      var key = (q + '\u0000' + a).toLocaleLowerCase('tr-TR');
      if (seen[key]) return;
      seen[key] = true;
      if (pairs.length < MAX_PAIRS) pairs.push([q, a]);
    });
    return pairs;
  }

  function pairsToText(pairs) {
    return (pairs || []).map(function(p) { return p[1] ? p[0] + ' = ' + p[1] : p[0]; }).join('\n');
  }

  function normalize(activity) {
    var a = activity || {};
    var pairs = Array.isArray(a.p) ? a.p : [];
    var out = [];
    pairs.forEach(function(p) {
      if (!Array.isArray(p)) return;
      var q = clean(p[0]);
      if (!q || out.length >= MAX_PAIRS) return;
      out.push([q, clean(p[1])]);
    });
    var template = TEMPLATES.some(function(t) { return t.id === a.m; }) ? a.m : '';
    var grade = /^[1-8]$/.test(String(a.g || '')) ? String(a.g) : '';
    return { v: 1, t: clean(a.t, MAX_TITLE) || 'Etkinlik', g: grade, m: template, p: out };
  }

  function withAnswers(activity) {
    return (activity.p || []).filter(function(p) { return p[1]; });
  }

  // Bir şablonun bu etkinlikle oynanıp oynanamayacağı ve nedeni.
  function templateStatus(activity, id) {
    var t = TEMPLATES.filter(function(x) { return x.id === id; })[0];
    if (!t) return { ok: false, reason: 'Bilinmeyen şablon.' };
    var count = id === 'cark' || id === 'kartlar' ? (activity.p || []).length : withAnswers(activity).length;
    if (id === 'test') {
      var answers = {};
      withAnswers(activity).forEach(function(p) { answers[p[1].toLocaleLowerCase('tr-TR')] = true; });
      if (Object.keys(answers).length < 4) return { ok: false, reason: 'Test için en az 4 farklı cevap gerekir.' };
    }
    if (count < t.min) {
      var need = id === 'cark' || id === 'kartlar' ? 'satır' : 'soru = cevap çifti';
      return { ok: false, reason: t.name + ' için en az ' + t.min + ' ' + need + ' gerekir.' };
    }
    return { ok: true, reason: '' };
  }

  // Tohumlu karıştırma: aynı tohumla aynı sıra (testler ve "yeniden oyna" için).
  function rng(seed) {
    var s = (Number(seed) >>> 0) || 1;
    return function() {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function shuffle(list, seed) {
    var arr = list.slice();
    var rand = typeof seed === 'function' ? seed : rng(seed == null ? Date.now() : seed);
    for (var i = arr.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  // Eşleştirme: en fazla 8'lik turlar, sağ sütun karışık.
  function matchingRounds(activity, seed, perRound) {
    var size = perRound || 8;
    var rand = rng(seed == null ? Date.now() : seed);
    var pairs = shuffle(withAnswers(activity).map(function(p, i) { return { id: i, q: p[0], a: p[1] }; }), rand);
    var rounds = [];
    for (var i = 0; i < pairs.length; i += size) {
      var chunk = pairs.slice(i, i + size);
      // Son tur çok küçük kalırsa bir öncekine kat.
      if (chunk.length < 3 && rounds.length) {
        var last = rounds[rounds.length - 1];
        last.left = last.left.concat(chunk);
        last.right = shuffle(last.left, rand);
        continue;
      }
      rounds.push({ left: chunk, right: shuffle(chunk, rand) });
    }
    return rounds;
  }

  // Hafıza: her çift iki kart (soru yüzü, cevap yüzü); en fazla 10 çift.
  function memoryCards(activity, seed, maxPairs) {
    var rand = rng(seed == null ? Date.now() : seed);
    var pairs = shuffle(withAnswers(activity), rand).slice(0, maxPairs || 10);
    var cards = [];
    pairs.forEach(function(p, i) {
      cards.push({ pair: i, side: 'q', text: p[0] });
      cards.push({ pair: i, side: 'a', text: p[1] });
    });
    return shuffle(cards, rand);
  }

  // Test: doğru cevap + diğer cevaplardan 3 çeldirici (aynı metin tekrarlanmaz).
  function quizQuestions(activity, seed) {
    var rand = rng(seed == null ? Date.now() : seed);
    var pairs = withAnswers(activity);
    var allAnswers = [];
    var seen = {};
    pairs.forEach(function(p) {
      var k = p[1].toLocaleLowerCase('tr-TR');
      if (!seen[k]) { seen[k] = true; allAnswers.push(p[1]); }
    });
    return shuffle(pairs, rand).map(function(p) {
      var correctKey = p[1].toLocaleLowerCase('tr-TR');
      var others = shuffle(allAnswers.filter(function(x) { return x.toLocaleLowerCase('tr-TR') !== correctKey; }), rand).slice(0, 3);
      var options = shuffle(others.concat([p[1]]), rand);
      return { q: p[0], options: options, answer: options.indexOf(p[1]) };
    });
  }

  // --- Paylaşım bağlantısı: UTF-8 JSON -> base64url ---
  function toBase64Url(str) {
    var bytes;
    if (typeof TextEncoder !== 'undefined') bytes = new TextEncoder().encode(str);
    else bytes = Buffer.from(str, 'utf8');
    var bin = '';
    for (var i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    var b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(text) {
    var b64 = String(text || '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function encode(activity) {
    return toBase64Url(JSON.stringify(normalize(activity)));
  }

  function decode(text) {
    try {
      var data = JSON.parse(fromBase64Url(text));
      var act = normalize(data);
      return act.p.length ? act : null;
    } catch (error) {
      return null;
    }
  }

  function shareUrl(activity, origin) {
    return (origin || 'https://kemalogretmenim.com.tr') + '/ogretmen/etkinlik-olusturucu.html#e=' + encode(activity);
  }

  var EXAMPLES = [
    { t: 'Hayvanlar ve yavruları', g: '1', m: 'eslestirme', p: [['İnek', 'Buzağı'], ['Koyun', 'Kuzu'], ['At', 'Tay'], ['Keçi', 'Oğlak'], ['Köpek', 'Enik'], ['Tavuk', 'Civciv'], ['Deve', 'Köşek'], ['Eşek', 'Sıpa']] },
    { t: 'Eş anlamlı kelimeler', g: '3', m: 'test', p: [['Siyah', 'Kara'], ['Kırmızı', 'Al'], ['Beyaz', 'Ak'], ['Cevap', 'Yanıt'], ['Okul', 'Mektep'], ['Öğrenci', 'Talebe'], ['Doktor', 'Hekim'], ['Misafir', 'Konuk'], ['Hediye', 'Armağan'], ['Yıl', 'Sene']] },
    { t: '6 ile çarpım', g: '3', m: 'hafiza', p: [['6 × 2', '12'], ['6 × 3', '18'], ['6 × 4', '24'], ['6 × 5', '30'], ['6 × 6', '36'], ['6 × 7', '42'], ['6 × 8', '48'], ['6 × 9', '54']] },
    { t: 'Gezegenler', g: '4', m: 'kartlar', p: [['Güneş\'e en yakın gezegen', 'Merkür'], ['En büyük gezegen', 'Jüpiter'], ['Halkalarıyla ünlü gezegen', 'Satürn'], ['Kızıl gezegen', 'Mars'], ['Yaşadığımız gezegen', 'Dünya'], ['En sıcak gezegen', 'Venüs']] }
  ];

  var api = {
    TEMPLATES: TEMPLATES,
    EXAMPLES: EXAMPLES,
    MAX_PAIRS: MAX_PAIRS,
    parseLines: parseLines,
    pairsToText: pairsToText,
    normalize: normalize,
    templateStatus: templateStatus,
    shuffle: shuffle,
    rng: rng,
    matchingRounds: matchingRounds,
    memoryCards: memoryCards,
    quizQuestions: quizQuestions,
    encode: encode,
    decode: decode,
    shareUrl: shareUrl
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.kemalActivityEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
