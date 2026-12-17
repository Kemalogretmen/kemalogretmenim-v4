/* Sınav analizleri: soru (madde) analizi, isteğe bağlı kazanım/konu analizi, giriş tutarlılık kontrolleri ve hazır şablonlar.
   Saf fonksiyonlar; tarayıcıda window.KemalSinavAnaliz, Node'da require ile kullanılır. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KemalSinavAnaliz = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const round = (v, d = 2) => num(v) ? Math.round(v * 10 ** d) / 10 ** d : null;
  const UNTAGGED = 'Kazanım belirtilmemiş';
  const MIN_DISCRIMINATION = 10; // Üst/alt %27 grupları için en az öğrenci sayısı.

  /* ---------- Kazanım / konu ---------- */
  function cleanTopic(value) {
    return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 100);
  }

  // Konu listesini soru sayısına eşitler. Hiç konu yoksa null döner (kazanımsız değerlendirme).
  function normalizeTopicList(list, count) {
    if (!Array.isArray(list) || !Number.isInteger(count) || count < 1) return null;
    const out = Array.from({ length: count }, (_, i) => cleanTopic(list[i]));
    return out.some(Boolean) ? out : null;
  }

  function normalizeTopics(topics, keys) {
    if (!topics || typeof topics !== 'object' || !keys) return null;
    const out = {};
    Object.entries(keys).forEach(([subject, key]) => {
      const list = normalizeTopicList(topics[subject], typeof key === 'string' ? key.length : 0);
      if (list) out[subject] = list;
    });
    return Object.keys(out).length ? out : null;
  }

  // "1-4: Kesirler" / "5 Ölçme" gibi aralıklı satırlar ya da her satıra bir soru.
  function parseTopicLines(text, count) {
    const lines = String(text ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const out = Array.from({ length: count }, () => '');
    const ranged = /^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*[:.)\-–]?\s+(.+)$/;
    if (lines.length && lines.every(line => ranged.test(line))) {
      lines.forEach(line => {
        const [, a, b, name] = line.match(ranged);
        const from = Number(a), to = Number(b || a);
        for (let q = Math.min(from, to); q <= Math.max(from, to); q++) if (q >= 1 && q <= count) out[q - 1] = cleanTopic(name);
      });
    } else lines.slice(0, count).forEach((line, i) => { out[i] = cleanTopic(line); });
    return out;
  }

  function topicLinesText(list) {
    if (!Array.isArray(list)) return '';
    const groups = [];
    list.forEach((topic, i) => {
      const last = groups.at(-1);
      if (topic && last && last.topic === topic && last.to === i) last.to = i + 1;
      else if (topic) groups.push({ topic, from: i + 1, to: i + 1 });
    });
    return groups.map(g => `${g.from === g.to ? g.from : `${g.from}-${g.to}`}: ${g.topic}`).join('\n');
  }

  /* ---------- Soru (madde) analizi ---------- */
  // Bir dersin her sorusu için güçlük (p), ayırt edicilik (r), şık dağılımı ve uyarılar.
  // students: [{ id, answer: 'AB-C…', score }] — score öğrencinin sınav toplam başarısıdır (gruplama için).
  function questionStats(key, students, choiceCount = 4) {
    if (typeof key !== 'string' || !key.length) return [];
    const valid = (Array.isArray(students) ? students : []).filter(s => typeof s?.answer === 'string' && s.answer.length === key.length && !/^_+$/.test(s.answer));
    const n = valid.length;
    const sorted = valid.slice().sort((a, b) => (num(b.score) ? b.score : -1) - (num(a.score) ? a.score : -1));
    const g = n >= MIN_DISCRIMINATION ? Math.max(1, Math.round(n * 0.27)) : 0;
    const upper = sorted.slice(0, g), lower = g ? sorted.slice(-g) : [];
    const letters = 'ABCDE'.slice(0, choiceCount);
    return [...key].map((correct, index) => {
      const choices = Object.fromEntries([...letters].map(l => [l, 0]));
      let d = 0, y = 0, b = 0;
      valid.forEach(s => {
        const mark = s.answer[index];
        if (mark === '-' || mark === '_') b++;
        else { if (Object.hasOwn(choices, mark)) choices[mark]++; if (mark === correct) d++; else y++; }
      });
      const p = n ? d / n : null;
      const right = list => list.filter(s => s.answer[index] === correct).length;
      const r = g ? (right(upper) - right(lower)) / g : null;
      const distractor = Object.entries(choices).filter(([l]) => l !== correct).sort((x, z) => z[1] - x[1])[0];
      const flags = [];
      if (num(r) && r < 0) flags.push('anahtar');
      if (num(p) && n >= 5 && p < 0.3) flags.push('zor');
      if (num(p) && n >= 5 && p > 0.9) flags.push('kolay');
      if (distractor && n >= 5 && distractor[1] / n >= 0.4) flags.push('celdirici');
      if (num(r) && r >= 0 && r < 0.2 && !flags.includes('kolay')) flags.push('ayirt');
      return { index, number: index + 1, key: correct, n, d, y, b, p: round(p), r: round(r), choices,
        distractor: distractor && distractor[1] ? { letter: distractor[0], count: distractor[1] } : null, flags };
    });
  }

  function difficultyLabel(p) {
    if (!num(p)) return '';
    return p > 0.8 ? 'Çok kolay' : p > 0.6 ? 'Kolay' : p > 0.4 ? 'Orta' : p > 0.2 ? 'Zor' : 'Çok zor';
  }
  function discriminationLabel(r) {
    if (!num(r)) return '';
    return r < 0 ? 'Ters (kontrol edin)' : r >= 0.4 ? 'Çok iyi' : r >= 0.3 ? 'İyi' : r >= 0.2 ? 'Orta' : 'Zayıf';
  }

  // Konulara göre toplu sonuç (sınıf ya da tek öğrenci). Konusu boş sorular atlanır.
  function topicRows(key, topics, answers) {
    if (typeof key !== 'string' || !Array.isArray(topics)) return [];
    const map = new Map();
    (Array.isArray(answers) ? answers : [answers]).forEach(answer => {
      if (typeof answer !== 'string' || answer.length !== key.length || /^_+$/.test(answer)) return;
      [...key].forEach((correct, i) => {
        const name = cleanTopic(topics[i]);
        if (!name) return;
        const k = name.toLocaleLowerCase('tr');
        if (!map.has(k)) map.set(k, { name, questions: new Set(), d: 0, y: 0, b: 0 });
        const row = map.get(k);
        row.questions.add(i + 1);
        const mark = answer[i];
        if (mark === '-' || mark === '_') row.b++; else if (mark === correct) row.d++; else row.y++;
      });
    });
    return [...map.values()].map(row => {
      const total = row.d + row.y + row.b;
      return { name: row.name, questions: [...row.questions].sort((a, b) => a - b), d: row.d, y: row.y, b: row.b, percent: total ? round(row.d * 100 / total, 1) : null };
    });
  }

  // Bir sınavın optik verisinden tüm dersler için analiz.
  function examAnalysis(answerSheet, scores = {}) {
    if (!answerSheet || typeof answerSheet !== 'object' || !answerSheet.keys) return null;
    const choices = [3, 4, 5].includes(answerSheet.choices) ? answerSheet.choices : 4;
    const topics = normalizeTopics(answerSheet.topics, answerSheet.keys) || {};
    const subjects = Object.entries(answerSheet.keys).filter(([, key]) => typeof key === 'string' && key.length).map(([subject, key]) => {
      const students = Object.entries(answerSheet.answers || {}).map(([id, row]) => ({ id, answer: row?.[subject], score: scores[id] }));
      const questions = questionStats(key, students, choices);
      if (topics[subject]) questions.forEach(q => { q.topic = topics[subject][q.index] || ''; });
      const answered = students.filter(s => typeof s.answer === 'string' && s.answer.length === key.length && !/^_+$/.test(s.answer));
      const rows = topics[subject] ? topicRows(key, topics[subject], answered.map(s => s.answer)).sort((a, b) => a.percent - b.percent) : [];
      // Kazanımı boş bırakılan sorular değerlendirmeden düşmez; ayrı bir satırda toplanır.
      if (topics[subject] && topics[subject].some(t => !t)) {
        const rest = topicRows(key, topics[subject].map(t => (t ? '' : UNTAGGED)), answered.map(s => s.answer))[0];
        if (rest) rows.push({ ...rest, untagged: true });
      }
      return { subject, n: answered.length, questions, hasTopics: !!topics[subject], topics: rows };
    });
    const all = subjects.flatMap(s => s.questions.map(q => ({ ...q, subject: s.subject })));
    return {
      choices, subjects,
      n: Math.max(0, ...subjects.map(s => s.n)),
      discrimination: subjects.some(s => s.n >= MIN_DISCRIMINATION),
      keyCheck: all.filter(q => q.flags.includes('anahtar')),
      hardest: all.filter(q => num(q.p) && q.n >= 5).sort((a, b) => a.p - b.p).slice(0, 5)
    };
  }

  /* ---------- Giriş tutarlılığı ---------- */
  // Her ders için öğrencilerin D+Y+B toplamlarının çoğunluk değerinden sapanlarını bulur.
  function countConsistency(rows) {
    const bySubject = new Map();
    (Array.isArray(rows) ? rows : []).forEach(row => {
      const total = ['d', 'y', 'b'].reduce((s, k) => s + (Number(row?.[k]) || 0), 0);
      if (!row?.subject || !total) return;
      if (!bySubject.has(row.subject)) bySubject.set(row.subject, []);
      bySubject.get(row.subject).push({ id: row.id, total });
    });
    const out = [];
    bySubject.forEach((list, subject) => {
      if (list.length < 3) return;
      const freq = new Map();
      list.forEach(x => freq.set(x.total, (freq.get(x.total) || 0) + 1));
      const [expected, count] = [...freq.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
      if (count / list.length < 0.5) return;
      const outliers = list.filter(x => x.total !== expected);
      if (outliers.length) out.push({ subject, expected, outliers });
    });
    return out;
  }

  // Ağırlıklı puanlamada dersi eksik öğrenciler (eksik ders 0 puan sayılır).
  function missingSubjects(results, subjects) {
    const list = [];
    Object.entries(results || {}).forEach(([id, subjectMap]) => {
      const missing = (subjects || []).filter(s => !subjectMap || !subjectMap[s]);
      if (missing.length && missing.length < (subjects || []).length) list.push({ id, missing });
    });
    return list;
  }

  /* ---------- Deneme ortalaması sıralaması ---------- */
  function participationThreshold(examCount, mode) {
    if (!examCount) return 0;
    if (mode === 'all') return examCount;
    if (mode === 'half') return Math.ceil(examCount / 2);
    return 1;
  }

  /* ---------- Hazır şablonlar ---------- */
  const TEMPLATES = [
    { id: 'ilkokul3', label: '3. sınıf genel deneme', type: 'Deneme', category: 'general', subjects: ['TÜRKÇE', 'MATEMATİK', 'HAYAT BİLGİSİ', 'FEN BİLİMLERİ', 'İNGİLİZCE'], penalty: 0, maxScore: 500 },
    { id: 'ilkokul4', label: '4. sınıf genel deneme', type: 'Deneme', category: 'general', subjects: ['TÜRKÇE', 'MATEMATİK', 'FEN BİLİMLERİ', 'SOSYAL BİLGİLER', 'İNGİLİZCE', 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ'], penalty: 0, maxScore: 500 },
    { id: 'lgs', label: 'LGS biçimi (90 soru, 3 yanlış 1 doğru)', type: 'Deneme', category: 'general', subjects: ['TÜRKÇE', 'MATEMATİK', 'FEN BİLİMLERİ', 'İNKILAP TARİHİ', 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ', 'İNGİLİZCE'],
      counts: { 'TÜRKÇE': 20, 'MATEMATİK': 20, 'FEN BİLİMLERİ': 20, 'İNKILAP TARİHİ': 10, 'DİN KÜLTÜRÜ VE AHLAK BİLGİSİ': 10, 'İNGİLİZCE': 10 }, penalty: 3, maxScore: 500 },
    { id: 'bilsem', label: 'BİLSEM genel yetenek', type: 'Deneme', category: 'bilsem', subjects: ['BİLSEM / GENEL YETENEK'], penalty: 0, maxScore: 100 },
    { id: 'yazili', label: 'Tek ders yazılı (100 puan)', type: 'Yazılı', category: 'subject', subjects: [], penalty: 0, maxScore: 100 }
  ];

  return { cleanTopic, normalizeTopicList, normalizeTopics, parseTopicLines, topicLinesText, questionStats, topicRows, examAnalysis,
    difficultyLabel, discriminationLabel, countConsistency, missingSubjects, participationThreshold, TEMPLATES, UNTAGGED, MIN_DISCRIMINATION };
});
