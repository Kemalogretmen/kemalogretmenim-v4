const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const S = require(path.join(__dirname, '..', 'js', 'sosyal-kanit.js'));
const ROOT = path.join(__dirname, '..');

test('content path matches the analytics page_path format and rejects odd ids', () => {
  assert.equal(S.contentPath('/dokuman.html', '?id=12&sinif=3'), '/dokuman.html?id=12');
  assert.equal(S.contentPath('/sinav_sitesi/index.html', '?examId=abc_1'), '/sinav_sitesi/index.html?examId=abc_1');
  assert.equal(S.contentPath('/dokuman.html', '?id=<script>'), '');
  assert.equal(S.contentPath('/hakkimda.html', '?id=1'), '');
});

test('activity text hides small numbers', () => {
  assert.equal(S.activityText({ recent: 4, month: 9 }), '');
  assert.equal(S.activityText({ recent: 34, month: 80 }), 'Bu hafta 34 kişi inceledi');
  assert.equal(S.activityText({ recent: 0, month: 1250 }), 'Son 30 günde 1.250 kişi inceledi');
  assert.equal(S.activityText(null), '');
});

test('popular items prefer content feed titles and skip untitled or foreign rows', () => {
  const rows = [
    { page_path: '/dokuman.html?id=12', page_title: 'Eski | Kemal Öğretmenim', visitors: 40 },
    { page_path: '/oyun/iframe-oyun.html?id=balon', page_title: '🎮 Balon Patlat | Kemal Öğretmenim', visitors: 9 },
    { page_path: '/dokuman.html?id=7', page_title: 'Doküman yükleniyor…', visitors: 8 },
    { page_path: '/admin/index.html?id=1', page_title: 'Panel', visitors: 99 },
    { page_path: '/dokuman.html?id=9', page_title: '', visitors: 5 },
    { page_path: '/dokuman.html?id=10', page_title: 'Doküman Görüntüleyici | Kemal Öğretmenim', visitors: 50 },
    { page_path: '/hizli-okuma/index.html?metinId=5', page_title: '📖 Hızlı Okuma — Kemal Öğretmenim', visitors: 6 }
  ];
  const feed = [{ href: '/dokuman.html?id=12', title: 'Kesirler çalışma kağıdı', contentTypeLabel: 'Dokümanlar', gradeLabel: '3. Sınıf' }];
  const items = S.popularItems(rows, feed);
  assert.deepEqual(items.map((i) => i.title), ['Kesirler çalışma kağıdı', 'Balon Patlat']);
  assert.equal(items[0].grade, '3. Sınıf');
  assert.equal(items[1].type, 'Oyun');
});

test('popular list escapes titles', () => {
  const html = S.renderPopularHtml([{ href: '/dokuman.html?id=1', title: '<b>x</b>', type: 'Doküman', grade: '', visitors: 12 }]);
  assert.ok(!html.includes('<b>x</b>'));
  assert.match(html, /12 kişi/);
});

test('SQL returns only aggregate counts with a small-number floor', () => {
  const sql = fs.readFileSync(path.join(ROOT, 'supabase-sosyal-kanit-20261218.sql'), 'utf8');
  assert.match(sql, /security definer/);
  assert.match(sql, /recent >= 3/);
  assert.match(sql, /visitors >= 3/);
  assert.doesNotMatch(sql, /returns table \([^)]*session_id/);
  assert.match(sql, /grant execute on function public\.get_page_activity\(text\[\], integer\) to anon, authenticated/);
});
