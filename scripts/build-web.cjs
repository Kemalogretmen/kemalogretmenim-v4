/* Build an explicit public directory: Git-based Netlify builds don't apply
   the CLI's .netlifyignore when publishing the repository root. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, '.publish');
const excluded = new Set([
  'node_modules', 'mobile-app', 'aquarium-app', 'tmp', 'docs', 'tests',
  'tools', 'scripts', 'netlify', 'supabase', 'downloads', 'uygulama-kaynak',
  'assets.zip', 'js.zip', 'siteyi-yerelde-calistir.command', 'vscode-ile-ac.command', 'APK-hazirla.command',
  'package.json', 'package-lock.json', 'netlify.toml', 'KURULUM.md', 'firebase.json', 'capacitor.config.json'
]);
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output);
let files = 0;
function copy(from, to, top = false) {
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || (top && excluded.has(entry.name)) || /\.(sql|command|log|zip)$/i.test(entry.name)) continue;
    const source = path.join(from, entry.name), target = path.join(to, entry.name);
    if (entry.isDirectory()) { fs.mkdirSync(target, { recursive: true }); copy(source, target); }
    else if (entry.isFile()) { fs.copyFileSync(source, target); files++; }
  }
}
copy(root, output, true);
if (!fs.existsSync(path.join(output, 'index.html'))) throw new Error('Missing homepage');
// Fresh sitemap on every build, so newly added pages are listed automatically.
try {
  const { buildSitemap } = require('./sitemap.cjs');
  const sitemap = buildSitemap(root);
  fs.writeFileSync(path.join(output, 'sitemap.xml'), sitemap.xml);
  console.log('Sitemap: ' + sitemap.pages.length + ' pages');
} catch (error) {
  console.warn('Sitemap could not be regenerated, keeping the repository copy:', error.message);
}
// Ana sayfadaki art arda CSS bağlantılarını birleştir (daha az istek).
try {
  const { bundlePage } = require('./bundle-css.cjs');
  const bundles = bundlePage(output, 'index.html', 'ana-sayfa');
  console.log('CSS bundles: ' + bundles.map((b) => b.name + ' (' + b.parts.length + ' files)').join(', '));
} catch (error) {
  console.warn('CSS bundling skipped:', error.message);
}
console.log('Public web build ready: ' + files + ' files');
