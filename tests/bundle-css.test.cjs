const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { bundleHtml } = require(path.join(__dirname, '..', 'scripts', 'bundle-css.cjs'));
const ROOT = path.join(__dirname, '..');

test('homepage CSS links are merged in order, keeping the dock stylesheet separate', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const result = bundleHtml(html, (href) => fs.readFileSync(path.join(ROOT, href), 'utf8'), 'ana-sayfa');
  const links = result.html.split('\n').filter((line) => /rel="stylesheet"/.test(line));
  assert.equal(links.length, 3);
  assert.match(links[0], /ana-sayfa-1\.[0-9a-f]{10}\.css" data-platform-shell/);
  assert.match(links[1], /shortcut-dock\.css/);
  assert.match(links[2], /ana-sayfa-2\./);
  const first = result.bundles[0];
  assert.deepEqual(first.parts, ['/css/style.css', '/css/platform-shell.css']);
  assert.ok(first.css.startsWith('@charset "UTF-8";\n/* /css/style.css */'));
  assert.ok(first.css.indexOf('@import') < first.css.indexOf('/* /css/platform-shell.css */'), '@import stays at the top');
  const second = result.bundles[1].parts;
  assert.ok(second.indexOf('/css/home.css') < second.indexOf('/css/site-theme.css'), 'theme overrides still come after page styles');
});

test('a group is left alone when a later file has its own @import', () => {
  const html = '<link rel="stylesheet" href="/css/a.css">\n<link rel="stylesheet" href="/css/b.css">';
  const files = { '/css/a.css': '.a{}', '/css/b.css': "@import url('x.css');\n.b{}" };
  const result = bundleHtml(html, (href) => files[href], 't');
  assert.equal(result.bundles.length, 0);
  assert.equal(result.html, html);
});
