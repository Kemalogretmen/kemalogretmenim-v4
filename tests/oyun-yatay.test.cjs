const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');

const kok = path.join(__dirname, '..');
const oku = (dosya) => fs.readFileSync(path.join(kok, dosya), 'utf8');
const bekle = () => new Promise((resolve) => setImmediate(resolve));
const SAYFALAR = ['ritmik-yilan-3d', 'roket-arena-3d', 'kizma_birader', 'sekil-avcisi-3d'];

function ac({ dikey = true, dokunmatik = true, kilit = true, uygulama = false, kisa = 390, ua = 'Linux; Android 14' } = {}) {
  const { document } = parseHTML('<html><body><button id="btnStart">Başla</button></body></html>');
  const olaylar = [];
  const yon = { matches: dikey, addEventListener(_, f) { this.degis = f; } };
  if (kilit) document.documentElement.requestFullscreen = async () => { olaylar.push('tam'); };
  const window = {
    navigator: { userAgent: ua, maxTouchPoints: 5 },
    screen: { width: kisa, height: kisa * 2, orientation: kilit ? { lock: async (y) => {
      if (!olaylar.includes('tam')) throw new Error('tam ekran gerekli');
      olaylar.push(y);
    } } : {} },
    matchMedia: (q) => q.includes('pointer') ? { matches: dokunmatik } : yon,
  };
  if (uygulama) window.ReactNativeWebView = {};
  vm.runInNewContext(oku('js/oyun-yatay.js'), { window, document, Promise });
  return { window, document, olaylar, yon, cagri: () => document.getElementById('oyunYatay') };
}

test('3B oyun sayfaları yatay açılış dosyalarını oyun kodundan önce yükler', () => {
  for (const ad of SAYFALAR) {
    const html = oku(`oyun/${ad}.html`);
    assert.match(html, /css\/oyun-yatay\.css/);
    assert.ok(html.indexOf('js/oyun-yatay.js') < html.indexOf('</head>'), ad);
  }
});

test('Android: dikey açılan oyunda tek dokunuş tam ekran ve yatay kilit ister', async () => {
  const s = ac();
  assert.ok(!!s.cagri());
  await bekle();
  s.cagri().querySelector('[data-yatay]').click();
  await bekle();
  assert.deepEqual(s.olaylar, ['tam', 'landscape']);
  s.yon.matches = false; s.yon.degis();
  assert.equal(!!s.cagri(), false);
});

test('iPhone ve uygulama: kilit istenmez, telefonu çevirme çağrısı çıkar ve dikey devam edilebilir', () => {
  for (const s of [ac({ kilit: false }), ac({ uygulama: true })]) {
    assert.equal(!!s.cagri().querySelector('[data-yatay]'), false);
    s.cagri().querySelector('[data-dikey]').click();
    assert.equal(!!s.cagri(), false);
    s.document.getElementById('btnStart').click();
    assert.deepEqual(s.olaylar, []);
  }
});

test('bilgisayar ve akıllı tahtada çağrı çıkmaz, telefon ayarı uygulanmaz', () => {
  for (const s of [ac({ dokunmatik: false }), ac({ kisa: 1080 }), ac({ kisa: 768, ua: 'Windows NT 10.0; Win64' })]) {
    assert.equal(!!s.cagri(), false);
    assert.equal(s.window.OyunYatay.elde, false);
  }
});

test('Ritmik Yılan zayıf bildirilen telefonda 2B yerine hafif 3B başlar', () => {
  const kod = oku('js/ritmik-yilan-3d/game.js');
  assert.match(kod, /!weakHardware \? 'full' : handheld \? 'light-3d' : 'top-down'/);
  assert.match(kod, /webglcontextrestored/);
  assert.match(oku('js/ritmik-yilan-3d/engine3d.js'), /failIfMajorPerformanceCaveat: !acceptSlow/);
});
