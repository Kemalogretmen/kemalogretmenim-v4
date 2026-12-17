const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const A = require(path.join(root, 'ogretmen-ajandasi', 'sinav-analiz.js'));
const app = fs.readFileSync(path.join(root, 'ogretmen-ajandasi', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'ogretmen-ajandasi', 'index.html'), 'utf8');

test('topic lines accept ranges and one-topic-per-line lists', () => {
  assert.deepEqual(A.parseTopicLines('1-3: Kesirler\n5: Ölçme', 6), ['Kesirler', 'Kesirler', 'Kesirler', '', 'Ölçme', '']);
  assert.deepEqual(A.parseTopicLines('Kesirler\nÖlçme', 3), ['Kesirler', 'Ölçme', '']);
  assert.deepEqual(A.parseTopicLines('', 2), ['', '']);
  assert.equal(A.topicLinesText(['Kesirler', 'Kesirler', '', 'Ölçme']), '1-2: Kesirler\n4: Ölçme');
});

test('an exam without topics stays valid and is analysed without a topic table', () => {
  assert.equal(A.normalizeTopics(undefined, { Matematik: 'AB' }), null);
  assert.equal(A.normalizeTopics({ Matematik: ['', ''] }, { Matematik: 'AB' }), null);
  const sheet = { choices: 4, keys: { Matematik: 'AB' }, answers: { s1: { Matematik: 'AB' }, s2: { Matematik: 'A-' } } };
  const result = A.examAnalysis(sheet, { s1: 10, s2: 5 });
  assert.equal(result.subjects[0].hasTopics, false);
  assert.deepEqual(result.subjects[0].topics, []);
  assert.equal(result.subjects[0].questions.length, 2);
  assert.equal(result.subjects[0].questions[1].b, 1);
});

test('untagged questions are kept in a separate row instead of being dropped', () => {
  const sheet = { choices: 4, keys: { T: 'ABCD' }, topics: { T: ['Okuma', 'Okuma', '', ''] }, answers: { s1: { T: 'ABCA' }, s2: { T: 'AACD' } } };
  const rows = A.examAnalysis(sheet, {}).subjects[0].topics;
  const rest = rows.find(row => row.untagged);
  assert.equal(rest.name, A.UNTAGGED);
  assert.deepEqual(rest.questions, [3, 4]);
  assert.equal(rest.d + rest.y + rest.b, 4);
});

test('question statistics give difficulty, discrimination and key-check flags', () => {
  const students = [];
  for (let i = 0; i < 20; i++) students.push({ id: 's' + i, score: i, answer: (i >= 10 ? 'A' : 'B') + (i < 10 ? 'C' : 'D') });
  const [q1, q2] = A.questionStats('AC', students, 4);
  assert.equal(q1.p, 0.5);
  assert.equal(q1.r, 1);
  assert.equal(A.discriminationLabel(q1.r), 'Çok iyi');
  assert.ok(q2.r < 0);
  assert.ok(q2.flags.includes('anahtar'));
  assert.equal(A.difficultyLabel(0.95), 'Çok kolay');
});

test('discrimination is not reported for very small groups', () => {
  const few = [{ answer: 'A', score: 3 }, { answer: 'B', score: 1 }, { answer: 'A', score: 2 }];
  const [q] = A.questionStats('A', few, 4);
  assert.equal(q.r, null);
  assert.equal(q.n, 3);
});

test('topic rows summarise one student or the whole class', () => {
  const rows = A.topicRows('ABCD', ['K1', 'K1', 'K2', ''], ['AB-A', 'ACCD']);
  assert.deepEqual(rows.map(r => [r.name, r.d, r.y, r.b]), [['K1', 3, 1, 0], ['K2', 1, 0, 1]]);
});

test('count consistency flags rows whose D+Y+B differs from the class', () => {
  const rows = [1, 2, 3, 4].map(i => ({ id: 's' + i, subject: 'M', d: 10, y: 5, b: 5 }));
  rows.push({ id: 's5', subject: 'M', d: 10, y: 5, b: 3 });
  const out = A.countConsistency(rows);
  assert.equal(out[0].expected, 20);
  assert.deepEqual(out[0].outliers.map(x => x.id), ['s5']);
  assert.deepEqual(A.countConsistency(rows.slice(0, 2)), []);
});

test('ranking participation threshold modes', () => {
  assert.equal(A.participationThreshold(5, 'half'), 3);
  assert.equal(A.participationThreshold(5, 'all'), 5);
  assert.equal(A.participationThreshold(5, 'any'), 1);
  assert.equal(A.participationThreshold(0, 'half'), 0);
});

test('templates only carry exam settings', () => {
  A.TEMPLATES.forEach(t => {
    assert.ok(t.id && t.label && Array.isArray(t.subjects));
    assert.equal(t.results, undefined);
  });
});

test('agenda loads the analysis module and wires the new tools', () => {
  assert.ok(html.indexOf('sinav-analiz.js') > 0 && html.indexOf('sinav-analiz.js') < html.indexOf('app.js?'));
  assert.match(html, /data-report-mode="itemAnalysis"/);
  assert.match(html, /id="manualExamTemplate"/);
  assert.match(html, /id="rankingMinParticipation"/);
  assert.match(app, /if \(type === 'itemAnalysis'\)/);
  assert.match(app, /function opticalTopicRows\(/);
  assert.match(app, /function applyManualTemplate\(/);
  // Kazanım isteğe bağlı: boşsa answerSheet'e topics yazılmaz.
  assert.match(app, /normalizeTopics\(draft\.topics, keys\)/);
});
