const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../js/veli-karne-analiz.js');

const exam = (date, percent, classAverage, subjects, extra = {}) => ({ name: 'Deneme ' + date, date, total: { percent, ...extra }, class_average: classAverage, subjects });

test('summary computes mean, delta, class gap, trend slope and consistency in date order', () => {
  const exams = [exam('2026-12-01', 80, 70), exam('2026-10-01', 60, 65), exam('2026-11-01', 70, 68)];
  const s = A.summary(exams);
  assert.equal(s.count, 3);
  assert.equal(s.mean, 70);
  assert.equal(s.last, 80);
  assert.equal(s.delta, 10);
  assert.equal(s.slope, 10);
  assert.equal(s.vsClass, 2.3);
  assert.equal(s.best.total.percent, 80);
  assert.equal(s.worst.total.percent, 60);
  assert.equal(s.consistency, 'İstikrarlı');
});

test('levels follow the four-band scale', () => {
  assert.equal(A.level(92).label, 'Çok iyi');
  assert.equal(A.level(70).label, 'İyi');
  assert.equal(A.level(50).label, 'Orta');
  assert.equal(A.level(12).label, 'Geliştirilmeli');
  assert.equal(A.level(null), null);
});

test('subject analysis finds strengths, growth areas and Turkish-aware home tips', () => {
  const subj = (tr, mat, ing) => ({ 'Türkçe': { percent: tr, class_average: 70 }, 'Matematik': { percent: mat, class_average: 65 }, 'İngilizce': { percent: ing, class_average: 66 } });
  const exams = [exam('2026-10-01', 70, 66, subj(88, 70, 50)), exam('2026-11-01', 72, 67, subj(90, 74, 52)), exam('2026-12-01', 75, 68, subj(92, 80, 55))];
  const r = A.analyse({ exams, attendance: { present: 18, late: 1, absent: 1 }, books: [{ name: 'Kitap', percent: 90 }] });
  assert.equal(r.subjects[0].name, 'Türkçe');
  assert.equal(r.subjects[0].vsClass, 20);
  assert.deepEqual(r.split.strong.map(s => s.name), ['Türkçe', 'Matematik']);
  assert.deepEqual(r.split.growth.map(s => s.name), ['İngilizce']);
  assert.equal(r.tips[0].subject, 'İngilizce');
  assert.equal(r.attendance.rate, 95);
  assert.ok(r.insights.some(i => /yükseliş/.test(i.text)));
  assert.ok(r.insights.some(i => /İngilizce/.test(i.text) && i.tone === 'warn'));
});

test('answer analysis reports accuracy and blank rate; empty data stays safe', () => {
  const exams = [exam('2026-10-01', 60, null, null, { d: 12, y: 4, b: 4 }), exam('2026-11-01', 70, null, null, { d: 14, y: 2, b: 4 })];
  const ans = A.answers(exams);
  assert.equal(ans.total, 40);
  assert.equal(ans.accuracy, 81.3);
  assert.equal(ans.blankRate, 20);
  const empty = A.analyse({});
  assert.equal(empty.sum.count, 0);
  assert.equal(empty.answers, null);
  assert.deepEqual(empty.insights, []);
});

test('parent report page loads the analysis module and the view RPC adds subject class averages', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'veli-karne.html'), 'utf8');
  assert.ok(html.indexOf('veli-karne-analiz.js') < html.indexOf('/js/veli-karne.js'));
  const sql = fs.readFileSync(path.join(root, 'supabase-ajanda-veli-baglanti-20261217.sql'), 'utf8');
  assert.match(sql, /if sn >= 5 then sm := sm \|\| jsonb_build_object\('class_average'/);
});
