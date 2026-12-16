const test = require('node:test');
const assert = require('node:assert/strict');
const { counts, classStats, bookClassStats } = require('../ogretmen-ajandasi/kitap-degerlendirme.js');

test('book score entry derives blanks and rejects invalid counts', () => {
  assert.deepEqual(counts(10, 7, 2), { d: 7, y: 2, b: 1 });
  assert.deepEqual(counts(10, 0, 0), { d: 0, y: 0, b: 10 });
  assert.equal(counts(10, 8, 3), null);
  assert.equal(counts(10, -1, 0), null);
  assert.equal(counts(10, 1.5, 0), null);
  assert.equal(counts(0, 0, 0), null);
});

test('class average excludes unassessed students and keeps tied students at the same rank', () => {
  const results = {
    ada: { total: { percent: 80 } },
    efe: { total: { percent: 80 } },
    mina: { total: { percent: 40 } },
    absent: { total: { percent: null } }
  };
  const stats = classStats(results);
  assert.equal(stats.count, 3);
  assert.ok(Math.abs(stats.average - 200 / 3) < 1e-9);
  assert.equal(stats.rankFor('ada'), 1);
  assert.equal(stats.rankFor('efe'), 1);
  assert.equal(stats.rankFor('mina'), 3);
  assert.equal(stats.rankFor('absent'), null);
  assert.equal(classStats({}).average, null);
});

test('individual entries for the same class book, date and question count form one class comparison', () => {
  const result = (percent, questionCount = 20) => ({ total: { percent, questionCount } });
  const first = { id: 'a', classId: 'c1', name: 'Patili Dostlarımız', date: '2026-12-14', updatedAt: '2026-12-14T09:00:00Z', results: { ada: result(85) } };
  const second = { id: 'b', classId: 'c1', name: 'PATİLİ DOSTLARIMIZ', date: '2026-12-14', updatedAt: '2026-12-14T09:02:00Z', results: { efe: result(95) } };
  const otherBook = { ...second, id: 'd', name: 'Başka Kitap', results: { mina: result(10) } };
  const otherDate = { ...second, id: 'e', date: '2026-12-15', results: { mina: result(10) } };
  const otherCount = { ...second, id: 'f', results: { mina: result(100, 10) } };
  const normalize = value => String(value || '').toLocaleUpperCase('tr-TR').replaceAll('İ', 'I').trim();
  const stats = bookClassStats([first, second, otherBook, otherDate, otherCount], first, normalize);
  assert.equal(stats.count, 2);
  assert.equal(stats.average, 90);
  assert.equal(stats.rankFor('ada'), 2);
  assert.equal(stats.rankFor('efe'), 1);
});
