// Sınıf Akvaryumu: dikey/yatay yerleşim, dokunmatik seçici, Tahta modu ve Kareli Defter dışında kalma (21 Ara 2026).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

function loadLayout(width, height) {
  const classes = new Set();
  const listeners = {};
  const root = {
    classList: { toggle: (name, on) => { if (on) classes.add(name); else classes.delete(name); }, contains: name => classes.has(name) },
    style: { setProperty() {} },
    clientWidth: width,
    clientHeight: height
  };
  const window = {
    innerWidth: width, innerHeight: height, location: { search: '' },
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    requestAnimationFrame: fn => { fn(); return 1; },
    setTimeout: () => 0, clearTimeout() {}, scrollTo() {}
  };
  const document = {
    documentElement: root, readyState: 'complete',
    addEventListener() {}, querySelector: () => null, getElementById: () => null
  };
  const context = { window, document, navigator: { userAgent: 'test' }, URLSearchParams, HTMLDialogElement: undefined };
  vm.runInNewContext(read('js/akvaryum-yerlesim.js'), context);
  return { api: window.AkvaryumYerlesim, classes };
}

test('Akvaryum: ekran yönüne göre doğru yerleşim sınıfları seçilir', () => {
  const { api } = loadLayout(390, 844);
  assert.deepEqual({ ...api.classes(390, 844) }, { 'akv-dikey': true, 'akv-kisa': false, 'akv-tam-pencere': true, 'akv-alt-pencere': false });
  assert.deepEqual({ ...api.classes(820, 1180) }, { 'akv-dikey': true, 'akv-kisa': false, 'akv-tam-pencere': false, 'akv-alt-pencere': true });
  assert.deepEqual({ ...api.classes(844, 390) }, { 'akv-dikey': false, 'akv-kisa': true, 'akv-tam-pencere': true, 'akv-alt-pencere': false });
  assert.deepEqual({ ...api.classes(1180, 820) }, { 'akv-dikey': false, 'akv-kisa': false, 'akv-tam-pencere': false, 'akv-alt-pencere': false });
  assert.deepEqual({ ...api.classes(1920, 1080) }, { 'akv-dikey': false, 'akv-kisa': false, 'akv-tam-pencere': false, 'akv-alt-pencere': false });
  // Dikey çevrilmiş 1080 px tahta, masaüstü düzeninde kalır.
  assert.equal(api.classes(1080, 1920)['akv-dikey'], true);
  assert.equal(api.classes(1200, 1920)['akv-dikey'], false);
});

test('Akvaryum: açılışta ölçülen sınıflar <html> etiketine yazılır', () => {
  const { classes } = loadLayout(390, 844);
  assert.ok(classes.has('akv-dikey'));
  assert.ok(classes.has('akv-tam-pencere'));
  assert.ok(!classes.has('akv-kisa'));
});

test('Akvaryum sayfası yerleşim dosyalarını en son yükler ve Tahta modu düğmesi var', () => {
  const html = read('ogretmen/akvaryum.html');
  const family = html.indexOf('/css/akvaryum-family.css');
  const layoutCss = html.indexOf('/css/akvaryum-yerlesim.css');
  assert.ok(family > 0 && layoutCss > family);
  const main = html.indexOf('/js/akvaryum.js');
  const layoutJs = html.indexOf('/js/akvaryum-yerlesim.js');
  assert.ok(main > 0 && layoutJs > main);
  assert.match(html, /<button[^>]*data-akv-tahta[^>]*aria-pressed="false"/);
  assert.ok(fs.existsSync(path.join(ROOT, 'css/akvaryum-yerlesim.css')));
});

test('Akvaryum: dikeyde sabit 495/1000 px yerleşimi geçersiz kılınır, panel çekmece olur', () => {
  const css = read('css/akvaryum-yerlesim.css');
  assert.match(css, /html\.akv-dikey #aquarium #studentPanel\{[^}]*position:absolute[^}]*bottom:0[^}]*margin:0/);
  assert.match(css, /html\.akv-dikey #aquarium\.panel-hidden #studentPanel\{[^}]*translateY/);
  assert.match(css, /html\.akv-dikey #aquarium,html\.akv-kisa #aquarium\{[^}]*min-height:0/);
  assert.match(css, /html\.akv-tam-pencere dialog\[open\]:not\(\.akv-secici\)\{[^}]*height:var\(--akv-vh/);
});

test('Akvaryum Kareli Defter temasının dışında kalır', () => {
  const js = read('js/site-theme.js');
  const list = js.match(/var defterHaric = \[(.*?)\];/)[1];
  const patterns = vm.runInNewContext('[' + list + ']');
  assert.ok(patterns.some(re => re.test('/ogretmen/akvaryum.html')));
  assert.ok(patterns.some(re => re.test('/ogretmen/akvaryum-giris.html')));
  assert.ok(!patterns.some(re => re.test('/index.html')));
});

test('Etkinlik kartlarındaki harf simgeleri simge sınıfı taşır', () => {
  const js = read('js/akvaryum.js');
  assert.equal((js.match(/<button class="activity-card"[^>]*><span aria-hidden="true">/g) || []).length, 0);
  assert.ok((js.match(/<span class="activity-icon" aria-hidden="true">/g) || []).length >= 3);
});

test('Akvaryum uygulaması döndürmede sayfayı ekrana sığdırma ölçeğini kullanmaz', () => {
  const java = read('aquarium-app/android/app/src/main/java/tr/com/kemalogretmenim/aquarium/MainActivity.java');
  assert.match(java, /setLoadWithOverviewMode\(false\)/);
});
