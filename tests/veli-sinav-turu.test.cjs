const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const A = require(path.join(root, 'js', 'veli-karne-analiz.js'));
const sql = fs.readFileSync(path.join(root, 'supabase-ajanda-veli-baglanti-20261217.sql'), 'utf8');
const share = fs.readFileSync(path.join(root, 'ogretmen-ajandasi', 'veli-baglanti.js'), 'utf8');

const exam = (name, date, percent, category) => ({ name, date, total: { percent }, ...(category ? { category } : {}) });

test('parent report trend uses one exam type when several are shared', () => {
  const exams = [exam('D1', '2026-10-01', 60, 'general'), exam('Y1', '2026-10-05', 95, 'other'), exam('D2', '2026-11-01', 70, 'general'), exam('D3', '2026-12-01', 80, 'general')];
  const main = A.primaryExams(exams);
  assert.equal(main.partial, true);
  assert.equal(main.category, 'general');
  assert.deepEqual(main.list.map(e => e.name), ['D1', 'D2', 'D3']);
  const R = A.analyse({ exams });
  assert.equal(R.sum.count, 3);
  assert.equal(R.sum.mean, 70);
  assert.match(R.trendLabel, /genel deneme/);
});

test('old links without category information keep the previous behaviour', () => {
  const exams = [exam('A', '2026-10-01', 60), exam('B', '2026-11-01', 80)];
  assert.equal(A.primaryExams(exams).partial, false);
  assert.equal(A.analyse({ exams }).sum.count, 2);
  // Tek türde de filtre yok.
  assert.equal(A.primaryExams(exams.map(e => ({ ...e, category: 'general' }))).partial, false);
});

test('database keeps an optional exam type filter and mirrors the agenda category rule', () => {
  assert.match(sql, /jsonb_typeof\(p_fields -> 'categories'\) = 'array'/);
  assert.match(sql, /x in \('general', 'individual', 'bilsem', 'subject', 'other'\)/);
  assert.match(sql, /create or replace function public\.agenda_exam_category\(e jsonb\)/);
  assert.match(sql, /if jsonb_typeof\(f -> 'categories'\) = 'array' and not \(f -> 'categories'\) \? cat then continue; end if;/);
  assert.match(sql, /revoke all on function public\.agenda_exam_category\(jsonb\) from public, anon, authenticated;/);
});

test('share dialog sends the type filter only when some types are unticked', () => {
  assert.match(share, /data-vb-cat="\$\{k\}"/);
  assert.match(share, /if \(kind === 'view' && cats\.length < CATEGORY_LABELS\.length\) fields\.categories = cats;/);
});
