const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('class page headers use the shared light header with a section colour, not a full gradient', () => {
  for (const page of ['1-sinif', '2-sinif', '3-sinif', '4-sinif', 'ortaokul']) {
    const html = read('siniflar/' + page + '.html');
    assert.match(html, /<div class="sp-hero" style="--sec:#[0-9A-F]{6}">/, page);
    assert.doesNotMatch(html, /class="sp-hero" style="background:/, page);
  }
});

test('shared header styles cover light and dark themes with a fallback before color-mix', () => {
  const css = read('css/theme-control.css');
  assert.match(css, /html \.sp-hero,\nhtml \.ho-hero \{[\s\S]*?background: #f6f3fd !important;\n  background: linear-gradient\(180deg, color-mix/);
  assert.match(css, /html\[data-theme="dark"\] \.sp-hero h1,/);
  assert.match(css, /html\[data-theme="dark"\] #step1 \.step-title/);
});
