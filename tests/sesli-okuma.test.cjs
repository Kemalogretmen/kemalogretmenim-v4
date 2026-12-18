const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const F = require('../js/sesli-okuma-motoru.js');

const root = path.join(__dirname, '..');

test('metin kelimelere bölünür, noktalama tek başına kelime sayılmaz, paragraflar korunur', () => {
  const words = F.tokenize('Ali topu at.\n\nAyşe — koş! 23 Nisan');
  assert.deepEqual(words.map((w) => w.w), ['Ali', 'topu', 'at.', 'Ayşe', 'koş!', '23', 'Nisan']);
  assert.equal(words[2].br, true);
  assert.equal(words.filter((w) => w.br).length, 1);
  assert.equal(F.stripHtml('<p>Bir&nbsp;gün</p><p>Ali &amp; Can</p>').replace(/\s+/g, ' ').trim(), 'Bir gün Ali & Can');
});

test('doğru kelime/dk, doğruluk ve düzey hesaplanır', () => {
  const r = F.compute(100, 4, 60000, 80);
  assert.equal(r.wcpm, 96);
  assert.equal(r.accuracy, 96);
  assert.equal(r.level.id, 'ogretim');
  assert.equal(r.targetRatio, 120);
  assert.equal(F.compute(50, 0, 30000).wcpm, 100, 'yarım dakika dakikaya çevrilir');
  assert.equal(F.compute(100, 0, 60000).level.id, 'bagimsiz');
  assert.equal(F.compute(100, 1, 60000).level.id, 'bagimsiz');
  assert.equal(F.compute(100, 11, 60000).level.id, 'endise');
  assert.equal(F.compute(10, 50, 60000).errors, 10, 'hata okunan kelimeden fazla olamaz');
  assert.equal(F.compute(0, 0, 0).wcpm, 0);
  assert.equal(F.compute(100, 4, 60000).targetRatio, null);
});

test('prozodi yalnızca dört boyut da puanlanınca toplanır; eğilim ve CSV', () => {
  assert.equal(F.prosodyTotal({ ifade: 3 }), null);
  const t = F.prosodyTotal({ ifade: 3, gruplama: 3, akicilik: 4, hiz: 2 });
  assert.equal(t.total, 12);
  assert.equal(t.note, 'Akıcı okuyor');
  assert.equal(F.trend([{ date: '2026-12-01', wcpm: 60 }]), null);
  assert.deepEqual(F.trend([{ date: '2026-12-10', wcpm: 72 }, { date: '2026-11-01', wcpm: 60 }]), { count: 2, first: 60, last: 72, change: 12 });
  const csv = F.csv([{ date: '2026-12-18 10:00', student: 'Ali; Can', title: 'Metin', seconds: 60, read: 80, errors: 2, wcpm: 78, accuracy: 97.5, levelName: 'Öğretim düzeyi', prosody: null, note: 'Not "x"' }]);
  assert.ok(csv.startsWith('\ufeffTarih;'));
  assert.ok(csv.includes('"Ali; Can"'));
  assert.ok(csv.includes('97,5'));
  assert.ok(csv.includes('"Not ""x"""'));
  assert.equal(F.formatTime(65000), '1:05');
});

test('sayfa mikrofon kullanmaz, araç listesinde ve aramada yer alır', () => {
  const page = fs.readFileSync(path.join(root, 'ogretmen/sesli-okuma.html'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'js/sesli-okuma.js'), 'utf8');
  assert.ok(page.includes('/js/sesli-okuma-motoru.js') && page.includes('/js/sesli-okuma.js') && page.includes('/css/sesli-okuma.css'));
  assert.ok(!/getUserMedia|SpeechRecognition|MediaRecorder/.test(ui), 'ses kaydı yok');
  assert.ok(!/\.(insert|upsert|update|delete)\(/.test(ui), 'sonuçlar sunucuya yazılmaz');
  assert.ok(fs.readFileSync(path.join(root, 'ogretmen-araclari.html'), 'utf8').includes("href:'/ogretmen/sesli-okuma.html'"));
  assert.ok(fs.readFileSync(path.join(root, 'js/site.js'), 'utf8').includes("'/ogretmen/sesli-okuma.html'"));
});
