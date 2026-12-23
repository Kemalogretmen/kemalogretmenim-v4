/* Flutter web derlemesini ajandanın içinde açılan bölüm olarak siteye kopyalar.
   Kullanım: node scripts/ajanda-uygulamasi.cjs <uygulama klasörü>/build/web
   Derleme: flutter build web --release --no-web-resources-cdn --base-href /ogretmen-ajandasi/uygulama/ */
const fs = require('node:fs');
const path = require('node:path');

const from = path.resolve(process.argv[2] || '');
const to = path.resolve(__dirname, '../ogretmen-ajandasi/uygulama');
const page = path.join(from, 'index.html');
if (!process.argv[2] || !fs.existsSync(path.join(from, 'main.dart.js'))) throw new Error('Flutter web derlemesi bulunamadı: ' + from);
let html = fs.readFileSync(page, 'utf8');
if (!html.includes('<base href="/ogretmen-ajandasi/uygulama/">')) throw new Error('Derleme --base-href /ogretmen-ajandasi/uygulama/ ile yapılmalı.');
// Yalnızca ajandanın içinde açılır; doğrudan açılırsa ajandaya döner.
html = html.replace(/<head>/i, `<head>
  <meta name="robots" content="noindex">
  <script>if (window.top === window.self) location.replace('/ogretmen-ajandasi/');</script>`);

const skipped = new Set(['_headers', 'flutter.js.map']);
// Derlemenin kullanmadığı canvaskit türleri ve hata ayıklama dosyaları (yaklaşık 20 MB).
const unused = /(^skwasm|^wimp|^webparagraph$|\.symbols$)/;
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true, filter: source => !skipped.has(path.basename(source)) && !unused.test(path.basename(source)) && !path.basename(source).startsWith('.') });
fs.writeFileSync(path.join(to, 'index.html'), html);
console.log('Ajanda uygulaması güncellendi: ' + path.relative(process.cwd(), to));
