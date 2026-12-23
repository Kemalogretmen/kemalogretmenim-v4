/* Generates sitemap.xml from the public HTML pages so new pages are never forgotten.
   Pages marked noindex, panels, admin and internal tools are left out. Run directly
   (node scripts/sitemap.cjs) to refresh the repository copy; build-web.cjs runs it on every build. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const SITE_ORIGIN = 'https://kemalogretmenim.com.tr';
const SKIP_DIRS = new Set(['node_modules', 'mobile-app', 'aquarium-app', 'tmp', 'docs', 'tests', 'tools', 'scripts', 'uygulama-kaynak',
  'netlify', 'supabase', 'admin', 'vendor', 'js', 'css', 'assets', 'gorseller', 'fonts', 'data', 'indir', '1_sinif', '.publish']);
const SKIP_FILES = /(^|\/)(404|sablon|yeni-sablon|giris|kayit|dokuman|calisma-kagidi|iframe-oyun|ogrenci-karne)\.html$|_eski\.html$|-eski\.html$|(^|\/)admin\.html$/;

function walk(dir, root, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(rel.split('/')[0])) walk(full, root, out);
    } else if (entry.isFile() && entry.name.endsWith('.html') && !SKIP_FILES.test(rel)) {
      out.push(rel);
    }
  }
  return out;
}

function isIndexable(html) {
  if (/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)) return false;
  if (/<meta[^>]+http-equiv=["']refresh["']/i.test(html)) return false;
  return /<title>/i.test(html);
}

function lastModified(root, rel) {
  try {
    const date = execFileSync('git', ['log', '-1', '--format=%cs', '--', rel], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '';
  } catch (error) {
    return '';
  }
}

function priorityFor(rel) {
  if (rel === 'index.html') return '1.0';
  if (/^(hizli-okuma\/index|sinav_sitesi\/index|bilsem\/index|oyun\/oyunlar|ogretmen-araclari|siniflar\/)/.test(rel)) return '0.9';
  if (/^(rehberler|hizli-okuma|ogretmen\/)/.test(rel)) return '0.7';
  return '0.6';
}

function urlFor(rel) {
  if (rel === 'index.html') return SITE_ORIGIN + '/';
  if (rel.endsWith('/index.html') && rel.startsWith('rehberler/')) return SITE_ORIGIN + '/' + rel.slice(0, -'index.html'.length);
  return SITE_ORIGIN + '/' + rel;
}

function buildSitemap(root, { withDates = true } = {}) {
  const pages = walk(root, root, [])
    .filter((rel) => isIndexable(fs.readFileSync(path.join(root, rel), 'utf8')))
    .sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b, 'tr')));
  const rows = pages.map((rel) => {
    const lastmod = withDates ? lastModified(root, rel) : '';
    return '  <url>\n    <loc>' + urlFor(rel) + '</loc>\n' + (lastmod ? '    <lastmod>' + lastmod + '</lastmod>\n' : '')
      + '    <priority>' + priorityFor(rel) + '</priority>\n  </url>';
  });
  return { pages, xml: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows.join('\n') + '\n</urlset>\n' };
}

module.exports = { buildSitemap, isIndexable, urlFor };

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const target = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'sitemap.xml');
  const { pages, xml } = buildSitemap(root);
  fs.writeFileSync(target, xml);
  console.log('Sitemap: ' + pages.length + ' pages -> ' + target);
}
