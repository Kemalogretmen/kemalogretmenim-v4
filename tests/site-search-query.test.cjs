const test = require('node:test');
const assert = require('node:assert/strict');
const Q = require('../js/site-search-query.js');

const items = [
  { uid: 'g1', type: 'game', title: 'Kesir Pizzacısı', grades: [3, 4], gradeLabel: '3. Sınıf · 4. Sınıf', subjectLabel: 'Matematik', contentTypeLabel: 'Oyunlar' },
  { uid: 'e1', type: 'exam', title: '3. Sınıf Kesirler Testi', grades: [3], gradeLabel: '3. Sınıf', subjectLabel: 'Matematik', contentTypeLabel: 'Sınavlar' },
  { uid: 'e2', type: 'exam', title: '2. Sınıf Toplama Testi', grades: [2], gradeLabel: '2. Sınıf', subjectLabel: 'Matematik', contentTypeLabel: 'Sınavlar' },
  { uid: 'r1', type: 'reading', title: 'Kırmızı Balık', grades: [2], gradeLabel: '2. Sınıf', subjectLabel: 'Okuma Anlama', contentTypeLabel: 'Hızlı Okuma' },
  { uid: 'd1', type: 'document', title: 'Kesirler çalışma kağıdı', grades: [3], gradeLabel: '3. Sınıf', subjectLabel: 'Matematik', contentTypeLabel: 'Dokümanlar' },
  { uid: 'static:games', title: 'Eğitim Oyunları', href: '/oyun/oyunlar.html', gradeLabel: 'Genel', subjectLabel: 'Oyunlar', contentTypeLabel: 'Merkez' },
  { uid: 's1', title: 'Sindirim Sistemi Simülasyonu', grades: ['7'], gradeLabel: '7. Sınıf', subjectLabel: 'Fen Bilimleri', contentTypeLabel: 'Simülasyon' }
];

test('doğal yazım çözümlenir', () => {
  const q = Q.parse('kesirler 3. sınıf oyun');
  assert.equal(q.grade, 3);
  assert.equal(q.type, 'game');
  assert.deepEqual(q.terms, ['kesirler']);
  assert.equal(Q.parse('3.sınıf matematik testi').subject, 'matematik');
  assert.equal(Q.parse('3.sınıf matematik testi').type, 'exam');
  assert.equal(Q.parse('ikinci 2 sınıf okuma metni').type, 'reading');
  assert.equal(Q.parse('ilkokul fen').level, 'ilkokul');
  assert.deepEqual(Q.parse('23 nisan').terms, ['23', 'nisan']);
});

test('kesirler 3. sınıf oyun yalnızca oyunu bulur, ek farkı sorun olmaz', () => {
  const r = Q.search(items, 'kesirler 3. sınıf oyun');
  assert.deepEqual(r.items.map(i => i.uid), ['g1']);
  const all = Q.search(items, 'kesirler 3. sınıf');
  assert.deepEqual(all.items.map(i => i.uid).sort(), ['d1', 'e1', 'g1']);
  assert.equal(all.items[0].uid === 'e1' || all.items[0].uid === 'd1', true, 'başlıkta tam geçen önce gelir');
});

test('ders ve sınıf filtresi, çip filtresi sorgunun üstüne yazar', () => {
  assert.deepEqual(Q.search(items, '2. sınıf matematik').items.map(i => i.uid), ['e2']);
  assert.deepEqual(Q.search(items, 'kesir', { type: 'document' }).items.map(i => i.uid), ['d1']);
  assert.deepEqual(Q.search(items, 'oyun').items.map(i => i.uid), ['g1']);
  assert.deepEqual(Q.search(items, 'eğitim oyunları').items.map(i => i.uid), ['static:games']);
  assert.deepEqual(Q.search(items, 'ilkokul sindirim').items, []);
  assert.deepEqual(Q.search(items, 'sindirim').items.map(i => i.uid), ['s1']);
  assert.deepEqual(Q.search(items, 'balık').items.map(i => i.uid), ['r1']);
  assert.equal(Q.search(items, 'zzzz').total, 0);
});

test('benzer içerikler aynı sınıf ve ders, ortak kelime', () => {
  const sim = Q.similar(items, items[1]).map(i => i.uid);
  assert.ok(sim.includes('d1'));
  assert.ok(sim.includes('g1'));
  assert.ok(!sim.includes('e2'));
  assert.ok(!sim.includes('e1'));
});
