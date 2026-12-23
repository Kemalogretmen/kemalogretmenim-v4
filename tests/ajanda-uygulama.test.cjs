const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('the optical and private lesson part is open on the live site and its files are complete', () => {
  assert.doesNotMatch(read('ogretmen-ajandasi/uygulama.js'), /location\.hostname/);
  for (const file of ['main.dart.js', 'flutter_bootstrap.js', 'app_worker.js', 'canvaskit/canvaskit.wasm', 'canvaskit/chromium/canvaskit.wasm', 'assets/FontManifest.json']) {
    assert.ok(fs.statSync(path.join(root, 'ogretmen-ajandasi/uygulama', file)).size > 0, file);
  }
  const page = read('ogretmen-ajandasi/uygulama/index.html');
  assert.match(page, /<base href="\/ogretmen-ajandasi\/uygulama\/">/);
  assert.match(page, /name="robots" content="noindex"/);
});

test('every teacher reaches only their own optical and private lesson records', () => {
  const sql = read('supabase-ajanda-uygulama-verisi-20261223.sql');
  for (const table of ['teacher_app_data', 'teacher_app_data_backups']) {
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  assert.equal((sql.match(/owner_id = \(select auth\.uid\(\)\)/g) || []).length, (sql.match(/\b(using|with check) \(/g) || []).length);
  assert.match(sql, /revoke all on public\.teacher_app_data, public\.teacher_app_data_backups from public, anon, authenticated/);
  assert.doesNotMatch(sql, /grant [^;]*\bto anon/i);
});
