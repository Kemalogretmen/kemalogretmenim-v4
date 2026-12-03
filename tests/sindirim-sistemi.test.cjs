const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const { parseHTML } = require('linkedom');

test('Sindirim simülasyonu WebGL açılamasa da organları, durakları ve emilimi çalıştırır', () => {
  const { window, document } = parseHTML(fs.readFileSync('ogretmen/sindirim-sistemi-3d.html', 'utf8'));
  const frames = new Map();
  let frameId = 0;
  let attempts = 0;
  const get = selector => document.querySelector(selector);
  get('#main-content').scrollIntoView = () => {};
  const context = vm.createContext({
    window, document, navigator: { hardwareConcurrency: 8 }, matchMedia: () => ({ matches: false }),
    requestAnimationFrame: fn => (frames.set(++frameId, fn), frameId),
    cancelAnimationFrame: id => frames.delete(id),
    DigestiveEngine3D: { create() { attempts++; return { supported: false }; } },
  });
  for (const name of ['audio', 'data-content', 'data-activities', 'data-tests', 'schematic', 'app']) {
    vm.runInContext(fs.readFileSync(`js/sindirim-sistemi-3d/${name}.js`, 'utf8'), context, { filename: name });
  }

  assert.equal(attempts, 1);
  assert.equal(get('#glCanvas').hidden, true);
  assert.equal(get('#btnModel2D').getAttribute('aria-pressed'), 'true');
  assert.match(get('#renderStatus').textContent, /2B şema açık/);
  get('[data-jump="mide"]').click();
  assert.equal(get('#inspectorBody h2').textContent, 'Mide');
  assert.equal(get('[data-schematic-organ="mide"]').getAttribute('aria-pressed'), 'true');
  assert.ok(Number(get('#journeySlider').value) > 0);

  get('#btnEatFood').click();
  assert.equal(get('#btnPlayPause').getAttribute('aria-pressed'), 'true');
  const advance = now => {
    const pending = [...frames];
    for (const [id, tick] of pending) { frames.delete(id); tick(now); }
  };
  advance(0);
  advance(80);
  assert.ok(Number(get('#journeySlider').value) > 0);
  get('#nav-lesson').click();
  assert.equal(frames.size, 0);
  assert.equal(get('#tab-sim').hidden, true);
  get('#nav-sim').click();
  get('[data-scene="villus"]').click();
  get('#btnVillusFlat').click();
  assert.equal(get('[data-schematic-scene="villus"]').hasAttribute('hidden'), false);
  assert.ok(get('#digestionSchematic').classList.contains('show-flat-surface'));
  assert.equal(get('#btnPlayPause').getAttribute('aria-pressed'), 'false');
});
