const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const site = fs.readFileSync(path.join(root, 'js', 'site.js'), 'utf8');

test('site worker is network-first and never caches account or admin traffic', () => {
  assert.match(sw, /if \(request\.method !== 'GET'\) return;/);
  assert.match(sw, /if \(url\.origin !== self\.location\.origin\) return;/);
  assert.match(sw, /SKIP_PATH = \/\^\\\/\(admin\\\/\|\\\.netlify\\\/\|api\\\/\|sinav_sitesi\\\/admin\)\//);
  assert.match(sw, /SKIP_EXT = \/\\\.\(pdf\|apk/);
  assert.ok(sw.indexOf('await fetch(request)') < sw.indexOf('cache.match(request)'), 'network before cache');
  assert.match(sw, /key\.startsWith\('kemal-site-'\) && key !== CACHE/, 'only its own caches are cleared');
  assert.ok(!/kemal-smartboard-shell/.test(sw), 'smartboard offline cache is left alone');
});

test('worker registers only on the live site or with the local test flag', () => {
  assert.match(site, /host === 'kemalogretmenim\.com\.tr'/);
  assert.match(site, /kemal-sw-test/);
  assert.match(site, /register\('\/sw\.js', \{ scope: '\/', updateViaCache: 'none' \}\)/);
  assert.ok(fs.existsSync(path.join(root, 'offline.html')));
  assert.match(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8'), /for = "\/sw\.js"[\s\S]*Cache-Control = "no-cache"/);
});
