const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');

const root = path.join(__dirname, '..');
const themeSource = fs.readFileSync(path.join(root, 'js/site-theme.js'), 'utf8');
const panelSource = fs.readFileSync(path.join(root, 'js/erisilebilirlik.js'), 'utf8');

function setup(saved = {}) {
  const { window: dom, document } = parseHTML('<!doctype html><html><head></head><body><div data-theme-control-slot></div><main><p>Metin</p></main></body></html>');
  const store = new Map(Object.entries(saved));
  const storage = {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
  };
  const window = {
    document, Event: dom.Event, CustomEvent: dom.CustomEvent,
    addEventListener: dom.addEventListener.bind(dom), dispatchEvent: dom.dispatchEvent.bind(dom),
    setTimeout: () => 0, clearTimeout: () => {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    location: { pathname: '/index.html', href: 'https://fixture.test/index.html', origin: 'https://fixture.test', search: '', hash: '' },
    localStorage: storage,
  };
  const context = vm.createContext({ window, document, localStorage: storage, console, Date, URL, CustomEvent: dom.CustomEvent });
  vm.runInContext(themeSource, context);
  return { window, document, store, context, html: document.documentElement };
}

test('saved accessibility preferences are applied before the page is drawn', () => {
  const h = setup({ 'kemal-erisilebilirlik': JSON.stringify({ size: '130', readable: true, motion: true, bogus: true }) });
  assert.equal(h.html.getAttribute('data-a11y-size'), '130');
  assert.ok(h.html.classList.contains('a11y-readable'));
  assert.ok(h.html.classList.contains('a11y-motion'));
  assert.ok(!h.html.classList.contains('a11y-contrast'));
  assert.ok(!h.html.classList.contains('a11y-bogus'));
});

test('broken or missing preferences never break the page', () => {
  const h = setup({ 'kemal-erisilebilirlik': '{bozuk' });
  assert.equal(h.html.getAttribute('data-a11y-size'), null);
  const unknown = setup({ 'kemal-erisilebilirlik': JSON.stringify({ size: '400' }) });
  assert.equal(unknown.html.getAttribute('data-a11y-size'), null);
});

test('the theme control offers the accessibility panel and the panel saves and resets choices', () => {
  const h = setup();
  h.window.kemalTheme.mountControls();
  const trigger = h.document.querySelector('[data-a11y-open]');
  assert.ok(trigger, 'accessibility button in the theme control');
  assert.equal(trigger.getAttribute('aria-haspopup'), 'dialog');
  vm.runInContext(panelSource, h.context);
  h.window.kemalA11y.open(trigger);
  const dialog = h.document.querySelector('.a11y-dialog');
  assert.ok(dialog);
  assert.equal(dialog.querySelectorAll('.a11y-size').length, 4);
  assert.equal(dialog.querySelectorAll('.a11y-toggle[role="switch"]').length, 5);
  dialog.querySelector('.a11y-size[data-size="150"]').dispatchEvent(new h.window.Event('click'));
  dialog.querySelector('.a11y-toggle[data-flag="contrast"]').dispatchEvent(new h.window.Event('click'));
  assert.deepEqual(JSON.parse(h.store.get('kemal-erisilebilirlik')), { size: '150', contrast: true });
  assert.equal(h.html.getAttribute('data-a11y-size'), '150');
  assert.ok(h.html.classList.contains('a11y-contrast'));
  assert.equal(dialog.querySelector('.a11y-toggle[data-flag="contrast"]').getAttribute('aria-checked'), 'true');
  assert.match(dialog.querySelector('.a11y-status').textContent, /en büyük.*yüksek kontrast/);
  dialog.querySelector('.a11y-reset').dispatchEvent(new h.window.Event('click'));
  assert.equal(h.store.has('kemal-erisilebilirlik'), false);
  assert.equal(h.html.getAttribute('data-a11y-size'), null);
  assert.ok(!h.html.classList.contains('a11y-contrast'));
});

test('accessibility styles keep canvas apps out of text zoom', () => {
  const css = fs.readFileSync(path.join(root, 'css/theme-control.css'), 'utf8');
  assert.match(css, /html\[data-a11y-size\] body:not\(:has\(canvas/);
  for (const flag of ['readable', 'spacing', 'contrast', 'motion', 'links']) assert.match(css, new RegExp('html\\.a11y-' + flag));
});
