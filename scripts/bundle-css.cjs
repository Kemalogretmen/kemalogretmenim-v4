/* Yayın derlemesinde bir sayfanın art arda gelen yerel CSS bağlantılarını tek
   dosyada birleştirir (ana sayfa 11 CSS isteği yerine 3). Sıra korunur, böylece
   kurallar aynı sırayla uygulanır. JS ile href'i değiştirilen bağlantılar
   (shortcut-dock.css) birleştirilmez ve grubu böler. Kaynak dosyalara dokunmaz;
   yalnızca .publish içindeki kopyayı değiştirir. */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const LINK_RE = /<link rel="stylesheet" href="(\/css\/[A-Za-z0-9_.-]+\.css)(?:\?v=[^"]*)?"((?:\s+data-[a-z-]+)*)\s*>/;
const NEVER_BUNDLE = new Set(['/css/shortcut-dock.css']);

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

// html: sayfa metni; readCss(href) dosya içeriğini verir. Dönen: { html, bundles: [{ name, css, parts }] }
function bundleHtml(html, readCss, prefix) {
  const lines = html.split('\n');
  const groups = [];
  let current = null;
  lines.forEach((line, index) => {
    const match = line.trim().match(LINK_RE);
    const whole = match && match[0].length === line.trim().length;
    if (whole && !NEVER_BUNDLE.has(match[1])) {
      if (!current) { current = { start: index, end: index, hrefs: [], attrs: [] }; groups.push(current); }
      current.end = index;
      current.hrefs.push(match[1]);
      (match[2] || '').trim().split(/\s+/).filter(Boolean).forEach((attr) => current.attrs.push(attr));
    } else {
      current = null;
    }
  });
  const bundles = [];
  // Sondan başa değiştir ki satır numaraları kaymasın; adlar sayfadaki sıraya göre.
  const multi = groups.filter((g) => g.hrefs.length > 1);
  multi.forEach((group, order) => { group.order = order + 1; });
  multi.slice().reverse().forEach((group) => {
    const sources = group.hrefs.map((href) => readCss(href).replace(/^\uFEFF?@charset\s+"[^"]*";\s*/i, ''));
    // @import yalnızca dosyanın başında geçerli: ilk parça dışında varsa bu grubu birleştirme.
    if (sources.slice(1).some((css) => /@import\s/i.test(css))) return;
    const css = '@charset "UTF-8";\n' + sources.map((source, i) => '/* ' + group.hrefs[i] + ' */\n' + minifyCss(source)).join('\n');
    const hash = crypto.createHash('sha256').update(css).digest('hex').slice(0, 10);
    const name = (prefix || 'bundle') + '-' + group.order + '.' + hash + '.css';
    const attrs = Array.from(new Set(group.attrs)).map((a) => ' ' + a).join('');
    lines.splice(group.start, group.end - group.start + 1, '<link rel="stylesheet" href="/css/' + name + '"' + attrs + '>');
    bundles.unshift({ name, css, parts: group.hrefs });
  });
  return { html: lines.join('\n'), bundles };
}

function bundlePage(outputDir, page, prefix) {
  const file = path.join(outputDir, page);
  if (!fs.existsSync(file)) return [];
  const result = bundleHtml(fs.readFileSync(file, 'utf8'), (href) => fs.readFileSync(path.join(outputDir, href), 'utf8'), prefix);
  result.bundles.forEach((b) => fs.writeFileSync(path.join(outputDir, 'css', b.name), b.css));
  fs.writeFileSync(file, result.html);
  return result.bundles;
}

module.exports = { bundleHtml, bundlePage, minifyCss };
