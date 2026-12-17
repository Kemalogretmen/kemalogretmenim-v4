const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { buildSitemap } = require('../scripts/sitemap.cjs');
const { buildContentSitemap } = require('../netlify/functions/sitemap-content.js');

const root = path.join(__dirname, '..');

test('generated sitemap lists public pages and leaves out panels, admin and noindex pages', () => {
  const { pages, xml } = buildSitemap(root, { withDates: false });
  assert.ok(pages.length >= 60, 'public page count ' + pages.length);
  for (const page of ['index.html', 'hizli-okuma/e-kitaplar.html', 'sinav_sitesi/index.html', 'bilsem/index.html', 'oyun/oyunlar.html', 'ogretmen-araclari.html']) {
    assert.ok(pages.includes(page), page);
  }
  for (const page of pages) {
    assert.doesNotMatch(page, /^(admin|tools|tmp|node_modules|mobile-app)\//);
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.doesNotMatch(html, /<meta[^>]+name=["']robots["'][^>]+noindex/i, page);
  }
  assert.ok(!pages.includes('404.html') && !pages.includes('giris.html') && !pages.includes('ogretmen-paneli.html'));
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset /);
  assert.match(xml, /<loc>https:\/\/kemalogretmenim\.com\.tr\/<\/loc>/);
  assert.equal((xml.match(/<url>/g) || []).length, pages.length);
});

test('content sitemap lists active reading texts and published exams and survives a failing source', async () => {
  const calls = [];
  const fakeFetch = async (url, options = {}) => {
    calls.push(url);
    if (url.includes('/rest/v1/metinler')) {
      assert.match(url, /aktif=eq\.true/);
      const offset = Number(new URL(url).searchParams.get('offset'));
      if (offset === 0) {
        const page = Array.from({ length: 98 }, (_, i) => ({ id: 'metin-' + String(i).padStart(4, '0') }));
        return { ok: true, json: async () => [{ id: 'abc123-def', olusturma_tarihi: '2026-12-13T10:00:00Z' }, { id: 'bad id!' }, ...page] };
      }
      return { ok: true, json: async () => (offset === 100 ? [{ id: 'second-page-1' }] : []) };
    }
    assert.equal(options.method, 'POST');
    assert.match(options.body, /"published"/);
    return { ok: true, json: async () => [
      { document: { name: 'projects/p/databases/(default)/documents/exams/3gZp74G3BJRjbcgslgQS', updateTime: '2026-12-13T09:00:00Z', fields: {} } },
      { document: { name: 'projects/p/databases/(default)/documents/exams/archived1', fields: { status: { stringValue: 'archived' } } } },
      { readTime: '2026-12-17T00:00:00Z' },
    ] };
  };
  const xml = await buildContentSitemap(fakeFetch);
  assert.equal(calls.length, 3, 'reads the second reading page');
  assert.match(xml, /okuma\/second-page-1</);
  assert.equal((xml.match(/\/okuma\//g) || []).length, 100);
  assert.match(xml, /<loc>https:\/\/kemalogretmenim\.com\.tr\/okuma\/abc123-def<\/loc>\n    <lastmod>2026-12-13<\/lastmod>/);
  assert.match(xml, /<loc>https:\/\/kemalogretmenim\.com\.tr\/sinav\/3gZp74G3BJRjbcgslgQS<\/loc>/);
  assert.doesNotMatch(xml, /bad id|archived1/);

  const partial = await buildContentSitemap(async (url) => (url.includes('metinler') ? { ok: false, status: 500 } : { ok: true, json: async () => [] }));
  assert.match(partial, /<urlset[^>]*>\n<\/urlset>/);
});

test('robots.txt and Netlify routing publish both sitemaps', () => {
  assert.match(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/kemalogretmenim\.com\.tr\/sitemap-icerik\.xml/);
  assert.match(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8'), /from = "\/sitemap-icerik\.xml"\n  to = "\/\.netlify\/functions\/sitemap-content"/);
});
