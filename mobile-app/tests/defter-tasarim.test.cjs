// Kareli Defter tasarımı (18 Aralık 2026): sitedeki css/defter.css ile aynı dil.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
test('defter yazı tipleri gömülü, TTKB dosyası değiştirilmeden kopyalandı', () => {
  for (const f of ['ShantellSans-Defter-Bold.ttf', 'PlaypenSans-Regular.ttf', 'PlaypenSans-SemiBold.ttf', 'PlaypenSans-Bold.ttf', 'TTKBDikTemelAbece-Bold.ttf', 'OFL-shantell-sans.txt', 'OFL-playpen-sans.txt'])
    assert.ok(fs.existsSync(path.join(root, 'assets/fonts', f)), f);
  assert.ok(fs.readFileSync(path.join(root, 'assets/fonts/TTKBDikTemelAbece-Bold.ttf')).equals(fs.readFileSync(path.join(root, '../fonts/ttkb-dik-temel-abece/TTKBDikTemelAbece-Bold.ttf'))));
  assert.match(read('app/_layout.tsx'), /useFonts\(fontAssets\)/);
});
test('ekranlar Text ve TextInput bileşenini defter yazısından alır', () => {
  const files = [];
  const walk = d => { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.tsx') && !p.endsWith('defter.tsx')) files.push(p); } };
  walk('app'); walk('src');
  for (const f of files) {
    const m = /import \{([^}]*)\} from 'react-native';/.exec(read(f));
    if (m) assert.doesNotMatch(m[1], /(^|[\s,])Text(Input)?([\s,]|$)/, f);
  }
});
test('mor vurgu ve büyük harfli üst etiketler kalmadı', () => {
  const ctx = read('src/platform/PlatformContext.tsx');
  assert.doesNotMatch(ctx + read('src/constants/theme.ts') + read('src/platform/catalog.ts'), /#7654B7|#6C3DED|#BB9AEF/i);
  assert.match(ctx, /primary: '#2456A8'/);
  const ui = read('src/platform/components.tsx') + read('src/platform/home-feed-components.tsx') + read('app/(app)/today.tsx');
  assert.doesNotMatch(ui, /KEMAL ÖĞRETMENİM|VİTRİN|CANLI AKIŞ|Merakla başla|Merakla başlar/);
  assert.doesNotMatch(read('app/(app)/_layout.tsx'), /expo-blur|Merakla/);
});
test('uygulamada kullanılan ikonlar el çizimi PNG olarak var', () => {
  const map = read('src/platform/elCizimiIkonlar.ts');
  for (const m of map.matchAll(/require\('\.\.\/\.\.\/(assets\/el-cizimi\/[a-z0-9-]+\.png)'\)/g)) assert.ok(fs.existsSync(path.join(root, m[1])), m[1]);
  for (const name of ['home-outline', 'compass-outline', 'calendar-outline', 'person-outline', 'search-outline', 'chevron-forward', 'easel-outline', 'book-outline', 'game-controller-outline'])
    assert.match(map, new RegExp(`'${name}': require`), name);
  assert.match(read('src/platform/components.tsx'), /elCizimiIkonlar\[name\]/);
});
test('BİLSEM denemeleri katalogda ve Sınav ekranında, vitrin kaydırılabilir', () => {
  assert.match(read('src/platform/catalog.ts'), /id: 'bilsem'.*path: '\/bilsem\/index\.html'.*category: 'exams'/);
  assert.match(read('app/exams.tsx'), /openActivity\('\/bilsem\/index\.html'/);
  assert.match(read('app/(app)/today.tsx'), /'bilsem'/);
  assert.match(read('app/webview.tsx'), /bilsem\\\/deneme/);
  const feed = read('src/platform/home-feed-components.tsx');
  assert.match(feed, /PanResponder\.create/);
  assert.match(feed, /stepRef\.current\(direction\)/);
});

test('kullanıcı dostu düzen: vitrin üstte, hızlı başla altında, kaydet kartın yanında, sınıf seçici tek satır', () => {
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const today = read('app/(app)/today.tsx');
  assert.ok(today.indexOf('<HomeShowcase') < today.indexOf('<LiveHomeFlow') && today.indexOf('<LiveHomeFlow') < today.indexOf('tiles.map'), 'vitrin ve son eklenenler hızlı başla kutularının üstünde olmalı');
  assert.match(today, /'Oyunlar'/);
  assert.doesNotMatch(today, /2 dakikada bir|bazı kaynaklar yeniden denenecek/, 'teknik durum satırı görünmemeli');
  const explore = read('app/(app)/explore.tsx');
  assert.match(explore, /Sınıfının dersleri/);
  assert.match(explore, /startsWith\('grade-'\)/);
  const components = read('src/platform/components.tsx');
  assert.match(components, /borderLeftWidth: 1\.5, borderStyle: 'dashed', alignSelf: 'stretch', width: 60/);
});
