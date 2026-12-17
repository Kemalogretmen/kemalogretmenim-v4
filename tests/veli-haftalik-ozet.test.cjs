const test = require('node:test');
const assert = require('node:assert/strict');
const weekly = require('../js/veli-haftalik-ozet.js');

const TODAY = new Date(2026, 11, 17, 12, 0, 0); // Perşembe
const at = (d, h = 10) => new Date(2026, 11, d, h, 0, 0).toISOString();

function child(extra) {
  return Object.assign({
    id: 'l1', name: 'Ada Yıldız', firstName: 'Ada', grade: 3, classLabel: '3-A',
    assignments: [], progress: [], merit: [], content: []
  }, extra || {});
}

test('hafta pazartesi başlar, geçen hafta bir önceki pazartesi', () => {
  const r = weekly.weekRange(TODAY, 0);
  assert.equal(r.start.getDay(), 1);
  assert.equal(r.start.getDate(), 14);
  assert.equal(r.end.getDate(), 21);
  const p = weekly.weekRange(TODAY, -1);
  assert.equal(p.start.getDate(), 7);
  const sunday = weekly.weekRange(new Date(2026, 11, 20, 23), 0);
  assert.equal(sunday.start.getDate(), 14);
});

test('ödev, sınav, okuma ve liyakat haftaya göre özetlenir', () => {
  const s = weekly.compute(child({
    assignments: [
      { id: 'a1', title: 'Kesirler testi', due_at: at(16), status: 'active' },
      { id: 'a2', title: 'Okuma ödevi', due_at: at(15), status: 'active', content_ref: '/hizli-okuma/index.html?metinId=4' },
      { id: 'a3', title: 'Arşiv', due_at: at(15), status: 'archived' }
    ],
    progress: [{ assignment_id: 'a1', status: 'completed', completed_at: at(15) }],
    merit: [
      { points: 10, reason: 'Derse katılım', created_at: at(16) },
      { points: 5, reason: 'Derse katılım', created_at: at(17) },
      { points: 20, reason: 'Eski', created_at: at(9) }
    ],
    content: [
      { content_type: 'exam', subject: 'Matematik', score: 60, updated_at: at(14) },
      { content_type: 'exam', subject: 'Türkçe', score: 90, updated_at: at(15) },
      { content_type: 'exam', subject: 'Matematik', score: 50, updated_at: at(8) },
      { content_type: 'reading', updated_at: at(16), meta: { readingResult: { dakika_kelime: 82, anlama_yuzdesi: 80, hedef_hiz: 90 } } },
      { content_type: 'reading', updated_at: at(9), meta: { readingResult: { dakika_kelime: 70 } } },
      { content_type: 'game', updated_at: at(16) }
    ]
  }), { today: TODAY });
  const w = s.week;
  assert.equal(w.assignmentsDone, 1);
  assert.deepEqual(w.doneTitles, ['Kesirler testi']);
  assert.equal(w.pending.length, 1);
  assert.equal(w.pending[0].title, 'Okuma ödevi');
  assert.equal(w.pending[0].overdue, true);
  assert.equal(w.examAvg, 75);
  assert.equal(s.prev.examAvg, 50);
  assert.deepEqual(w.weakest, { subject: 'Matematik', avg: 60 });
  assert.equal(w.lastReading.wpm, 82);
  assert.equal(s.readingChange, 12);
  assert.equal(w.merit, 15);
  assert.deepEqual(w.praise, ['Derse katılım']);
  assert.equal(w.activeDays, 3);
  assert.match(s.headline, /3 gün çalıştı/);
  assert.match(s.headline, /25 puan yükseldi/);
  assert.match(s.activity.title, /Matematik/);
  assert.equal(s.activity.href, '/siniflar/3-sinif.html');
});

test('kayıt yoksa oyun, okuma yoksa okuma önerilir', () => {
  const empty = weekly.compute(child(), { today: TODAY });
  assert.match(empty.headline, /henüz kayıt yok/);
  assert.equal(empty.activity.title, '10 dakika sesli okuma');
  assert.equal(empty.activity.href, '/hizli-okuma/index.html?sinif=3');
  const examOnly = weekly.compute(child({ content: [{ content_type: 'exam', subject: 'Fen', score: 95, updated_at: at(15) }] }), { today: TODAY });
  assert.equal(examOnly.activity.title, '10 dakika sesli okuma');
  const good = weekly.compute(child({ content: [
    { content_type: 'reading', updated_at: at(15), meta: { readingResult: { dakika_kelime: 95, hedef_hiz: 90 } } }
  ] }), { today: TODAY });
  assert.equal(good.activity.href, '');
  assert.ok(good.activity.text.length > 20);
});

test('geçen hafta seçilebilir ve HTML güvenli üretilir', () => {
  const c = child({ name: '<b>Ada</b>', assignments: [{ id: 'x', title: 'Dış', due_at: at(15), status: 'active', content_ref: 'javascript:alert(1)' }] });
  const s = weekly.compute(c, { today: TODAY, offset: -1 });
  assert.equal(s.isCurrent, false);
  assert.equal(s.label, '7 Aralık–13 Aralık');
  const html = weekly.renderHtml(weekly.compute(c, { today: TODAY }), { children: [{ id: 'l1', name: 'A' }, { id: 'l2', name: 'B' }], selectedId: 'l2' });
  assert.ok(!html.includes('<b>Ada</b>'));
  assert.ok(!html.includes('javascript:'));
  assert.match(html, /data-pw-child/);
  assert.match(html, /value="l2" selected/);
  assert.match(html, /Evde 10 dakika/);
});
