const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'js', 'home-role.js'), 'utf8');

test('homepage offers a role switch and an initially hidden role panel', () => {
  for (const role of ['student', 'teacher', 'parent']) {
    assert.match(html, new RegExp('<button type="button" data-home-role="' + role + '" aria-pressed="false"'));
  }
  assert.match(html, /<section class="home-role-panel" id="homeRolePanel"[^>]*hidden><\/section>/);
  assert.ok(html.indexOf('/js/home-role.js') > html.indexOf('/js/home.js'), 'role script loads after the library script');
});

test('role shortcuts point to pages that exist in the site', () => {
  const hrefs = [...js.matchAll(/href: '(\/[^'?#]+)/g)].map((m) => m[1]);
  assert.ok(hrefs.length >= 12);
  for (const href of new Set(hrefs)) {
    const file = path.join(root, href.replace(/^\//, ''));
    assert.ok(fs.existsSync(file), href + ' should exist');
  }
});

test('signed-in role wins over the saved choice and grade only comes from 1-4', () => {
  assert.match(js, /state\.lockedByAccount = true/);
  assert.match(js, /var GRADES = \['1', '2', '3', '4'\]/);
  assert.match(js, /esc\(name\.toLocaleUpperCase\('tr-TR'\)\)/, 'greeting is escaped');
});

test('reading page honours the grade chosen on the homepage', () => {
  const reading = fs.readFileSync(path.join(root, 'hizli-okuma', 'index.html'), 'utf8');
  assert.match(reading, /urlParams\.get\('sinif'\)/);
  assert.match(reading, /!sharedMetinId && !seciliSinif && requestedGrade >= 1 && requestedGrade <= 8/);
});
