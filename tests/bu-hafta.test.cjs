const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const W = require(path.join(__dirname, '..', 'js', 'bu-hafta.js'));
const d = (s) => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };

test('school week counts term weeks and skips the mid-term break', () => {
  assert.deepEqual(W.schoolStatus(d('2026-09-14')).week, 1);
  assert.equal(W.schoolStatus(d('2026-11-10')).week, 9);
  assert.equal(W.schoolStatus(d('2026-11-18')).type, 'break');
  assert.equal(W.schoolStatus(d('2026-11-23')).week, 10, 'break week is not counted');
  assert.equal(W.schoolStatus(d('2027-02-08')).name, '2. dönem');
  assert.equal(W.schoolStatus(d('2027-07-01')).type, 'after');
});

test('next milestone is the report-card day during the first term', () => {
  const st = W.schoolStatus(d('2026-12-17'));
  assert.equal(st.next.name, 'Karne günü');
  assert.equal(st.next.days, 36);
});

test('special days resolve fixed, ranged and rule-based dates', () => {
  const names = (t) => W.specialDaysForWeek(d(t)).map((x) => x.name);
  assert.ok(names('2026-12-17').includes('Tutum, Yatırım ve Türk Malları Haftası'));
  assert.ok(names('2026-12-08').includes('İnsan Hakları ve Demokrasi Haftası'));
  assert.ok(names('2027-03-30').includes('Kütüphaneler Haftası'));
  const mothers = W.specialDaysForWeek(d('2027-05-05')).find((x) => x.name === 'Anneler Günü');
  assert.equal(mothers.start, '2027-05-09');
  assert.ok(names('2027-01-12').includes('Enerji Tasarrufu Haftası'));
});

test('teacher plan outcomes come only from date ranges in the uploaded yearly plan', () => {
  const store = { getItem: () => JSON.stringify({ yillikPlanlar: { Matematik: [
    { hafta: 13, kazanim: 'MAT.3.1.4 Kesirleri tanır', tarihStart: '2026-12-14T00:00:00', tarihEnd: '2026-12-18T23:00:00' },
    { hafta: 14, kazanim: 'Sonraki hafta', tarihStart: '2026-12-21T00:00:00', tarihEnd: '2026-12-25T23:00:00' },
  ], Türkçe: [{ hafta: 13, kazanim: 'Tarihsiz satır' }] } }) };
  assert.deepEqual(W.planOutcomes(d('2026-12-17'), store), [{ subject: 'Matematik', text: 'MAT.3.1.4 Kesirleri tanır' }]);
  assert.deepEqual(W.planOutcomes(d('2026-12-17'), { getItem: () => null }), []);
});

test('rendered strip escapes plan text', () => {
  const html = W.renderHtml(d('2026-12-17'), { outcomes: [{ subject: '<b>', text: '<script>' }] });
  assert.ok(!html.includes('<script>'));
  assert.match(html, /1\. dönem, 13\. hafta/);
});

test('upcoming special days are sorted, mark the current week and give stable anchors', () => {
  const list = W.upcomingSpecialDays(d('2026-12-17'), 40);
  assert.ok(list.length >= 20);
  assert.equal(list[0].current, true, 'the running week comes first');
  assert.equal(list[0].daysLeft, 0);
  for (let i = 1; i < list.length; i += 1) assert.ok(list[i - 1].start <= list[i].start, 'sorted by start');
  assert.ok(list.every((item) => /^[a-z0-9-]+$/.test(item.slug)), 'ASCII slug for page anchors');
  assert.equal(W.slug('İstiklâl Marşı’nın Kabulü'), 'istiklal-marsi-nin-kabulu');
  assert.ok(list.every((item) => item.end >= '2026-12-17'), 'past days are left out');
});

test('renderHtml links to the full special days page', () => {
  const html = W.renderHtml(d('2026-12-17'), {});
  assert.match(html, /href="\/belirli-gunler\.html"/);
});
