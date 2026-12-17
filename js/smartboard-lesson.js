(function(root) {
  'use strict';
  // Ders modu: tahta sayfasını sınıf ekranına uygun tam pencere düzenine çevirir ve
  // ders dosyası, şablon, damga, şekil düzeltme gibi yardımcıları sağlar.
  var FILE_KIND = 'kemal-tahta-ders';
  var MAX_PAGES = 200, MAX_ITEMS = 20000, MAX_FILE = 24 * 1024 * 1024;
  var PREFS = 'kemal_smartboard_lesson_v1', RECENT_DB = 'kemal-smartboard-lessons-v1', RECENT_LIMIT = 10;
  var QUICK_COLORS = [['#1f2142', 'Siyah'], ['#ef4444', 'Kırmızı'], ['#2563eb', 'Koyu Mavi'], ['#22c55e', 'Yeşil'], ['#f97316', 'Turuncu'], ['#8b5cf6', 'Mor']];
  var QUICK_SIZES = [[3, 'İnce'], [7, 'Orta'], [13, 'Kalın']];

  function finite(value, min, max) { return typeof value === 'number' && isFinite(value) && value >= min && value <= max; }
  function point(p) { return p && finite(p.x, -100000, 100000) && finite(p.y, -100000, 100000); }
  function validItem(i) {
    if(!i || ['path', 'shape', 'text', 'image'].indexOf(i.kind) < 0) return false;
    if((i.kind === 'path' || i.kind === 'shape') && !finite(i.size, 0.1, 2000)) return false;
    if(i.kind === 'path') return Array.isArray(i.points) && i.points.length > 0 && i.points.length <= 20000 && i.points.every(point) && typeof i.tool === 'string';
    if(i.kind === 'shape') return point(i.start) && point(i.end) && typeof i.tool === 'string';
    if(i.kind === 'text') return typeof i.text === 'string' && i.text.length <= 20000 && finite(i.x, -100000, 100000) && finite(i.y, -100000, 100000) && finite(i.fontSize, 1, 2000);
    return typeof i.src === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(i.src) && finite(i.x, -100000, 100000) && finite(i.y, -100000, 100000) && finite(i.width, 1, 100000) && finite(i.height, 1, 100000);
  }
  function serialize(doc) {
    var pages = (doc.pages || []).map(function(p) { return { items: (p.items || []).filter(validItem) }; });
    return JSON.stringify({
      kind: FILE_KIND, version: 1, title: String(doc.title || 'Ders').slice(0, 120), savedAt: new Date(doc.savedAt || Date.now()).toISOString(),
      paper: doc.paper || 'white', pageSize: doc.pageSize || 'auto', backgroundColor: doc.backgroundColor || '#ffffff',
      pageIndex: Math.max(0, Math.min(pages.length - 1, Number(doc.pageIndex) || 0)), pages: pages.length ? pages : [{ items: [] }]
    });
  }
  function looksLikeLessonFile(head) { return /^\s*\{\s*"kind"\s*:\s*"kemal-tahta-ders"/.test(String(head || '')); }
  function parse(text) {
    if(typeof text !== 'string' || text.length > MAX_FILE) throw new Error('Ders dosyası çok büyük.');
    var m; try { m = JSON.parse(text); } catch(error) { throw new Error('Ders dosyası okunamadı.'); }
    if(!m || m.kind !== FILE_KIND || m.version !== 1 || !Array.isArray(m.pages) || !m.pages.length || m.pages.length > MAX_PAGES) throw new Error('Geçersiz ders dosyası.');
    var total = 0;
    var pages = m.pages.map(function(p) {
      if(!p || !Array.isArray(p.items) || p.items.length > MAX_ITEMS) throw new Error('Ders dosyasında geçersiz sayfa var.');
      total += p.items.length; if(total > MAX_ITEMS * 4) throw new Error('Ders dosyasında çok fazla çizim var.');
      p.items.forEach(function(i) { if(!validItem(i)) throw new Error('Ders dosyasında desteklenmeyen çizim var.'); });
      return { items: p.items };
    });
    var papers = ['white', 'lined', 'grid', 'guide'], sizes = ['auto', 'a4v', 'a4h', 'a3v', 'a3h'];
    return {
      title: String(m.title || 'Ders').slice(0, 120), pages: pages, pageIndex: Math.max(0, Math.min(pages.length - 1, Math.floor(Number(m.pageIndex) || 0))),
      paper: papers.indexOf(m.paper) >= 0 ? m.paper : 'white', pageSize: sizes.indexOf(m.pageSize) >= 0 ? m.pageSize : 'auto',
      backgroundColor: /^#[0-9a-f]{6}$/i.test(m.backgroundColor || '') ? m.backgroundColor : '#ffffff', savedAt: m.savedAt
    };
  }
  function fileName(title) {
    var map = { 'ı': 'i', 'İ': 'I', 'ş': 's', 'Ş': 'S', 'ğ': 'g', 'Ğ': 'G', 'ü': 'u', 'Ü': 'U', 'ö': 'o', 'Ö': 'O', 'ç': 'c', 'Ç': 'C' };
    // Bazı Linux tahta tarayıcıları Türkçe karakterli indirme adını "download" yapıyor; adı ASCII'ye çevir.
    var base = String(title || 'Ders').replace(/[ıİşŞğĞüÜöÖçÇ]/g, function(ch) { return map[ch]; }).replace(/[^\x20-\x7e]+/g, '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Ders';
    return base + ' ' + new Date().toISOString().slice(0, 10) + '.tahta';
  }

  // --- Şekil düzeltme: elle çizilen çizgi, daire, üçgen ve dörtgeni tanır ---
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function pathLength(points) { var sum = 0; for(var i = 1; i < points.length; i++) sum += dist(points[i - 1], points[i]); return sum; }
  function lineDistance(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
    if(!len) return dist(p, a);
    var t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function rdp(points, eps) {
    if(points.length < 3) return points.slice();
    var max = 0, index = 0;
    for(var i = 1; i < points.length - 1; i++) { var d = lineDistance(points[i], points[0], points[points.length - 1]); if(d > max) { max = d; index = i; } }
    if(max <= eps) return [points[0], points[points.length - 1]];
    var left = rdp(points.slice(0, index + 1), eps), right = rdp(points.slice(index), eps);
    return left.slice(0, -1).concat(right);
  }
  function recognizeShape(points) {
    if(!Array.isArray(points) || points.length < 6) return null;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    points.forEach(function(p) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); });
    var w = maxX - minX, h = maxY - minY, diag = Math.hypot(w, h);
    if(diag < 36) return null;
    var first = points[0], last = points[points.length - 1], length = pathLength(points), chord = dist(first, last);
    if(chord / length > 0.94) return { type: 'line', points: [{ x: first.x, y: first.y }, { x: last.x, y: last.y }] };
    if(chord > Math.max(0.28 * diag, 0.16 * length)) return null;
    var cx = 0, cy = 0; points.forEach(function(p) { cx += p.x; cy += p.y; }); cx /= points.length; cy /= points.length;
    var radii = points.map(function(p) { return Math.hypot(p.x - cx, p.y - cy); });
    var mean = radii.reduce(function(a, b) { return a + b; }, 0) / radii.length;
    var spread = Math.sqrt(radii.reduce(function(a, r) { return a + (r - mean) * (r - mean); }, 0) / radii.length) / Math.max(1, mean);
    var closed = points.concat([first]), far = 0, farIndex = 0;
    closed.forEach(function(p, i) { var d = dist(p, first); if(d > far) { far = d; farIndex = i; } });
    var corners = rdp(closed.slice(0, farIndex + 1), diag * 0.085).slice(0, -1).concat(rdp(closed.slice(farIndex), diag * 0.085).slice(0, -1));
    var merged = [];
    corners.forEach(function(p) { if(!merged.length || dist(merged[merged.length - 1], p) > diag * 0.12) merged.push(p); });
    if(merged.length > 2 && dist(merged[0], merged[merged.length - 1]) < diag * 0.12) merged.pop();
    var ellipse = spread < 0.14 || (spread < 0.3 && merged.length > 4 && Math.abs(w - h) / Math.max(w, h) > 0.25 && ellipseFit(points, cx, cy, w / 2, h / 2) < 0.12);
    if(ellipse && merged.length !== 3) return { type: 'circle', start: { x: minX, y: minY }, end: { x: maxX, y: maxY } };
    if(merged.length === 3) return { type: 'polygon', points: merged.concat([merged[0]]).map(copyPoint) };
    if(merged.length === 4) {
      var axis = merged.every(function(p, i) { var q = merged[(i + 1) % 4], a = Math.abs(Math.atan2(q.y - p.y, q.x - p.x)) % (Math.PI / 2); return a < 0.2 || a > Math.PI / 2 - 0.2; });
      if(axis) return { type: 'rect', start: { x: minX, y: minY }, end: { x: maxX, y: maxY } };
      return { type: 'polygon', points: merged.concat([merged[0]]).map(copyPoint) };
    }
    if(spread < 0.2) return { type: 'circle', start: { x: minX, y: minY }, end: { x: maxX, y: maxY } };
    return null;
  }
  function ellipseFit(points, cx, cy, rx, ry) {
    if(rx < 1 || ry < 1) return 1;
    var sum = 0; points.forEach(function(p) { var v = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry); sum += Math.abs(v - 1); });
    return sum / points.length;
  }
  function copyPoint(p) { return { x: p.x, y: p.y }; }
  function shapeItem(result, stroke) {
    if(!result) return null;
    if(result.type === 'line' || result.type === 'polygon') return { kind: 'path', tool: stroke.tool, strokeColor: stroke.strokeColor, size: stroke.size, points: result.points };
    return { kind: 'shape', tool: result.type, strokeColor: stroke.strokeColor, fillColor: stroke.strokeColor, fillEnabled: false, size: stroke.size, start: result.start, end: result.end };
  }

  // Geniş dokunuş (avuç içi) algısı. Ölçü bildirmeyen tahtalarda hiçbir zaman tetiklenmez.
  function isPalm(evt, threshold) {
    if(!evt || evt.pointerType !== 'touch') return false;
    var limit = threshold || 46;
    return Math.max(Number(evt.width) || 0, Number(evt.height) || 0) >= limit;
  }
  function pressureWeight(evt) {
    if(!evt || evt.pointerType !== 'pen') return null;
    var p = Number(evt.pressure);
    if(!(p > 0) || p === 0.5) return null;
    return Math.max(0.05, Math.min(1, p));
  }

  // --- Hazır şablon sayfaları (düzenlenebilir çizgi, şekil ve yazılardan oluşur) ---
  var INK = '#334155', SOFT = '#94a3b8', ACCENT = '#6c3ded';
  function line(x1, y1, x2, y2, color, size, tool) { return { kind: 'shape', tool: tool || 'line', strokeColor: color || INK, fillColor: color || INK, fillEnabled: false, size: size || 3, start: { x: x1, y: y1 }, end: { x: x2, y: y2 } }; }
  function box(tool, x1, y1, x2, y2, color, size, fill) { return { kind: 'shape', tool: tool, strokeColor: color || INK, fillColor: fill || '#ffffff', fillEnabled: !!fill, size: size || 3, start: { x: x1, y: y1 }, end: { x: x2, y: y2 } }; }
  function label(text, x, y, size, color, align, width) { return { kind: 'text', text: String(text), x: x, y: y, color: color || INK, fontSize: size || 28, textFont: 'ttkb', textAlign: align || 'left', textWeight: '400', textStyle: 'normal', boxWidth: width || Math.max(40, String(text).length * (size || 28) * 0.7) }; }
  function centered(text, cx, y, size, color, width) { var w = width || Math.max(40, String(text).length * (size || 28) * 0.75); return label(text, cx - w / 2, y, size, color, 'center', w); }
  var TEMPLATES = [
    { id: 'writing', name: 'Yazı satırları', build: function(w, h) {
      var items = [], gap = Math.max(18, Math.min(34, h / 30)), top = 70, row = gap * 4.4;
      items.push(label('Ad Soyad: ____________________', 60, 20, 24, SOFT, 'left', 520));
      for(var y = top; y + gap * 3 < h - 30; y += row) {
        items.push(line(50, y, w - 50, y, '#cbd5e1', 1.5));
        items.push(line(50, y + gap, w - 50, y + gap, '#93c5fd', 1.5, 'dashline'));
        items.push(line(50, y + gap * 2, w - 50, y + gap * 2, '#ef4444', 2));
        items.push(line(50, y + gap * 3, w - 50, y + gap * 3, '#cbd5e1', 1.5));
      }
      return items;
    } },
    { id: 'numberline', name: 'Sayı doğrusu', build: function(w, h) {
      var items = [], y = h * 0.45, left = w * 0.08, right = w * 0.92, step = (right - left) / 10;
      items.push(line(left - step * 0.5, y, right + step * 0.5, y, INK, 4, 'infiniteLine'));
      for(var i = 0; i <= 10; i++) { var x = left + step * i; items.push(line(x, y - 16, x, y + 16, INK, 3)); items.push(centered(String(i), x, y + 28, 34, INK, 60)); }
      for(var j = 0; j < 10; j++) { var hx = left + step * (j + 0.5); items.push(line(hx, y - 8, hx, y + 8, SOFT, 2)); }
      items.push(label('Sayı doğrusu', left, h * 0.16, 40, ACCENT, 'left', 420));
      return items;
    } },
    { id: 'fractions', name: 'Kesir modelleri', build: function(w, h) {
      var items = [], r = Math.min(w / 10, h / 6.5), y = h * 0.3, parts = [2, 3, 4];
      parts.forEach(function(n, k) {
        var cx = w * (0.2 + k * 0.3);
        items.push(box('circle', cx - r, y - r, cx + r, y + r, INK, 4));
        for(var i = 0; i < n; i++) { var a = -Math.PI / 2 + i * Math.PI * 2 / n; items.push(line(cx, y, cx + Math.cos(a) * r, y + Math.sin(a) * r, INK, 3)); }
        items.push(centered('1/' + n, cx, y + r + 14, 34, ACCENT, 80));
      });
      var barTop = h * 0.66, barH = Math.min(70, h * 0.08), left = w * 0.08, right = w * 0.92;
      [2, 4].forEach(function(n, k) {
        var top = barTop + k * (barH + 34);
        items.push(box('rect', left, top, right, top + barH, INK, 3));
        for(var i = 1; i < n; i++) { var x = left + (right - left) * i / n; items.push(line(x, top, x, top + barH, INK, 3)); }
      });
      return items;
    } },
    { id: 'clock', name: 'Saat kadranı', build: function(w, h) {
      var items = [], r = Math.min(w, h) * 0.34, cx = w / 2, cy = h / 2;
      items.push(box('circle', cx - r, cy - r, cx + r, cy + r, INK, 6));
      for(var m = 0; m < 60; m++) {
        var a = m * Math.PI / 30 - Math.PI / 2, hour = m % 5 === 0, inner = r * (hour ? 0.86 : 0.93);
        items.push(line(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner, cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98, hour ? INK : SOFT, hour ? 4 : 2));
        if(hour) { var n = m / 5 || 12, size = Math.max(24, r * 0.16); items.push(centered(String(n), cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72 - size * 0.55, size, INK, size * 1.6)); }
      }
      // Hands keep their centre: on the board they turn around it like a real clock.
      var hourHand = line(cx, cy, cx + r * 0.5 * Math.cos(-Math.PI / 6), cy + r * 0.5 * Math.sin(-Math.PI / 6), '#ef4444', 9);
      var minuteHand = line(cx, cy, cx, cy - r * 0.78, '#2563eb', 6);
      hourHand.pivot = { x: cx, y: cy }; hourHand.hand = 'hour'; minuteHand.pivot = { x: cx, y: cy }; minuteHand.hand = 'minute';
      items.push(hourHand, minuteHand);
      items.push(box('circle', cx - 9, cy - 9, cx + 9, cy + 9, INK, 2, INK));
      return items;
    } },
    { id: 'hundred', name: 'Yüzlük tablo', build: function(w, h) {
      var items = [], size = Math.min((w - 80) / 10, (h - 80) / 10), left = (w - size * 10) / 2, top = (h - size * 10) / 2, font = Math.max(16, size * 0.42);
      for(var r = 0; r < 10; r++) for(var c = 0; c < 10; c++) {
        var x = left + c * size, y = top + r * size, n = r * 10 + c + 1;
        items.push(box('rect', x, y, x + size, y + size, '#cbd5e1', 2));
        items.push(centered(String(n), x + size / 2, y + size / 2 - font * 0.62, font, n % 10 === 0 ? ACCENT : INK, size));
      }
      return items;
    } },
    { id: 'venn', name: 'Venn şeması', build: function(w, h) {
      var r = Math.min(w * 0.22, h * 0.34), cy = h * 0.52, c1 = w / 2 - r * 0.55, c2 = w / 2 + r * 0.55;
      return [box('circle', c1 - r, cy - r, c1 + r, cy + r, '#2563eb', 5), box('circle', c2 - r, cy - r, c2 + r, cy + r, '#ef4444', 5),
        centered('A', c1 - r * 0.45, cy - r - 60, 44, '#2563eb', 80), centered('B', c2 + r * 0.45, cy - r - 60, 44, '#ef4444', 80)];
    } },
    { id: 'story', name: 'Hikâye haritası', build: function(w, h) {
      var items = [], pad = 40, colW = (w - pad * 4) / 3, rowH = (h - pad * 4) / 3;
      var cells = [['Başlık', 0, 0, 3], ['Kahramanlar', 0, 1, 1], ['Yer', 1, 1, 1], ['Zaman', 2, 1, 1], ['Giriş', 0, 2, 1], ['Gelişme', 1, 2, 1], ['Sonuç', 2, 2, 1]];
      cells.forEach(function(cell) {
        var x = pad + cell[1] * (colW + pad), y = pad + cell[2] * (rowH + pad) - (cell[2] ? rowH * 0.5 : 0), width = cell[3] * colW + (cell[3] - 1) * pad, height = cell[2] ? rowH * 1.25 : rowH * 0.5;
        items.push(box('rect', x, y, x + width, y + height, '#a78bfa', 3));
        items.push(label(cell[0], x + 14, y + 10, 30, ACCENT, 'left', width - 28));
      });
      return items;
    } }
  ];
  function template(id, w, h) {
    var t = TEMPLATES.find(function(x) { return x.id === id; });
    if(!t) return null;
    return t.build(Math.max(320, w || 1200), Math.max(320, h || 800)).filter(validItem);
  }

  // --- Damgalar ---
  var STAMPS = [
    { id: 'star', name: 'Yıldız' }, { id: 'check', name: 'Doğru' }, { id: 'bravo', name: 'Aferin' },
    { id: 'heart', name: 'Kalp' }, { id: 'question', name: 'Soru' }, { id: 'smile', name: 'Gülen yüz' }, { id: 'cross', name: 'Yanlış' }, { id: 'arrow', name: 'Ok' }
  ];
  function drawStamp(ctx, id, s) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    function circle(fill, stroke) { ctx.beginPath(); ctx.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); if(stroke) { ctx.lineWidth = s * 0.05; ctx.strokeStyle = stroke; ctx.stroke(); } }
    if(id === 'star') {
      ctx.beginPath();
      for(var i = 0; i < 10; i++) { var r = i % 2 ? s * 0.2 : s * 0.46, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(s / 2 + Math.cos(a) * r, s * 0.53 + Math.sin(a) * r); }
      ctx.closePath(); ctx.fillStyle = '#facc15'; ctx.fill(); ctx.lineWidth = s * 0.045; ctx.strokeStyle = '#b45309'; ctx.stroke();
    } else if(id === 'check' || id === 'cross') {
      circle(id === 'check' ? '#22c55e' : '#ef4444', id === 'check' ? '#15803d' : '#b91c1c');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.1; ctx.beginPath();
      if(id === 'check') { ctx.moveTo(s * 0.28, s * 0.52); ctx.lineTo(s * 0.44, s * 0.68); ctx.lineTo(s * 0.73, s * 0.35); }
      else { ctx.moveTo(s * 0.33, s * 0.33); ctx.lineTo(s * 0.67, s * 0.67); ctx.moveTo(s * 0.67, s * 0.33); ctx.lineTo(s * 0.33, s * 0.67); }
      ctx.stroke();
    } else if(id === 'bravo') {
      ctx.fillStyle = '#6c3ded'; ctx.beginPath(); ctx.moveTo(s * 0.3, s * 0.62); ctx.lineTo(s * 0.18, s * 0.95); ctx.lineTo(s * 0.34, s * 0.88); ctx.lineTo(s * 0.42, s * 0.98); ctx.lineTo(s * 0.48, s * 0.66); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s * 0.7, s * 0.62); ctx.lineTo(s * 0.82, s * 0.95); ctx.lineTo(s * 0.66, s * 0.88); ctx.lineTo(s * 0.58, s * 0.98); ctx.lineTo(s * 0.52, s * 0.66); ctx.fill();
      ctx.beginPath(); ctx.arc(s / 2, s * 0.42, s * 0.36, 0, Math.PI * 2); ctx.fillStyle = '#facc15'; ctx.fill(); ctx.lineWidth = s * 0.04; ctx.strokeStyle = '#6c3ded'; ctx.stroke();
      ctx.fillStyle = '#4c1d95'; ctx.font = '900 ' + Math.round(s * 0.17) + 'px "Nunito", "DejaVu Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AFERİN', s / 2, s * 0.43);
    } else if(id === 'heart') {
      ctx.beginPath(); ctx.moveTo(s / 2, s * 0.86);
      ctx.bezierCurveTo(s * 0.05, s * 0.58, s * 0.12, s * 0.12, s / 2, s * 0.3);
      ctx.bezierCurveTo(s * 0.88, s * 0.12, s * 0.95, s * 0.58, s / 2, s * 0.86);
      ctx.fillStyle = '#ec4899'; ctx.fill(); ctx.lineWidth = s * 0.04; ctx.strokeStyle = '#be185d'; ctx.stroke();
    } else if(id === 'question') {
      circle('#3b82f6', '#1d4ed8'); ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(s * 0.56) + 'px "Nunito", "DejaVu Sans", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', s / 2, s * 0.53);
    } else if(id === 'smile') {
      circle('#facc15', '#ca8a04'); ctx.fillStyle = '#422006';
      ctx.beginPath(); ctx.arc(s * 0.36, s * 0.4, s * 0.05, 0, Math.PI * 2); ctx.arc(s * 0.64, s * 0.4, s * 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.lineWidth = s * 0.06; ctx.strokeStyle = '#422006'; ctx.arc(s / 2, s * 0.52, s * 0.22, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if(id === 'arrow') {
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(s * 0.08, s * 0.4); ctx.lineTo(s * 0.56, s * 0.4); ctx.lineTo(s * 0.56, s * 0.2); ctx.lineTo(s * 0.94, s * 0.5);
      ctx.lineTo(s * 0.56, s * 0.8); ctx.lineTo(s * 0.56, s * 0.6); ctx.lineTo(s * 0.08, s * 0.6); ctx.closePath(); ctx.fill(); ctx.lineWidth = s * 0.03; ctx.strokeStyle = '#c2410c'; ctx.stroke();
    }
  }
  function stampData(id, size) {
    var c = document.createElement('canvas'), s = size || 180; c.width = c.height = s;
    drawStamp(c.getContext('2d'), id, s);
    var data = c.toDataURL('image/webp', 0.9);
    return /^data:image\/webp/.test(data) ? data : c.toDataURL('image/png');
  }

  // --- Dikkat zili: dosya gerektirmeyen kısa zil sesi ---
  var audio = null;
  function bell() {
    var AC = root.AudioContext || root.webkitAudioContext; if(!AC) return false;
    try {
      audio = audio || new AC(); if(audio.state === 'suspended') audio.resume();
      var now = audio.currentTime;
      [[880, 0], [1320, 0.0], [660, 0.42], [990, 0.42]].forEach(function(n) {
        var osc = audio.createOscillator(), gain = audio.createGain();
        osc.type = 'sine'; osc.frequency.value = n[0]; osc.connect(gain); gain.connect(audio.destination);
        gain.gain.setValueAtTime(0.0001, now + n[1]); gain.gain.exponentialRampToValueAtTime(n[0] > 1000 ? 0.12 : 0.28, now + n[1] + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + n[1] + 1.4); osc.start(now + n[1]); osc.stop(now + n[1] + 1.5);
      });
      return true;
    } catch(error) { return false; }
  }

  // --- Son derslerim: IndexedDB ---
  function db() {
    return new Promise(function(resolve, reject) {
      if(!root.indexedDB) { reject(new Error('Bu tarayıcı son dersleri saklayamıyor.')); return; }
      var q = root.indexedDB.open(RECENT_DB, 1);
      q.onupgradeneeded = function() { q.result.createObjectStore('lessons', { keyPath: 'id' }); };
      q.onsuccess = function() { resolve(q.result); }; q.onerror = function() { reject(q.error || new Error('Son dersler açılamadı.')); };
    });
  }
  function tx(mode, work) {
    return db().then(function(base) { return new Promise(function(resolve, reject) {
      var t = base.transaction('lessons', mode), store = t.objectStore('lessons'), result = work(store);
      t.oncomplete = function() { base.close(); resolve(result && result.result !== undefined ? result.result : result); };
      t.onerror = t.onabort = function() { base.close(); reject(t.error || new Error('Son dersler kaydedilemedi.')); };
    }); });
  }
  function listRecent() { return tx('readonly', function(store) { return store.getAll(); }).then(function(rows) { return (rows || []).sort(function(a, b) { return b.updated - a.updated; }); }); }
  function putRecent(entry) {
    return tx('readwrite', function(store) { store.put(entry); }).then(listRecent).then(function(rows) {
      var extra = rows.slice(RECENT_LIMIT); if(!extra.length) return rows.slice(0, RECENT_LIMIT);
      return tx('readwrite', function(store) { extra.forEach(function(r) { store.delete(r.id); }); }).then(function() { return rows.slice(0, RECENT_LIMIT); });
    });
  }
  function removeRecent(id) { return tx('readwrite', function(store) { store.delete(id); }); }

  function prefs() { try { var p = JSON.parse(root.localStorage.getItem(PREFS)); return p && typeof p === 'object' ? p : {}; } catch(error) { return {}; } }
  function savePrefs(p) { try { root.localStorage.setItem(PREFS, JSON.stringify(p)); } catch(error) {} }
  function html(name) { return root.SmartboardIcons ? root.SmartboardIcons.html(name) : ''; }
  function esc(text) { return String(text).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function init(api) {
    var stage = api.stage, toolbar = api.toolbar, p = prefs(), lesson = null, stamp = null, toastTimer = null, lessonId = null, recentTimer = null;
    var params = new URLSearchParams(root.location.search || '');
    var title = String(params.get('ders') || p.title || 'Akıllı Tahta').slice(0, 120), group = String(params.get('sinif') || '').slice(0, 60);
    if(params.get('ders')) { p.title = title; savePrefs(p); }
    var chrome = document.createElement('div'); chrome.className = 'sl-chrome'; chrome.hidden = true;
    chrome.innerHTML =
      '<div class="sl-top sl-top-left"><button type="button" class="sl-btn" data-sl="exit" title="Ders modundan çık">' + html('chevron-left') + '<span>Çık</span></button>' +
        '<div class="sl-title"><span class="sl-title-text" contenteditable="true" spellcheck="false" role="textbox" aria-label="Ders adı"></span><small class="sl-subtitle"></small></div><time class="sl-clock" aria-label="Saat"></time></div>' +
      '<div class="sl-top sl-top-right">' +
  '<div class="sl-zoom" role="group" aria-label="Yakınlaştırma"><button type="button" data-sl="zoom-out" title="Uzaklaştır" aria-label="Uzaklaştır">' + html('minus') + '</button><output class="sl-zoom-value">%100</output>' +
        '<button type="button" data-sl="zoom-in" title="Yakınlaştır" aria-label="Yakınlaştır">' + html('plus') + '</button><button type="button" data-sl="zoom-reset" title="Sığdır" aria-label="Yakınlaştırmayı sıfırla">' + html('scan') + '</button></div>' + '<span class="sl-saved" role="status" aria-live="polite">' + html('check') + '<span class="sl-saved-text">Kaydedildi</span></span>' +
        '<button type="button" class="sl-btn" data-sl="file" title="Ders dosyasını kaydet (Ctrl+S)">' + html('save') + '<span>Kaydet</span></button>' +
        '<button type="button" class="sl-btn" data-sl="fullscreen" title="Tam ekran">' + html('maximize') + '<span>Tam ekran</span></button>' +
        '<button type="button" class="sl-btn sl-icon-only" data-sl="menu" aria-haspopup="true" aria-expanded="false" title="Diğer">' + html('ellipsis') + '</button></div>' +
      '<div class="sl-menu" role="menu" hidden>' +
        '<button type="button" role="menuitem" data-sl="new">' + html('file-plus-2') + 'Yeni ders</button>' +
        '<button type="button" role="menuitem" data-sl="recent">' + html('folder-open') + 'Son derslerim</button>' +
        '<button type="button" role="menuitem" data-sl="open">' + html('file-up') + 'Dosya aç (ders, PDF)</button>' +
        '<button type="button" role="menuitem" data-sl="file">' + html('save') + 'Ders dosyasını kaydet</button>' +
        '<button type="button" role="menuitem" data-sl="png">' + html('download') + 'Sayfayı resim olarak indir</button>' +
        '<button type="button" role="menuitem" data-sl="print">' + html('printer') + 'Yazdır</button>' +
        '<hr><label class="sl-check"><input type="checkbox" data-sl-pref="large"> Büyük düğmeler</label>' +
        '<label class="sl-check"><input type="checkbox" data-sl-pref="left"> Solak düzen</label>' +
        '<label class="sl-check"><input type="checkbox" data-sl-pref="snap"> Şekil düzeltme (çizip bekle)</label>' +
        '<label class="sl-check"><input type="checkbox" data-sl-pref="palm"> Avuçla silme (deneysel)</label>' +
        '<hr><button type="button" role="menuitem" data-sl="shortcuts">' + html('circle-help') + 'Kısayollar</button></div>' +
      '<div class="sl-quick" role="group" aria-label="Hızlı kalem ayarı">' + QUICK_COLORS.map(function(c) {
        return '<button type="button" class="sl-swatch" data-lesson-color="' + c[0] + '" style="--swatch:' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] + '"></button>';
      }).join('') + '<button type="button" class="sl-more-colors" data-sl="colors">+ Renkler</button><span class="sl-sep" aria-hidden="true"></span>' +
        QUICK_SIZES.map(function(s) { return '<button type="button" class="sl-size" data-lesson-size="' + s[0] + '" title="' + s[1] + '" aria-label="' + s[1] + ' kalem"><i style="--dot:' + (s[0] + 3) + 'px"></i></button>'; }).join('') + '</div>' +
      '<div class="sl-pages" role="group" aria-label="Sayfalar"><div class="sl-page-list"></div><button type="button" class="sl-page-add" data-sl="page-add" title="Yeni sayfa" aria-label="Yeni sayfa">' + html('plus') + '</button></div>' +
      '<div class="sl-page-menu" role="menu" hidden><button type="button" data-sl="page-template">' + html('files') + 'Şablonlu sayfa ekle</button><button type="button" data-sl="page-copy">' + html('copy') + 'Çoğalt</button>' +
        '<button type="button" data-sl="page-left">' + html('chevron-left') + 'Sola taşı</button><button type="button" data-sl="page-right">' + html('chevron-right') + 'Sağa taşı</button>' +
        '<button type="button" class="is-danger" data-sl="page-delete">' + html('trash-2') + 'Sil</button></div>' +
      '<div class="sl-sheet" hidden role="dialog" aria-modal="false"><div class="sl-sheet-card"><div class="sl-sheet-head"><h3></h3><button type="button" class="sl-btn sl-icon-only" data-sl="sheet-close" aria-label="Kapat">' + html('x') + '</button></div><div class="sl-sheet-body"></div></div></div>' +
      '<div class="sl-toast" role="status" aria-live="polite" hidden><span></span><button type="button" data-sl="toast-action"></button></div>' +
      '<div class="sl-hint" hidden><span></span><button type="button" data-sl="stamp-done">Bitti</button></div>';
    stage.appendChild(chrome);
    ['.sl-toast', '.sl-sheet', '.sl-hint'].forEach(function(sel) { stage.appendChild(chrome.querySelector(sel)); });
    var titleText = chrome.querySelector('.sl-title-text'), subtitle = chrome.querySelector('.sl-subtitle'), menu = chrome.querySelector('.sl-menu');
    var quick = chrome.querySelector('.sl-quick'), pageList = chrome.querySelector('.sl-page-list'), pageMenu = chrome.querySelector('.sl-page-menu');
    var sheet = stage.querySelector('.sl-sheet'), toastEl = stage.querySelector('.sl-toast'), hint = stage.querySelector('.sl-hint'), saved = chrome.querySelector('.sl-saved');
    var menuPage = 0, toastAction = null;
    titleText.textContent = title; subtitle.textContent = group ? group + (params.get('ders') ? ' · Ajandadan' : '') : '';
    subtitle.hidden = !subtitle.textContent;
    titleText.addEventListener('input', function() { title = titleText.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Akıllı Tahta'; p.title = title; savePrefs(p); });
    titleText.addEventListener('keydown', function(e) { if(e.key === 'Enter') { e.preventDefault(); titleText.blur(); } });
    var clock = chrome.querySelector('.sl-clock'), clockFormat = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });
    function tickClock() { clock.textContent = clockFormat.format(new Date()); }
    tickClock(); setInterval(tickClock, 15000);

    // Ana çubuğa etiket ve eksik düğmeleri ekle.
    var LABELS = { select: 'Seç', penGroupBtn: 'Kalem', shapeGroupBtn: 'Şekil', boardProtractorBtn: 'Matematik', boardAddonsToolbarBtn: 'Araçlar', sandGroupBtn: 'Kum',
      text: 'Yazı', pan: 'Kaydır', pageGroupBtn: 'Sayfa', boardPdfToolBtn: 'Dosya', clearBoardBtn: 'Temizle' };
    var grid = toolbar.querySelector('.tool-grid-4');
    function extraButton(attr, value, icon, text, title) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'toolbar-btn sl-extra'; b.setAttribute(attr, value); b.title = title; b.setAttribute('aria-label', title);
      b.innerHTML = html(icon); return b;
    }
    var highlighter = extraButton('data-lesson-tool', 'highlighter', 'highlighter', 'Fosforlu', 'Fosforlu kalem'), eraser = extraButton('data-lesson-tool', 'eraser', 'eraser', 'Silgi', 'Silgi');
    var undo = extraButton('data-lesson-action', 'undo', 'undo-2', 'Geri al', 'Geri al (Ctrl+Z)'), redo = extraButton('data-lesson-action', 'redo', 'redo-2', 'İleri', 'İleri al (Ctrl+Shift+Z)');
    LABELS.highlighter = 'Fosforlu'; LABELS.eraser = 'Silgi'; LABELS.undo = 'Geri al'; LABELS.redo = 'İleri';
    var pen = toolbar.querySelector('#penGroupBtn'), shapes = toolbar.querySelector('#shapeGroupBtn');
    pen.after(highlighter, eraser);
    var divider = document.createElement('span'); divider.className = 'sl-divider'; divider.setAttribute('aria-hidden', 'true');
    var divider2 = divider.cloneNode();
    var textBtn = toolbar.querySelector('[data-board-tool="text"]'), panBtn = toolbar.querySelector('#boardToolbar [data-board-tool="pan"]');
    shapes.after(textBtn); textBtn.after(divider, undo, redo, divider2);
    grid.querySelectorAll(':scope > button').forEach(function(b) {
      var key = b.dataset.boardTool || b.dataset.lessonTool || b.dataset.lessonAction || b.id; var text = LABELS[key];
      if(text && !b.querySelector('.sl-label')) { var span = document.createElement('span'); span.className = 'sl-label'; span.textContent = text; b.appendChild(span); }
    });
    if(panBtn) panBtn.classList.add('sl-secondary');
    highlighter.addEventListener('click', function() { api.setTool('highlighter'); sync(); });
    eraser.addEventListener('click', function() { api.setTool('eraser'); sync(); });
    undo.addEventListener('click', function() { api.undo(); sync(); });
    redo.addEventListener('click', function() { api.redo(); sync(); });

    function fullscreen() { return stage.classList.contains('is-board-fullscreen') || (document.fullscreenElement || document.webkitFullscreenElement) === stage; }
    // PDF açıkken kendi okuma çubuğu kullanılır; ders modu kabuğu PDF kapanınca geri gelir.
    function active() { return fullscreen() && !api.pdf(); }
    function setLesson(on, remember) {
      if(on && !stage.classList.contains('is-board-fullscreen') && !(document.fullscreenElement || document.webkitFullscreenElement)) api.focusBoard();
      if(!on && fullscreen()) api.exitFullscreen();
      if(remember) { p.on = !!on; delete p.off; savePrefs(p); }
      sync();
    }
    function sync() {
      var on = active(); lesson = on;
      var dockChanged = toolbar.classList.contains('is-dock') !== on;
      chrome.hidden = !on; document.body.classList.toggle('has-lesson-mode', on); stage.classList.toggle('is-lesson-mode', on); toolbar.classList.toggle('is-dock', on);
      toolbar.classList.toggle('is-large', !!p.large); chrome.classList.toggle('is-left', !!p.left); toolbar.classList.toggle('is-left', !!p.left);
      chrome.querySelectorAll('[data-sl-pref]').forEach(function(input) { input.checked = !!p[input.dataset.slPref]; });
      var tool = api.tool(), drawing = ['pen', 'highlighter', 'chalk', 'pencil'].indexOf(tool) >= 0, color = api.color(), size = api.size();
      highlighter.classList.toggle('is-active', tool === 'highlighter'); eraser.classList.toggle('is-active', tool === 'eraser');
      pen.classList.toggle('is-active', ['pen', 'chalk', 'pencil'].indexOf(tool) >= 0);
      var panelOpen = !!toolbar.querySelector('.float-panel.is-open');
      quick.hidden = !on || !drawing || panelOpen || api.sandbox() || !!stamp;
      quick.querySelectorAll('[data-lesson-color]').forEach(function(b) { b.setAttribute('aria-pressed', String(b.dataset.lessonColor === color)); });
      quick.querySelectorAll('[data-lesson-size]').forEach(function(b) { var v = Number(b.dataset.lessonSize); b.setAttribute('aria-pressed', String(Math.abs(v - size) <= 1)); });
      var history = api.history(); undo.disabled = !history.undo; redo.disabled = !history.redo;
      chrome.querySelector('.sl-zoom-value').textContent = '%' + Math.round(api.zoom() * 100);
      chrome.querySelector('.sl-pages').hidden = api.pdf();
      renderPages();
      if(on) placeQuick();
      if(dockChanged) requestAnimationFrame(function() { api.layout(); });
    }
    function placeQuick() {
      if(quick.hidden) return;
      var r = toolbar.getBoundingClientRect();
      quick.style.left = Math.max(8, Math.min(root.innerWidth - quick.offsetWidth - 8, r.left + r.width / 2 - quick.offsetWidth / 2)) + 'px';
      quick.style.top = Math.max(8, r.top - quick.offsetHeight - 10) + 'px';
    }
    var thumbs = new Map();
    function renderPages() {
      if(!lesson || api.pdf()) return;
      var count = api.pageCount(), index = api.pageIndex();
      while(pageList.children.length > count) pageList.lastChild.remove();
      for(var i = 0; i < count; i++) {
        var b = pageList.children[i];
        if(!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'sl-page'; b.innerHTML = '<canvas width="96" height="60"></canvas><span></span>'; pageList.appendChild(b); }
        b.dataset.page = i; b.querySelector('span').textContent = i + 1; b.setAttribute('aria-label', (i + 1) + '. sayfa'); b.setAttribute('aria-current', i === index ? 'page' : 'false');
        var version = api.pageVersion(i);
        if(thumbs.get(b) !== version) { thumbs.set(b, version); api.thumbnail(i, b.querySelector('canvas')); }
      }
      var current = pageList.children[index]; if(current && current.scrollIntoView) current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    var pressTimer = null;
    pageList.addEventListener('click', function(e) { var b = e.target.closest('.sl-page'); if(!b || b.dataset.longpress) { if(b) delete b.dataset.longpress; return; } api.goPage(Number(b.dataset.page)); sync(); });
    pageList.addEventListener('contextmenu', function(e) { var b = e.target.closest('.sl-page'); if(!b) return; e.preventDefault(); openPageMenu(b); });
    pageList.addEventListener('pointerdown', function(e) { var b = e.target.closest('.sl-page'); if(!b) return; clearTimeout(pressTimer); pressTimer = setTimeout(function() { b.dataset.longpress = '1'; openPageMenu(b); }, 550); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function(n) { pageList.addEventListener(n, function() { clearTimeout(pressTimer); }); });
    function openPageMenu(b) {
      menuPage = Number(b.dataset.page); api.goPage(menuPage); sync();
      var r = b.getBoundingClientRect();
      pageMenu.hidden = false; pageMenu.style.left = Math.max(8, Math.min(root.innerWidth - pageMenu.offsetWidth - 8, r.right + 8)) + 'px'; pageMenu.style.top = Math.max(8, Math.min(root.innerHeight - pageMenu.offsetHeight - 8, r.top)) + 'px';
      pageMenu.querySelector('[data-sl="page-left"]').disabled = menuPage === 0; pageMenu.querySelector('[data-sl="page-right"]').disabled = menuPage === api.pageCount() - 1;
    }
    function closeMenus() { menu.hidden = true; pageMenu.hidden = true; chrome.querySelector('[data-sl="menu"]').setAttribute('aria-expanded', 'false'); }

    function toast(text, actionText, action, ms) {
      clearTimeout(toastTimer); toastEl.querySelector('span').textContent = text; var btn = toastEl.querySelector('button');
      btn.hidden = !actionText; btn.textContent = actionText || ''; toastAction = action || null; toastEl.hidden = false;
      if(!active()) { toastEl.classList.add('is-page'); } else toastEl.classList.remove('is-page');
      toastTimer = setTimeout(function() { toastEl.hidden = true; toastAction = null; }, ms || 8000);
    }
    function showSheet(heading, body) {
      sheet.querySelector('h3').textContent = heading; var target = sheet.querySelector('.sl-sheet-body'); target.replaceChildren();
      if(typeof body === 'string') target.innerHTML = body; else target.appendChild(body);
      sheet.hidden = false; var close = sheet.querySelector('[data-sl="sheet-close"]'); close.focus(); return target;
    }
    function hideSheet() { sheet.hidden = true; }
    function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function() { a.remove(); URL.revokeObjectURL(a.href); }, 4000); }
    function currentDoc() { var d = api.snapshot(); d.title = title; return d; }
    function saveFile() {
      if(api.pdf()) { api.savePdfProject(); return; }
      api.commit();
      download(new Blob([serialize(currentDoc())], { type: 'application/json' }), fileName(title));
      toast('Ders dosyası indirildi. Menüden "Dosya aç" ile tekrar açabilirsin.');
    }
    function openLessonText(text, name) {
      var doc = parse(text); rememberCurrent();
      api.load(doc); title = doc.title || String(name || 'Ders').replace(/\.tahta$/i, ''); titleText.textContent = title; p.title = title; savePrefs(p);
      lessonId = 'ders-' + Date.now(); sync(); toast('"' + title + '" açıldı.');
    }
    function lessonEntry() {
      var d = currentDoc(), canvas = document.createElement('canvas'); canvas.width = 192; canvas.height = 120; api.thumbnail(d.pageIndex, canvas);
      var thumb = ''; try { thumb = canvas.toDataURL('image/jpeg', 0.7); } catch(error) {}
      var items = d.pages.reduce(function(n, page) { return n + page.items.length; }, 0);
      return { id: lessonId || (lessonId = 'ders-' + Date.now()), title: title, updated: Date.now(), pages: d.pages.length, items: items, thumb: thumb, data: serialize(d) };
    }
    function rememberCurrent() {
      if(api.pdf()) return Promise.resolve();
      var entry = lessonEntry(); if(!entry.items) return Promise.resolve();
      return putRecent(entry).catch(function() {});
    }
    function scheduleRecent() { clearTimeout(recentTimer); recentTimer = setTimeout(function() { rememberCurrent(); }, 4000); }
    function newLesson() {
      rememberCurrent().then(function() {
        api.load({ pages: [{ items: [] }], pageIndex: 0 }); lessonId = 'ders-' + Date.now(); title = 'Yeni ders'; titleText.textContent = title; p.title = title; savePrefs(p); sync();
        toast('Yeni ders açıldı. Önceki ders "Son derslerim"de.', 'Son derslerim', showRecent);
      });
    }
    function showRecent() {
      closeMenus(); var list = document.createElement('div'); list.className = 'sl-recent'; list.textContent = 'Yükleniyor…';
      showSheet('Son derslerim', list);
      rememberCurrent().then(listRecent).then(function(rows) {
        list.replaceChildren();
        if(!rows.length) { list.innerHTML = '<p class="sl-empty">Henüz kayıtlı ders yok. Tahtaya yazdıkça son 10 ders burada saklanır.</p>'; return; }
        var date = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
        rows.forEach(function(row) {
          var card = document.createElement('div'); card.className = 'sl-recent-card' + (row.id === lessonId ? ' is-current' : '');
          card.innerHTML = '<button type="button" class="sl-recent-open">' + (row.thumb ? '<img alt="" src="' + esc(row.thumb) + '">' : '<span class="sl-recent-blank"></span>') +
            '<strong></strong><small></small></button><button type="button" class="sl-recent-delete" aria-label="Listeden kaldır" title="Listeden kaldır">' + html('trash-2') + '</button>';
          card.querySelector('strong').textContent = row.title; card.querySelector('small').textContent = date.format(new Date(row.updated)) + ' · ' + row.pages + ' sayfa';
          card.querySelector('.sl-recent-open').addEventListener('click', function() {
            if(row.id === lessonId) { hideSheet(); return; }
            rememberCurrent().then(function() { try { openLessonText(row.data, row.title); lessonId = row.id; hideSheet(); } catch(error) { toast(error.message); } });
          });
          card.querySelector('.sl-recent-delete').addEventListener('click', function() { removeRecent(row.id).then(function() { card.remove(); }); });
          list.appendChild(card);
        });
      }).catch(function(error) { list.textContent = error.message; });
    }
    function showTemplates() {
      closeMenus(); var grid = document.createElement('div'); grid.className = 'sl-template-grid';
      TEMPLATES.forEach(function(t) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'sl-template'; b.innerHTML = '<canvas width="192" height="120"></canvas><strong></strong>';
        b.querySelector('strong').textContent = t.name; api.paintItems(template(t.id, 1200, 750), 1200, 750, b.querySelector('canvas'));
        b.addEventListener('click', function() { addTemplate(t.id); hideSheet(); }); grid.appendChild(b);
      });
      showSheet('Şablonlu sayfa ekle', grid);
    }
    function addTemplate(id) {
      var size = api.pageSizeLogical(), items = template(id, size.width, size.height), t = TEMPLATES.find(function(x) { return x.id === id; });
      if(!items) return; api.insertPage(items); sync();
      toast('"' + t.name + '" sayfası eklendi. Yazıları Seç aracıyla taşıyabilirsin.', 'Geri al', function() { api.removePage(api.pageIndex()); sync(); });
    }
    function showStamps() {
      closeMenus(); var grid = document.createElement('div'); grid.className = 'sl-stamp-grid';
      STAMPS.forEach(function(s) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'sl-stamp'; b.innerHTML = '<canvas width="96" height="96"></canvas><span></span>';
        b.querySelector('span').textContent = s.name; drawStamp(b.querySelector('canvas').getContext('2d'), s.id, 96);
        b.addEventListener('click', function() { startStamp(s); hideSheet(); }); grid.appendChild(b);
      });
      showSheet('Damgalar', grid);
    }
    function startStamp(s) {
      stamp = { id: s.id, name: s.name, src: stampData(s.id, 180) };
      hint.hidden = false; hint.querySelector('span').textContent = s.name + ' damgası: tahtada istediğin yere dokun.'; stage.classList.add('is-stamping'); sync();
    }
    function stopStamp() { stamp = null; hint.hidden = true; stage.classList.remove('is-stamping'); sync(); }
    function placeStamp(evt) {
      if(!stamp) return false;
      api.addImageAt(stamp.src, evt, 96); return true;
    }
    function shortcuts() {
      closeMenus();
      showSheet('Kısayollar', '<dl class="sl-keys">' + [['P', 'Kalem'], ['H', 'Fosforlu kalem'], ['C', 'Tebeşir'], ['K', 'Karakalem'], ['E', 'Silgi'], ['V', 'Seç'], ['T', 'Yazı'], ['M', 'Sayfayı kaydır'],
        ['Ctrl/Cmd + Z', 'Geri al'], ['Ctrl/Cmd + Shift + Z', 'İleri al'], ['Ctrl/Cmd + S', 'Ders dosyasını kaydet'], ['Page Down / Page Up', 'Sonraki / önceki sayfa'], ['2', 'Dikkat zili'], ['Esc', 'Paneli veya damgayı kapat']].map(function(r) {
          return '<dt><kbd>' + esc(r[0]) + '</kbd></dt><dd>' + esc(r[1]) + '</dd>';
        }).join('') + '</dl>');
    }

    stage.addEventListener('click', function(e) {
      var b = e.target.closest('[data-sl]'); if(!b || !stage.contains(b)) return;
      var cmd = b.dataset.sl;
      if(cmd !== 'menu') closeMenus();
      if(cmd === 'exit') setLesson(false, true);
      else if(cmd === 'fullscreen') api.toggleFullscreen();
      else if(cmd === 'menu') { menu.hidden = !menu.hidden; b.setAttribute('aria-expanded', String(!menu.hidden)); }
      else if(cmd === 'file') saveFile();
      else if(cmd === 'open') api.openFiles();
      else if(cmd === 'png') api.exportPng();
      else if(cmd === 'print') api.print();
      else if(cmd === 'new') newLesson();
      else if(cmd === 'recent') showRecent();
      else if(cmd === 'shortcuts') shortcuts();
      else if(cmd === 'colors') { api.openPenPanel(); sync(); }
      else if(cmd === 'zoom-in') { api.setZoom(api.zoom() * 1.18); sync(); }
      else if(cmd === 'zoom-out') { api.setZoom(api.zoom() / 1.18); sync(); }
      else if(cmd === 'zoom-reset') { api.setZoom(1); sync(); }
      else if(cmd === 'page-add') { api.addPage(); sync(); }
      else if(cmd === 'page-template') showTemplates();
      else if(cmd === 'page-copy') { api.duplicatePage(menuPage); sync(); toast('Sayfa çoğaltıldı.'); }
      else if(cmd === 'page-left' || cmd === 'page-right') { api.movePage(menuPage, cmd === 'page-left' ? -1 : 1); sync(); }
      else if(cmd === 'page-delete') { api.deletePage(); sync(); }
      else if(cmd === 'sheet-close') hideSheet();
      else if(cmd === 'toast-action') { var action = toastAction; toastEl.hidden = true; toastAction = null; if(action) action(); }
      else if(cmd === 'stamp-done') stopStamp();
    });
    chrome.querySelectorAll('[data-sl-pref]').forEach(function(input) {
      input.addEventListener('change', function() { p[input.dataset.slPref] = input.checked; savePrefs(p); sync(); api.layout(); });
    });
    quick.addEventListener('click', function(e) {
      var c = e.target.closest('[data-lesson-color]'), s = e.target.closest('[data-lesson-size]');
      if(c) api.setColor(c.dataset.lessonColor); if(s) api.setSize(Number(s.dataset.lessonSize)); sync();
    });
    document.addEventListener('pointerdown', function(e) {
      if(!menu.hidden && !e.target.closest('.sl-menu,[data-sl="menu"]')) closeMenus();
      if(!pageMenu.hidden && !e.target.closest('.sl-page-menu,.sl-page')) closeMenus();
    }, true);
    document.addEventListener('keydown', function(e) {
      if(e.key === 'Escape') { if(stamp) stopStamp(); if(!sheet.hidden) hideSheet(); closeMenus(); }
      var editing = e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if(editing) return;
      if((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); if(api.saveBoard) api.saveBoard(); else saveFile(); }
      if(!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '2') { if(bell()) toast('Dikkat zili çaldı.', null, null, 2000); }
      if(!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === 'PageDown' || e.key === 'PageUp') && active()) { e.preventDefault(); api.goPage(api.pageIndex() + (e.key === 'PageDown' ? 1 : -1)); sync(); }
    });
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function(n) { document.addEventListener(n, function() { setTimeout(sync, 30); }); });
    root.addEventListener('resize', function() { if(lesson) placeQuick(); });

    var savedTimer = null;
    function changed() {
      saved.classList.add('is-saving'); saved.querySelector('.sl-saved-text').textContent = 'Kaydediliyor';
      clearTimeout(savedTimer); savedTimer = setTimeout(function() { saved.classList.remove('is-saving'); saved.querySelector('.sl-saved-text').textContent = 'Kaydedildi'; }, 2000);
      scheduleRecent(); if(lesson) { var h = api.history(); undo.disabled = !h.undo; redo.disabled = !h.redo; renderPages(); }
    }
    // İlk açılışta klasik sayfa; öğretmen Ders modunu bir kez seçince hatırlanır. Ajandadan gelen ?ders= bağlantısı doğrudan ders modunda açar.
    if((p.on || params.has('ders')) && !params.has('sayfa')) setLesson(true); else sync();
    lessonId = p.lessonId || ('ders-' + Date.now()); p.lessonId = lessonId; savePrefs(p);
    root.addEventListener('pagehide', function() { if(!api.pdf()) { var entry = lessonEntry(); if(entry.items) putRecent(entry).catch(function() {}); } });

    return {
      sync: sync, changed: changed, toast: toast, active: active, enter: function() { setLesson(true, true); if(!(document.fullscreenElement || document.webkitFullscreenElement)) api.toggleFullscreen(); }, exit: function() { setLesson(false, true); },
      stampActive: function() { return !!stamp; }, placeStamp: placeStamp, stopStamp: stopStamp,
      openFile: function(file) { return file.text().then(function(text) { openLessonText(text, file.name); }).catch(function(error) { toast(error.message || 'Ders dosyası açılamadı.'); throw error; }); },
      saveFile: saveFile, showTemplates: showTemplates, showStamps: showStamps, showRecent: showRecent, addTemplate: addTemplate, bell: bell,
      prefs: function() { return p; }, newLesson: newLesson
    };
  }

  root.SmartboardLesson = {
    init: init, serialize: serialize, parse: parse, looksLikeLessonFile: looksLikeLessonFile, fileName: fileName, validItem: validItem,
    recognizeShape: recognizeShape, shapeItem: shapeItem, isPalm: isPalm, pressureWeight: pressureWeight,
    templates: TEMPLATES.map(function(t) { return { id: t.id, name: t.name }; }), template: template, stamps: STAMPS.slice(), drawStamp: drawStamp, stampData: stampData, bell: bell
  };
  if(typeof module !== 'undefined' && module.exports) module.exports = root.SmartboardLesson;
})(typeof window !== 'undefined' ? window : globalThis);
