const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const E = require(path.join(__dirname, '..', 'js', 'etkinlik-motoru.js'));

test('lines with =, tab or dash become pairs; blanks and duplicates are dropped', () => {
  const pairs = E.parseLines('Kedi = Yavru kedi\n\nSiyah\tKara\nAk - Beyaz\nKedi = Yavru kedi\n  Sadece soru  \n6 × 7 = 42');
  assert.deepEqual(pairs, [['Kedi', 'Yavru kedi'], ['Siyah', 'Kara'], ['Ak', 'Beyaz'], ['Sadece soru', ''], ['6 × 7', '42']]);
  assert.equal(E.parseLines(Array.from({ length: 60 }, (_, i) => 's' + i + '=c' + i).join('\n')).length, E.MAX_PAIRS);
});

test('template status explains what is missing', () => {
  const three = E.normalize({ p: [['a', '1'], ['b', '2'], ['c', '3']] });
  assert.equal(E.templateStatus(three, 'eslestirme').ok, true);
  assert.equal(E.templateStatus(three, 'test').ok, false);
  assert.match(E.templateStatus(three, 'test').reason, /4 farklı cevap/);
  const noAnswers = E.normalize({ p: [['a', ''], ['b', '']] });
  assert.equal(E.templateStatus(noAnswers, 'cark').ok, true);
  assert.equal(E.templateStatus(noAnswers, 'hafiza').ok, false);
});

test('share code round-trips Turkish text and rejects garbage', () => {
  const act = { t: 'Eş anlamlı: ğüşiöç', g: '3', m: 'test', p: [['Siyah', 'Kara'], ['<b>x</b>', 'Ak']] };
  const back = E.decode(E.encode(act));
  assert.equal(back.t, act.t);
  assert.deepEqual(back.p, act.p);
  assert.equal(back.m, 'test');
  assert.equal(E.decode('%%%'), null);
  assert.equal(E.decode(E.encode({ t: 'boş', p: [] })), null);
  assert.equal(E.normalize({ m: 'kotu', g: '12', p: [['a', 'b']] }).m, '');
  assert.match(E.shareUrl(act), /^https:\/\/kemalogretmenim\.com\.tr\/ogretmen\/etkinlik-olusturucu\.html#e=[A-Za-z0-9_-]+$/);
});

test('quiz questions have four distinct options including the answer', () => {
  const act = E.normalize(E.EXAMPLES[1]);
  const qs = E.quizQuestions(act, 7);
  assert.equal(qs.length, act.p.length);
  qs.forEach((q) => {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    const pair = act.p.find((p) => p[0] === q.q);
    assert.equal(q.options[q.answer], pair[1]);
  });
  assert.deepEqual(E.quizQuestions(act, 7), qs, 'same seed, same order');
});

test('matching rounds cover every pair once and avoid tiny last rounds', () => {
  const act = E.normalize({ p: Array.from({ length: 17 }, (_, i) => ['s' + i, 'c' + i]) });
  const rounds = E.matchingRounds(act, 3);
  const ids = rounds.flatMap((r) => r.left.map((p) => p.id)).sort((a, b) => a - b);
  assert.deepEqual(ids, Array.from({ length: 17 }, (_, i) => i));
  rounds.forEach((r) => { assert.ok(r.left.length >= 3); assert.equal(r.right.length, r.left.length); });
});

test('memory cards come in question/answer pairs', () => {
  const cards = E.memoryCards(E.normalize(E.EXAMPLES[2]), 5);
  assert.equal(cards.length, 16);
  const byPair = {};
  cards.forEach((c) => { (byPair[c.pair] = byPair[c.pair] || []).push(c.side); });
  Object.values(byPair).forEach((sides) => assert.deepEqual(sides.sort(), ['a', 'q']));
});
