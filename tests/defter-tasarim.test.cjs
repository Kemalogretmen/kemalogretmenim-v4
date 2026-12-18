const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('Kareli Defter: ana sayfa defter.css dosyasını en son yükler ve gövdede defter sınıfı var', () => {
  const html = read('index.html');
  const links = html.split('\n').filter((line) => /rel="stylesheet"/.test(line));
  assert.match(links.at(-1), /\/css\/defter\.css/);
  assert.match(html, /<body class="home-platform defter">/);
  assert.doesNotMatch(html, /tek bir platform/);
});

test('Kareli Defter: yazı tipleri yerelde, lisans dosyaları yanında', () => {
  for (const f of ['shantell-sans-tr.woff2', 'playpen-sans-tr.woff2', 'OFL-shantell-sans.txt', 'OFL-playpen-sans.txt']) {
    assert.ok(fs.existsSync(path.join(ROOT, 'fonts/defter', f)), f);
  }
  const css = read('css/defter.css');
  assert.match(css, /url\('\/fonts\/defter\/shantell-sans-tr\.woff2'\)/);
  assert.match(css, /url\('\/fonts\/defter\/playpen-sans-tr\.woff2'\)/);
  assert.doesNotMatch(css, /fonts\.googleapis/);
  assert.doesNotMatch(css, /!important[^;]*font-family|font-family[^;]*!important/, 'erişilebilirlik panelinin okunaklı yazı seçimi ezilmemeli');
});

test('Kareli Defter: sınıf sayfaları defter düzeninde, ders bağlantıları korunuyor', () => {
  for (const [page, grade] of [['1-sinif', 1], ['2-sinif', 2], ['3-sinif', 3], ['4-sinif', 4], ['ortaokul', null]]) {
    const html = read('siniflar/' + page + '.html');
    assert.match(html, /<body class="defter sinif-sayfa">/, page);
    assert.match(html, /\/css\/defter\.css/, page);
    assert.match(html, /class="d-okuma-notu"/, page);
    assert.match(html, /href="\/oyun\/oyunlar\.html" class="sp-card/, page);
    if (grade) {
      assert.match(html, new RegExp('href="/hizli-okuma/index\\.html\\?sinif=' + grade + '"'), page);
      assert.match(html, new RegExp('ders\\.html\\?sinif=' + grade + '&(amp;)?ders=matematik'), page);
    }
    assert.doesNotMatch(html, /sp-card-em/, page);
  }
});

test('Kareli Defter: tema betiği defteri tüm sayfalara ekler, ajanda/okuma ekranı/sınav çözme hariç', () => {
  const vm = require('node:vm');
  const { parseHTML } = require('linkedom');
  const source = read('js/site-theme.js');
  const run = (pathname, htmlAttr = '') => {
    const { window: dom, document } = parseHTML('<!doctype html><html' + htmlAttr + '><head></head><body></body></html>');
    const window = {
      document, Event: dom.Event, CustomEvent: dom.CustomEvent,
      location: { pathname, href: 'https://fixture.test' + pathname, origin: 'https://fixture.test', search: '', hash: '' },
      addEventListener() {}, dispatchEvent() {}, setTimeout() { return 0; }, clearTimeout() {},
      localStorage: { getItem: () => null, setItem() {} },
      matchMedia: () => ({ matches: false, addEventListener() {} }),
    };
    vm.runInNewContext(source, { window, document, console, URL, URLSearchParams, CustomEvent: dom.CustomEvent, localStorage: window.localStorage });
    return { on: document.documentElement.classList.contains('defter'), links: document.querySelectorAll('link[href*="/css/defter.css"]').length };
  };
  for (const p of ['/oyun/oyunlar.html', '/bilsem/index.html', '/ogretmen/beyaztahta.html', '/hizli-okuma/index.html', '/ders.html']) {
    assert.deepEqual(run(p), { on: true, links: 1 }, p);
  }
  for (const p of ['/ogretmen-ajandasi/index.html', '/hizli-okuma/oku.html', '/hizli-okuma/e-kitap-oku.html', '/sinav_sitesi/sinav.html', '/admin/index.html', '/veli-karne.html']) {
    assert.deepEqual(run(p), { on: false, links: 0 }, p);
  }
  assert.deepEqual(run('/index.html', ' data-defter-statik'), { on: true, links: 0 }, 'statik bağlantılı sayfaya ikinci kopya eklenmez');
});

test('el çizimi ikonlar: tahta, Araçlar çubuğu ve ortak ikonlar', () => {
  const root = path.join(__dirname, '..');
  const vm = require('vm');
  for (const dir of ['assets/smartboard-icons', 'assets/dock-icons']) {
    for (const f of fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.svg'))) {
      const s = fs.readFileSync(path.join(root, dir, f), 'utf8');
      assert.match(s, /data-el-cizimi="1"/, dir + '/' + f);
      assert.match(s, /<svg[^>]*viewBox=/, dir + '/' + f);
    }
  }
  const wb = fs.readFileSync(path.join(root, 'css/whiteboard-icons.css'), 'utf8');
  assert.doesNotMatch(decodeURIComponent(wb.match(/data:image\/svg\+xml,([^"]+)/)[1]), /<path d="m18 13/);
  for (const f of ['js/platform-icons.js', 'js/site.js']) new vm.Script(fs.readFileSync(path.join(root, f), 'utf8'));
  assert.match(fs.readFileSync(path.join(root, 'js/platform-icons.js'), 'utf8'), /const elCizimi=/);
  assert.match(fs.readFileSync(path.join(root, 'js/site.js'), 'utf8'), /const dockElCizimi = /);
  assert.ok(fs.existsSync(path.join(root, 'assets/smartboard-icons/LICENSE')));
});
