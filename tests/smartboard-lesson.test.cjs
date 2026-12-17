const test = require('node:test');
const assert = require('node:assert/strict');
const Lesson = require('../js/smartboard-lesson.js');
const Studio = require('../js/smartboard-studio.js');

const pen = { kind: 'path', tool: 'pen', strokeColor: '#111111', size: 6, points: [{ x: 1, y: 2 }, { x: 30, y: 40 }] };

test('lesson files round-trip pages, title and paper settings', () => {
  const text = Lesson.serialize({ title: 'Kesirler', pages: [{ items: [pen] }, { items: [] }], pageIndex: 1, paper: 'grid', backgroundColor: '#fafafa' });
  assert.ok(Lesson.looksLikeLessonFile(text.slice(0, 60)));
  const doc = Lesson.parse(text);
  assert.equal(doc.title, 'Kesirler');
  assert.equal(doc.pages.length, 2);
  assert.equal(doc.pageIndex, 1);
  assert.equal(doc.paper, 'grid');
  assert.deepEqual(doc.pages[0].items[0], pen);
});

test('lesson parser rejects foreign, broken and unsafe files', () => {
  assert.throws(() => Lesson.parse('not json'), /okunamadı/);
  assert.throws(() => Lesson.parse(JSON.stringify({ kind: 'other', version: 1, pages: [{ items: [] }] })), /Geçersiz/);
  const bad = { kind: 'kemal-tahta-ders', version: 1, pages: [{ items: [{ kind: 'image', src: 'javascript:alert(1)', x: 0, y: 0, width: 10, height: 10 }] }] };
  assert.throws(() => Lesson.parse(JSON.stringify(bad)), /desteklenmeyen/);
  assert.equal(Lesson.looksLikeLessonFile('PK\u0003\u0004'), false);
  const doc = Lesson.parse(JSON.stringify({ kind: 'kemal-tahta-ders', version: 1, paper: '<x>', backgroundColor: 'red;', pages: [{ items: [] }], pageIndex: 99 }));
  assert.equal(doc.paper, 'white');
  assert.equal(doc.backgroundColor, '#ffffff');
  assert.equal(doc.pageIndex, 0);
});

test('lesson file names are ASCII so classroom browsers keep them', () => {
  const name = Lesson.fileName('Türkçe: Şiir / Çocuk Ğ İ ı');
  assert.match(name, /^[\x20-\x7e]+\.tahta$/);
  assert.match(name, /^Turkce Siir Cocuk G I i \d{4}-\d{2}-\d{2}\.tahta$/);
});

function circle(cx, cy, r, n = 48) { return Array.from({ length: n + 1 }, (_, i) => ({ x: cx + r * Math.cos(i / n * Math.PI * 2), y: cy + r * Math.sin(i / n * Math.PI * 2) })); }
function polyline(corners, steps = 12) {
  const out = [];
  for(let i = 0; i < corners.length - 1; i++) for(let s = 0; s < steps; s++) { const a = corners[i], b = corners[i + 1], t = s / steps; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  out.push(corners[corners.length - 1]); return out;
}

test('shape snapping recognises lines, circles, rectangles and triangles', () => {
  assert.equal(Lesson.recognizeShape(polyline([{ x: 0, y: 0 }, { x: 300, y: 120 }])).type, 'line');
  assert.equal(Lesson.recognizeShape(circle(200, 200, 90)).type, 'circle');
  const rect = Lesson.recognizeShape(polyline([{ x: 10, y: 10 }, { x: 310, y: 10 }, { x: 310, y: 190 }, { x: 10, y: 190 }, { x: 10, y: 12 }]));
  assert.equal(rect.type, 'rect');
  assert.deepEqual(rect.start, { x: 10, y: 10 });
  const tri = Lesson.recognizeShape(polyline([{ x: 100, y: 10 }, { x: 220, y: 200 }, { x: 0, y: 200 }, { x: 98, y: 14 }]));
  assert.equal(tri.type, 'polygon');
  assert.equal(tri.points.length, 4);
  assert.equal(Lesson.recognizeShape(polyline([{ x: 0, y: 0 }, { x: 6, y: 4 }])), null, 'tiny strokes stay as drawn');
  const scribble = Array.from({ length: 60 }, (_, i) => ({ x: i * 5, y: (i % 2) * 80 }));
  assert.equal(Lesson.recognizeShape(scribble), null, 'handwriting is never replaced');
});

test('snapped shapes become regular board items', () => {
  const stroke = { tool: 'pen', strokeColor: '#ef4444', size: 7 };
  const item = Lesson.shapeItem(Lesson.recognizeShape(circle(100, 100, 60)), stroke);
  assert.equal(item.kind, 'shape');
  assert.equal(item.tool, 'circle');
  assert.ok(Lesson.validItem(item));
});

test('palm rejection and pen pressure only react to real touch and pen data', () => {
  assert.equal(Lesson.isPalm({ pointerType: 'touch', width: 70, height: 60 }), true);
  assert.equal(Lesson.isPalm({ pointerType: 'touch', width: 12, height: 12 }), false);
  assert.equal(Lesson.isPalm({ pointerType: 'pen', width: 90, height: 90 }), false);
  assert.equal(Lesson.pressureWeight({ pointerType: 'mouse', pressure: 0.9 }), null);
  assert.equal(Lesson.pressureWeight({ pointerType: 'pen', pressure: 0.5 }), null, 'devices without pressure report 0.5');
  const light = Lesson.pressureWeight({ pointerType: 'pen', pressure: 0.1 }), firm = Lesson.pressureWeight({ pointerType: 'pen', pressure: 0.95 });
  assert.ok(light > 0 && firm > light);
});

test('every page template produces valid board items that fit the page', () => {
  assert.ok(Lesson.templates.length >= 7);
  for(const t of Lesson.templates) {
    const items = Lesson.template(t.id, 1200, 800);
    assert.ok(items.length > 0, t.id);
    items.forEach(item => assert.ok(Lesson.validItem(item), t.id + ' ' + item.kind));
  }
  assert.equal(Lesson.template('missing', 1200, 800), null);
});

test('studio catalog lists every tool once and search ignores Turkish letters', () => {
  const ids = Studio.catalog.map(t => t[0]);
  assert.equal(new Set(ids).size, ids.length);
  const grouped = Studio.groups.flatMap(g => g[1]);
  assert.deepEqual(grouped.slice().sort(), ids.slice().sort());
  assert.equal(Studio.fold('Öğrenci SEÇ'), 'ogrenci sec');
  assert.equal(Studio.fold('ZİL'), 'zil');
});

test('dice and wheel helpers stay in range and land on the chosen slice', () => {
  for(let i = 0; i < 200; i++) Studio.rollDice(3).forEach(v => assert.ok(v >= 1 && v <= 6));
  assert.equal(Studio.rollDice(9).length, 3);
  assert.equal(Studio.rollDice(0).length, 1);
  for(const n of [2, 5, 12]) {
    const slice = Math.PI * 2 / n;
    for(let k = 0; k < n; k++) assert.equal(Studio.wheelIndex(-(k * slice + slice / 2) - Math.PI * 8, n), k);
  }
});

test('board page script survives preview servers that inject code before </head> and </body>', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../ogretmen/beyaztahta.html'), 'utf8').toLowerCase();
  assert.equal(html.split('</head').length - 1, 1, 'only the real </head> tag');
  assert.equal(html.split('</body').length - 1, 1, 'only the real </body> tag');
  assert.ok(html.lastIndexOf('</script>') < html.indexOf('</body'), 'all scripts close before </body>');
});
