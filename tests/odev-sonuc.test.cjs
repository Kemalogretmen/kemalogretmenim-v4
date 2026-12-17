const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const R = require(path.join(root, 'js', 'odev-sonuc.js'));

const examAssignment = {
  id: 'a1',
  content_type: 'exam',
  content_ref: '/sinav_sitesi/index.html?examId=ex-42',
  due_at: '2026-12-20',
  metadata: { contentId: 'ex-42', contentUid: 'exam:ex-42' },
};

test('href normalisation ignores index.html, .html and unrelated params', () => {
  assert.equal(R.normalizeHref('/sinav_sitesi/index.html?examId=ex-42&utm=x'), '/sinav_sitesi/?examId=ex-42');
  assert.equal(R.normalizeHref('https://kemalogretmenim.com.tr/dokuman.html?id=7&sinif=3'), '/dokuman?id=7');
  assert.equal(R.normalizeHref('/dokuman?id=7'), '/dokuman?id=7');
  assert.equal(R.normalizeHref('<iframe src="x">'), '');
});

test('remote exam row with score completes the assignment automatically', () => {
  const rows = [
    { id: 'r-old', user_id: 'u1', content_type: 'exam', content_id: 'ex-42', status: 'read', score: null, updated_at: '2026-12-10T10:00:00Z', detail_json: {} },
    { id: 'r1', user_id: 'u1', content_type: 'exam', content_id: 'ex-42', status: 'completed', score: 82.5, updated_at: '2026-12-18T09:00:00Z', detail_json: { meta: { resultSnapshot: {} } } },
    { id: 'r2', user_id: 'u1', content_type: 'exam', content_id: 'other', status: 'completed', score: 20, updated_at: '2026-12-19T09:00:00Z', detail_json: {} },
  ];
  const result = R.resolve(examAssignment, null, rows);
  assert.equal(result.done, true);
  assert.equal(result.auto, true);
  assert.equal(result.score, 82.5);
  assert.equal(result.record.remoteId, 'r1');
  assert.equal(result.late, false);
});

test('opening a tracked assignment is only "started" until a result exists', () => {
  const result = R.resolve(examAssignment, { status: 'started' }, []);
  assert.equal(result.done, false);
  assert.equal(result.state, 'started');
  assert.equal(result.score, null);
});

test('late completion is flagged against the due date', () => {
  const rows = [{ id: 'r1', user_id: 'u1', content_type: 'exam', content_id: 'ex-42', status: 'completed', score: 60, updated_at: '2026-12-22T09:00:00Z' }];
  const result = R.resolve(examAssignment, null, rows);
  assert.equal(result.done, true);
  assert.equal(result.late, true);
});

test('local records match by href when the assignment has no content id', () => {
  const assignment = { content_type: 'document', content_ref: 'https://kemalogretmenim.com.tr/dokuman.html?id=doc-9&sinif=2', metadata: {} };
  const local = [{ key: 'document:doc-9', type: 'document', id: 'doc-9', href: '/dokuman.html?id=doc-9', status: 'read', updatedAt: '2026-12-18T08:00:00Z', meta: {} }];
  const result = R.resolve(assignment, {}, local);
  assert.equal(result.done, true, 'opening a document counts as done');
});

test('reading assignment needs a completed record, reading text id comes from metinId', () => {
  const assignment = { content_type: 'reading', content_ref: '/hizli-okuma/index.html?metinId=55', metadata: {} };
  const opened = [{ key: 'reading:55', type: 'reading', id: '55', href: '/hizli-okuma/index.html?metinId=55', status: 'read', meta: {} }];
  assert.equal(R.resolve(assignment, {}, opened).done, false);
  const finished = [{ key: 'reading:55', type: 'reading', id: '55', status: 'completed', meta: { score: 91 } }];
  const result = R.resolve(assignment, {}, finished);
  assert.equal(result.done, true);
  assert.equal(result.score, 91);
});

test('manual completion still counts and keeps the teacher score', () => {
  const assignment = { content_type: 'game', content_ref: '/oyun/iframe-oyun.html?oyun=balon', metadata: {} };
  const result = R.resolve(assignment, { status: 'completed', score: 70, completed_at: '2026-12-18T10:00:00Z' }, []);
  assert.equal(result.done, true);
  assert.equal(result.auto, false);
  assert.equal(result.score, 70);
});

test('summary reports completion ratio, average and range', () => {
  const summary = R.summarize([
    { done: true, score: 80, state: 'completed' },
    { done: true, score: 60, state: 'completed', late: true },
    { done: false, score: null, state: 'started' },
    { done: false, score: null, state: 'assigned' },
  ]);
  assert.deepEqual(
    { total: summary.total, done: summary.done, started: summary.started, waiting: summary.waiting, late: summary.late, ratio: summary.ratio, average: summary.average, min: summary.min, max: summary.max },
    { total: 4, done: 2, started: 1, waiting: 1, late: 1, ratio: 50, average: 70, min: 60, max: 80 },
  );
});

test('assign link parameters accept only this site', () => {
  const ok = R.readAssignParams('?ata=1&icerik=%2Fdokuman.html%3Fid%3D7&tur=dokuman&kimlik=7&baslik=Kesirler');
  assert.deepEqual(ok, { href: '/dokuman.html?id=7', title: 'Kesirler', type: 'document', id: '7' });
  assert.equal(R.readAssignParams('?ata=1&icerik=https%3A%2F%2Fevil.example%2Fx'), null);
  assert.equal(R.readAssignParams('?icerik=%2Fdokuman.html'), null);
});

test('panels load the shared module and the teacher button is wired for teachers only', () => {
  const teacher = fs.readFileSync(path.join(root, 'ogretmen-paneli.html'), 'utf8');
  const student = fs.readFileSync(path.join(root, 'ogrenci-paneli.html'), 'utf8');
  assert.ok(teacher.indexOf('/js/odev-sonuc.js') < teacher.indexOf('/js/ogretmen-paneli.js'));
  assert.ok(student.indexOf('/js/odev-sonuc.js') < student.indexOf('/js/ogrenci-paneli.js'));
  const auth = fs.readFileSync(path.join(root, 'js', 'user-auth.js'), 'utf8');
  assert.match(auth, /profile\.role !== 'teacher'/);
  assert.match(auth, /\/js\/sinifima-ata\.js/);
  const panel = fs.readFileSync(path.join(root, 'js', 'ogretmen-paneli.js'), 'utf8');
  assert.match(panel, /applyAssignRequestFromUrl/);
  assert.match(panel, /!\(row\.result && row\.result\.done\)/, 'reminders skip students who already finished');
});
