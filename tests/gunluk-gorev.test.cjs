const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const G = require(path.join(root, 'js', 'gunluk-gorev.js'));

const day = (kinds) => ({ count: Object.values(kinds).reduce((a, b) => a + b, 0), kinds });

test('streak counts consecutive active days ending today', () => {
  const days = { '2026-12-15': day({ read: 1 }), '2026-12-16': day({ quiz: 1 }), '2026-12-17': day({ read: 2 }), '2026-12-18': day({ explore: 1 }) };
  const r = G.compute(days, '2026-12-18');
  assert.equal(r.streak, 4);
  assert.equal(r.activeToday, true);
  assert.equal(r.bestStreak, 4);
  assert.deepEqual(r.tasks.map((t) => t.done), [false, false, true]);
});

test('a streak survives until the end of the next day, then breaks', () => {
  const days = { '2026-12-16': day({ read: 1 }), '2026-12-17': day({ read: 1 }) };
  const pending = G.compute(days, '2026-12-18');
  assert.equal(pending.streak, 2);
  assert.equal(pending.activeToday, false);
  const broken = G.compute(days, '2026-12-19');
  assert.equal(broken.streak, 0);
  assert.equal(broken.bestStreak, 2);
});

test('streak crosses month and year boundaries', () => {
  const days = { '2026-12-30': day({ read: 1 }), '2026-12-31': day({ read: 1 }), '2027-01-01': day({ read: 1 }) };
  assert.equal(G.compute(days, '2027-01-01').streak, 3);
});

test('badges follow the stats: full day, three-day streak and first step', () => {
  const days = { '2026-12-16': day({ read: 1 }), '2026-12-17': day({ read: 1, quiz: 1, explore: 1 }), '2026-12-18': day({ quiz: 1 }) };
  const r = G.compute(days, '2026-12-18');
  const earned = r.badges.filter((b) => b.earned).map((b) => b.id);
  assert.deepEqual(earned.sort(), ['ilk-adim', 'seri-3', 'tam-gun']);
  assert.equal(r.week.length, 7);
  assert.equal(r.week[6].day, '2026-12-18');
});

test('empty history renders a start message and escapes nothing unsafe', () => {
  const r = G.compute({}, '2026-12-18');
  assert.equal(r.streak, 0);
  const html = G.renderHtml(r);
  assert.match(html, /Seriyi bugün başlat/);
  assert.match(html, /0 \/ 3 tamamlandı/);
});

test('content progress logs one activity day per live action, not for remote sync or silent edits', () => {
  const src = fs.readFileSync(path.join(root, 'js', 'content-progress.js'), 'utf8');
  assert.match(src, /if \(!\(patch && \(patch\.updatedAt \|\| patch\.silent\)\)\) \{\s*logActivityDay\(ownerId, type, status\);/);
  assert.match(src, /if \(kind === 'quiz' && status !== 'completed'\) return;/);
});
