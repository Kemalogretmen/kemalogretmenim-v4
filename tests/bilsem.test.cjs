const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { parseHTML } = require('linkedom');

const rootDir = path.resolve(__dirname, '..');
const artwork = require(path.join(rootDir, 'bilsem/artwork.js'));
const bank = require(path.join(rootDir, 'bilsem/bank.js'));

// Wire globals for browser-style modules
global.BilsemArtwork = artwork;
global.BilsemBank = bank;
const visual = require(path.join(rootDir, 'bilsem/visual.js'));
global.BilsemVisual = visual;
const karne = require(path.join(rootDir, 'bilsem/karne.js'));

function makeMockCanvasContext() {
  const noop = () => {};
  return {
    save: noop, restore: noop, translate: noop, scale: noop, rotate: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, ellipse: noop, quadraticCurveTo: noop, bezierCurveTo: noop, rect: noop,
    fill: noop, stroke: noop, clip: noop,
    fillRect: noop, strokeRect: noop, fillText: noop, clearRect: noop, drawImage: noop,
    setLineDash: noop,
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineJoin: '', lineCap: '',
    font: '', textAlign: '', textBaseline: ''
  };
}

test('BİLSEM catalog provides 8 progressive exams and 4 extra practice sets per grade', () => {
  assert.equal(bank.catalog.length, 36);
  assert.equal(bank.TYPES_LIST.length, 12);
  assert.equal(Object.keys(bank.PILLARS).length, 4);

  for (const grade of [1, 2, 3]) {
    const gradeExams = bank.catalog.filter(e => e.grade === grade);
    assert.equal(gradeExams.length, 12);
    assert.deepEqual(gradeExams.map(e => e.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    assert.deepEqual(gradeExams.slice(0, 8).map(e => e.level), [1, 2, 3, 4, 5, 6, 7, 8]);
    // Exam size progresses from 30 up to 60
    assert.equal(gradeExams[0].count, 30);
    assert.equal(gradeExams[7].count, 60);
    assert.deepEqual(gradeExams.filter(e => e.practice).map(e => [e.count, e.minutes]),
      [[40, 42], [42, 45], [45, 45], [48, 48]]);
    gradeExams.forEach(exam => {
      assert.equal(exam.testedTypes.length, 12, `${exam.id} must test all 12 ability domains`);
    });
  }
});

test('all 1,593 questions are globally unique, valid, and escalate in difficulty', () => {
  const seen = new Set();
  let total = 0;
  const avgDiffByExam = {};

  for (const exam of bank.catalog) {
    const questions = bank.questionsFor(exam.id);
    assert.equal(questions.length, exam.count, `Question count mismatch for ${exam.id}`);

    const waveDiffs = [[], [], []];
    questions.forEach((q, idx) => {
      total++;
      assert.equal(q.options.length, 4, `${q.id} must have 4 options`);
      assert.ok(q.answer >= 0 && q.answer <= 3, `${q.id} valid answer index`);
      assert.ok(q.prompt && q.prompt.length > 6, `${q.id} prompt`);
      assert.ok(q.explanation && q.explanation.length > 8, `${q.id} explanation`);
      assert.ok(bank.TYPE_META[q.type], `${q.id} known type`);
      assert.ok(bank.PILLARS[q.pillar], `${q.id} known pillar`);

      // Verify all 4 options are distinct
      const optKeys = new Set(q.options.map(o => JSON.stringify(o)));
      assert.equal(optKeys.size, 4, `${q.id} options must be distinct`);

      // Verify memory questions include exposure and cue
      if (q.type === 'memory') {
        assert.ok(q.cue, `${q.id} memory cue`);
        assert.ok(q.exposure >= 6 && q.exposure <= 10, `${q.id} memory exposure`);
      }

      // Global uniqueness
      const fp = JSON.stringify([q.type, q.prompt, q.visual, q.cue, q.options[q.answer]]);
      assert.equal(seen.has(fp), false, `Duplicate question detected: ${q.id}`);
      seen.add(fp);

      waveDiffs[q.wave].push(q.difficulty);
    });

    const mean = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
    assert.ok(mean(waveDiffs[0]) < mean(waveDiffs[2]), `${exam.id} difficulty must ramp from wave 0 to wave 2`);
    avgDiffByExam[exam.id] = mean(questions.map(q => q.difficulty));
  }

  assert.equal(total, 1593);

  // Verify difficulty increases from Deneme 1 to Deneme 8 in each grade, and Grade 1 < Grade 2 < Grade 3
  for (const grade of [1, 2, 3]) {
    assert.ok(avgDiffByExam[`${grade}-1`] < avgDiffByExam[`${grade}-5`]);
    assert.ok(avgDiffByExam[`${grade}-5`] < avgDiffByExam[`${grade}-8`]);
  }
  assert.ok(avgDiffByExam['1-4'] < avgDiffByExam['2-4']);
  assert.ok(avgDiffByExam['2-4'] < avgDiffByExam['3-4']);
});

test('new sets preserve the full question content and order of all 24 original exams', () => {
  const original = bank.catalog.filter(e => e.number <= 8).flatMap(e => bank.questionsFor(e.id));
  const digest = createHash('sha256').update(JSON.stringify(original)).digest('hex');
  assert.equal(digest, 'd353131f93bc6c868658483206889f4d2bf3a2cc4e850d21e510586bfd5a1abf');
});

test('extra practice answer keys match their visual rules', () => {
  for (const grade of [1, 2, 3]) {
    const covered = new Set();
    const nets = [[3, 5, 4, 0, 2, 1], [3, 4, 5, 0, 1, 2]];
    for (const exam of bank.catalog.filter(e => e.grade === grade && e.practice)) {
      for (const q of bank.questionsFor(exam.id)) {
        const picture = q.visual || q.cue;
        const answer = q.options[q.answer];
        covered.add(picture?.frontEdge ? 'topPlan' : picture?.kind);
        if (picture?.kind === 'tokenStrip') {
          assert.deepEqual(answer.tokens, picture.tokens, q.id);
        } else if (picture?.kind === 'photoCode') {
          const key = new Map(picture.entries);
          assert.deepEqual(answer.tokens, picture.items.map(id => key.get(id)), q.id);
        } else if (picture?.kind === 'photo') {
          assert.equal(answer.id, picture.id, q.id);
          assert.ok(picture.crop > 0 && picture.crop < 200, q.id);
        } else if (picture?.kind === 'photoGrid' && picture.marked.length) {
          const [a, b] = picture.marked;
          const expected = picture.items.slice();
          [expected[a], expected[b]] = [expected[b], expected[a]];
          assert.deepEqual(answer.items, expected, q.id);
        } else if (picture?.frontEdge) {
          assert.deepEqual(answer.cells, picture.topColors, q.id);
          assert.ok(q.options.every(option => option.frontEdge), q.id);
        } else if (picture?.kind === 'cubeNet' && picture.highlighted.length === 1) {
          const firstNet = picture.positions.some(([x, y]) =>
            picture.positions.filter(([u, v]) => Math.abs(u - x) + Math.abs(v - y) === 1).length === 4);
          const opposite = nets[Number(!firstNet)][picture.highlighted[0]];
          assert.deepEqual(answer.cells, [picture.faces[opposite]], q.id);
        } else if (picture?.kind === 'numberTable') {
          const cells = picture.cells.map(x => x === '?' ? Number(answer.text) : x);
          const dx = cells[1] - cells[0];
          const dy = cells[3] - cells[0];
          assert.ok(dx > 0 && dy > dx, q.id);
          assert.ok(cells.every((cell, i) => cell === cells[0] + i % 3 * dx + Math.floor(i / 3) * dy), q.id);
        }
      }
    }
    for (const kind of ['tokenStrip', 'photoCode', 'photo', 'photoGrid', 'topPlan', 'cubeNet', 'numberTable']) {
      assert.ok(covered.has(kind), `Grade ${grade}: ${kind}`);
    }
  }
});

test('object analogies use a shared relation or a specific clue and preserve answer positions', () => {
  const key = bank.questionsFor('1-1')[13];
  assert.equal(key.visual.objectId, 'key');
  assert.match(key.prompt, /açmak/);
  assert.equal(key.options[key.answer].objectId, 'padlock');

  const nesting = bank.questionsFor('1-8')[36];
  assert.equal(nesting.visual.kind, 'analogy');
  assert.equal(nesting.visual.a.objectId, 'bee');
  assert.equal(nesting.visual.b.objectId, 'honeycomb');
  assert.equal(nesting.visual.c.objectId, 'bird');
  assert.equal(nesting.options[nesting.answer].objectId, 'nest');
});

test('visual renderer draws every visual, memory cue, and option across all 1,593 questions cleanly', () => {
  const { document } = parseHTML('<!doctype html><html><body></body></html>');
  const origCreate = document.createElement.bind(document);
  document.createElement = tag => {
    const el = origCreate(tag);
    if (tag === 'canvas') el.getContext = () => makeMockCanvasContext();
    return el;
  };
  global.document = document;

  let renderedCount = 0;
  for (const exam of bank.catalog) {
    for (const q of bank.questionsFor(exam.id)) {
      if (q.cue) {
        const node = visual.render(q.cue, false);
        assert.ok(node, `cue render failed on ${q.id}`);
        renderedCount++;
      }
      if (q.visual) {
        const node = visual.render(q.visual, false);
        assert.ok(node, `visual render failed on ${q.id}`);
        renderedCount++;
      }
      for (const opt of q.options) {
        const node = visual.render(opt, true);
        assert.ok(node, `option render failed on ${q.id}`);
        renderedCount++;
      }
    }
  }
  const qmark = visual.render({ kind: 'questionMark' }, false);
  assert.ok(qmark);
  assert.ok(renderedCount > 5000);
});

test('Karne analytics compute pillar scores, 12-domain mastery, timing insights, and printable DOM cleanly', () => {
  const exam = bank.catalog.find(e => e.id === '2-5');
  const questions = bank.questionsFor(exam.id);
  // Mix of correct, rushed wrong, careful wrong, and blank answers
  const answers = questions.map((q, i) => {
    if (i % 10 === 0) return null; // blank
    if (i % 4 === 0) return (q.answer + 1) % 4; // wrong
    return q.answer; // correct
  });
  const timingsMs = questions.map((_, i) => (i % 4 === 0 ? 3000 : 16000));

  const report = karne.computeReport(exam, questions, answers, timingsMs, {
    studentName: 'Ali Demir',
    mode: 'real',
    timedOut: false,
    elapsedSec: 720
  });

  assert.equal(report.total, 48);
  assert.equal(report.correct + report.wrong + report.blank, 48);
  assert.equal(report.pillarStats.length, 4);
  assert.equal(report.domainStats.length, 12);
  assert.equal(report.waveStats.length, 3);
  assert.ok(report.score100 >= 0 && report.score100 <= 100);
  assert.ok(report.timing.rushedWrong >= 5, 'detects rushed wrong answers (<5s)');
  assert.equal(report.studentName, 'Ali Demir');
  assert.ok(report.recommendedExam, 'provides a recommended next exam');

  // Render full Karne into linkedom container
  const { document } = parseHTML('<!doctype html><html><body><main id="res"></main></body></html>');
  const origCreate = document.createElement.bind(document);
  document.createElement = tag => {
    const el = origCreate(tag);
    if (tag === 'canvas') el.getContext = () => makeMockCanvasContext();
    return el;
  };
  global.document = document;
  global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

  const container = document.getElementById('res');
  karne.renderKarne(container, report, questions, answers, timingsMs);

  assert.ok(container.querySelector('.karne-radar-svg'), 'renders SVG radar chart');
  assert.ok(container.querySelector('.karne-table tbody tr'), 'renders 12-domain performance rows');
  assert.equal(container.querySelectorAll('.karne-table tbody tr').length, 12);
  assert.ok(container.querySelector('#karne-print-btn'), 'renders print/PDF button');
  assert.ok(container.textContent.includes('Ali Demir'));
  assert.equal(container.querySelector('#karne-review').hasAttribute('open'), false);
  assert.equal(container.querySelectorAll('.karne-q-card').length, 0, 'question review draws only when requested');
  container.querySelector('.karne-filter[data-filter="wrong"]').click();
  assert.ok(container.querySelectorAll('.karne-q-card').length > 0, 'renders visual question review cards');
});

test('HTML pages include BİLSEM exam controls and updated practice assets', () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, 'bilsem/index.html'), 'utf8');
  const denemeHtml = fs.readFileSync(path.join(rootDir, 'bilsem/deneme.html'), 'utf8');

  assert.ok(indexHtml.includes('/bilsem/artwork.js?v=3'));
  assert.ok(indexHtml.includes('/bilsem/bank.js?v=5'));
  assert.ok(indexHtml.includes('/bilsem/karne.js?v=3'));
  assert.ok(indexHtml.includes('/bilsem/catalog.js?v=4'));
  assert.ok(indexHtml.includes('data-tier="practice"'));

  assert.ok(denemeHtml.includes('/bilsem/visual.js?v=4'));
  assert.ok(denemeHtml.includes('id="stimulus-card"'));
  assert.ok(denemeHtml.includes('id="next-btn"'));
  assert.ok(denemeHtml.includes('id="question-scroll"'));
  assert.ok(denemeHtml.includes('id="student-name-input"'));
  assert.ok(denemeHtml.includes('/bilsem/sound.js?v=2'));
  assert.ok(denemeHtml.includes('/bilsem/karne.js?v=3'));
});
