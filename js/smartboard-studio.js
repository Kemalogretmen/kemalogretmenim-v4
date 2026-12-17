(function(root) {
  'use strict';
  var CATALOG = [
    ['spotlight', 'Odak ışığı', 'scan-eye'], ['shade', 'Ekran perdesi', 'panel-top-close'],
    ['laser', 'Lazer işaretçi', 'mouse-pointer-2'], ['reading', 'Okuma şeridi', 'book-open'], ['timer', 'Görsel süre', 'timer'],
    ['random', 'Öğrenci seç', 'shuffle'], ['groups', 'Grup oluştur', 'users'],
    ['score', 'Puan tablosu', 'trophy'], ['signal', 'Çalışma modu', 'traffic-cone'],
    ['note', 'Ders notu', 'sticky-note'], ['noise', 'Ses göstergesi', 'mic'],
    ['image', 'Görsel ekle', 'image-plus'],
    ['bell', 'Dikkat zili', 'bell'], ['dice', 'Zar ve yazı-tura', 'dice-5'], ['magnifier', 'Büyüteç', 'search'],
    ['blackout', 'Ekranı karart', 'moon'], ['race', 'Yarışma modu', 'columns-3'],
    ['templates', 'Hazır sayfalar', 'layout-template'], ['stamps', 'Ödül damgaları', 'stamp']
  ];
  var GROUPS = [
    ['Dikkat ve odak', ['bell', 'blackout', 'spotlight', 'shade', 'laser', 'reading', 'magnifier']],
    ['Sınıf yönetimi', ['timer', 'signal', 'noise', 'note']],
    ['Öğrenciler', ['random', 'groups', 'score', 'race']],
    ['Oyun ve şans', ['dice']],
    ['Tahtaya ekle', ['templates', 'stamps', 'image']]
  ];
  var EFFECTS = ['spotlight', 'shade', 'laser', 'reading', 'magnifier', 'blackout'];
  function fold(text) { return String(text || '').toLocaleLowerCase('tr-TR').replace(/[ıi̇]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c'); }
  function rollDice(count, random) {
    var r = random || Math.random;
    return Array.from({ length: Math.max(1, Math.min(3, Math.floor(count) || 1)) }, function() { return 1 + Math.floor(r() * 6); });
  }
  function wheelIndex(angle, count) {
    // İbre üstte (-90°). Dilim i, -90° + i*dilim açısından başlar; çark "angle" kadar döndüğünde ibrenin gösterdiği dilim.
    var slice = Math.PI * 2 / Math.max(1, count), a = ((-angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(a / slice) % Math.max(1, count);
  }
  // Lucide ISC paths embedded for essential controls: no SVG-mask request is needed.
  var CONTROL_ICONS = {
    move: '<path d="M12 2v20m3-3-3 3-3-3m10-10 3 3-3 3M2 12h20M5 9l-3 3 3 3m4-10 3-3 3 3"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="m18 6-12 12M6 6l12 12"/>'
  };
  function icon(name) {
    if(CONTROL_ICONS[name]) return '<svg class="sb-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + CONTROL_ICONS[name] + '</svg>';
    return '<span class="sb-icon" aria-hidden="true" style="--sb-icon:url(/assets/smartboard-icons/' + name + '.svg)"></span>';
  }
  function iconButton(name, title, action) { return '<button type="button" class="sb-icon-button" title="' + title + '" aria-label="' + title + '" data-sb-action="' + action + '">' + icon(name) + '</button>'; }
  function splitNames(value) { return String(value || '').split(/[\n,;]/).map(function(s) { return s.trim(); }).filter(Boolean).slice(0, 200); }
  function shuffled(list) {
    var result = list.slice();
    for(var i = result.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = result[i]; result[i] = result[j]; result[j] = t; }
    return result;
  }
  function makeGroups(names, count) {
    var groups = Array.from({ length: Math.max(1, Math.min(names.length || 1, Math.floor(count) || 1)) }, function() { return []; });
    shuffled(names).forEach(function(name, i) { groups[i % groups.length].push(name); }); return groups;
  }
  function remaining(timer, now) { return Math.max(0, timer.running ? timer.deadline - now : timer.left); }
  function init(api) {
    var stage = api.stage, launch = document.getElementById('boardAddonsBtn');
    var launches = [launch, document.getElementById('boardAddonsToolbarBtn')].filter(Boolean), activeLaunch = launch;
    var host = document.createElement('div'); host.className = 'sb-layer'; host.id = 'smartboardAddons'; document.body.appendChild(host);
    var catalog = document.createElement('aside'); catalog.className = 'sb-catalog'; catalog.id = 'smartboardCatalog'; catalog.hidden = true;
    catalog.setAttribute('aria-label', 'Akıllı Tahta eklentileri');
    function toolButton(id) { var item = CATALOG.find(function(t) { return t[0] === id; }); return '<button type="button" data-sb-tool="' + item[0] + '" data-sb-search="' + fold(item[1]) + '">' + icon(item[2]) + '<span>' + item[1] + '</span></button>'; }
    catalog.innerHTML = '<div class="sb-heading"><h3>Ders Araçları</h3>' + iconButton('x', 'Eklentileri kapat', 'close-catalog') + '</div>' +
      '<label class="sb-search">' + icon('search') + '<input type="search" placeholder="Araç ara: zar, süre, çark…" aria-label="Araç ara"></label>' +
      '<div class="sb-recent" hidden><h4>Son kullanılanlar</h4><div class="sb-recent-row"></div></div>' +
      GROUPS.map(function(group) { return '<section class="sb-group"><h4>' + group[0] + '</h4><div class="sb-tool-grid">' + group[1].map(toolButton).join('') + '</div></section>'; }).join('') +
      '<p class="sb-empty" hidden>Bu adla bir araç yok.</p><div class="sb-shortcuts"><a href="/ogretmen/matematik.html">Matematik araçları</a><a href="/ogretmen/sinifimcark.html">Sınıf çarkı</a><a href="/sinif-kaynaklari.html?tur=document">Dokümanlar</a></div><p class="sb-status" role="status"></p>';
    document.body.appendChild(catalog);
    var RECENT = 'kemal_smartboard_recent_tools_v1', recent = [];
    try { recent = (JSON.parse(localStorage.getItem(RECENT)) || []).filter(function(id) { return CATALOG.some(function(t) { return t[0] === id; }); }).slice(0, 4); } catch(error) { recent = []; }
    function renderRecent() {
      var box = catalog.querySelector('.sb-recent'); box.hidden = !recent.length;
      box.querySelector('.sb-recent-row').innerHTML = recent.map(function(id) { var item = CATALOG.find(function(t) { return t[0] === id; }); return '<button type="button" data-sb-recent="' + id + '" title="' + item[1] + '">' + icon(item[2]) + '<span>' + item[1] + '</span></button>'; }).join('');
    }
    function remember(id) { recent = [id].concat(recent.filter(function(x) { return x !== id; })).slice(0, 4); try { localStorage.setItem(RECENT, JSON.stringify(recent)); } catch(error) {} renderRecent(); }
    renderRecent();
    var search = catalog.querySelector('.sb-search input');
    search.addEventListener('input', function() {
      var q = fold(search.value.trim()), any = false;
      catalog.querySelectorAll('.sb-group').forEach(function(group) {
        var shown = 0; group.querySelectorAll('[data-sb-tool]').forEach(function(button) { var ok = !q || button.dataset.sbSearch.indexOf(q) >= 0; button.hidden = !ok; if(ok) shown++; });
        group.hidden = !shown; if(shown) any = true;
      });
      catalog.querySelector('.sb-recent').hidden = !!q || !recent.length; catalog.querySelector('.sb-empty').hidden = any;
    });
    search.addEventListener('keydown', function(e) { if(e.key === 'Enter') { var first = catalog.querySelector('.sb-group:not([hidden]) [data-sb-tool]:not([hidden])'); if(first) { e.preventDefault(); first.click(); } } });
    var widgets = new Map(), stored = {}, effect = null, resizeQueued = false, sandbox = false;
    var STORAGE = 'kemal_smartboard_addons_v1';
    try { var parsed = JSON.parse(localStorage.getItem(STORAGE)); if(parsed && typeof parsed === 'object' && !Array.isArray(parsed)) stored = parsed; } catch(error) {}
    function save() { try { var data = {}; widgets.forEach(function(w, key) { data[key] = w.state; }); localStorage.setItem(STORAGE, JSON.stringify(data)); } catch(error) {} }
    function layout() {
      resizeQueued = false;
      var parent = document.fullscreenElement || document.webkitFullscreenElement;
      var target = parent === stage || stage.classList.contains('is-board-fullscreen') ? stage : document.body;
      if(host.parentNode !== target) target.appendChild(host);
      if(catalog.parentNode !== target) target.appendChild(catalog);
      var r = stage.getBoundingClientRect(), top = Math.max(0, r.top), left = Math.max(0, r.left);
      host.style.left = left + 'px'; host.style.top = top + 'px';
      host.style.width = Math.max(0, Math.min(innerWidth, r.right) - left) + 'px';
      host.style.height = Math.max(0, Math.min(innerHeight, r.bottom) - top) + 'px';
      host.classList.toggle('has-pdf',stage.classList.contains('has-pdf'));
      host.style.setProperty('--pdf-controls-height',(Number(stage.dataset.pdfTop)||70)+'px');
      host.hidden = r.bottom <= 0 || r.top >= innerHeight;
      widgets.forEach(function(w) { position(w); });
    }
    function queueLayout() { if(!resizeQueued) { resizeQueued = true; requestAnimationFrame(layout); } }
    function safeTop() { return stage.classList.contains('has-pdf') ? (Number(stage.dataset.pdfTop) || 70) : stage.classList.contains('is-lesson-mode') ? 84 : 8; }
    function safeBottom() { return stage.classList.contains('is-lesson-mode') ? 176 : 80; }
    function position(w) {
      var top = safeTop(), room = Math.max(160, host.clientHeight - top - safeBottom());
      w.el.style.maxHeight = room + 'px';
      var maxX = Math.max(0, host.clientWidth - w.el.offsetWidth - 8), maxY = Math.max(top, host.clientHeight - w.el.offsetHeight - safeBottom());
      w.el.style.left = Math.max(8, Math.min(maxX, Number(w.state.x) || maxX - 4)) + 'px';
      w.el.style.top = Math.max(top, Math.min(maxY, Number(w.state.y) || 12)) + 'px'; w.el.style.right = 'auto';
    }
    function closeCatalog() { catalog.hidden = true; launches.forEach(function(button) { button.setAttribute('aria-expanded', 'false'); }); }
    launches.forEach(function(button) { button.addEventListener('click', function() {
      activeLaunch = button;
      catalog.hidden = !catalog.hidden; launches.forEach(function(b) { b.setAttribute('aria-expanded', String(!catalog.hidden)); });
      if(!catalog.hidden) {
        var rect = stage.getBoundingClientRect();
        if(Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top) < 260) stage.scrollIntoView({ block: 'start', behavior: 'instant' });
        layout(); search.value = ''; search.dispatchEvent(new Event('input')); (matchMedia('(pointer: coarse)').matches ? catalog.querySelector('[data-sb-tool]') : search).focus();
      }
    }); });
    catalog.addEventListener('click', function(event) {
      var button = event.target.closest('button'); if(!button) return;
      if(button.dataset.sbAction === 'close-catalog') { closeCatalog(); activeLaunch.focus(); return; }
      var type = button.dataset.sbTool || button.dataset.sbRecent; if(!type) return;
      remember(type); runTool(type);
      if(type !== 'image') closeCatalog();
    });
    function lesson() { return api.lesson ? api.lesson() : null; }
    function runTool(type) {
      if(type !== 'image') api.activate();
      if(EFFECTS.indexOf(type) >= 0) { openEffect(type); }
      else if(type === 'image') { imageInput.click(); }
      else if(type === 'bell') { var l = lesson(); if(l) l.bell(); else bell(); }
      else if(type === 'templates' || type === 'stamps') { var ui = lesson(); if(ui) { if(type === 'templates') ui.showTemplates(); else ui.showStamps(); } }
      else openWidget(type);
    }
    function bell() {
      try { var A = root.AudioContext || root.webkitAudioContext, ctx = new A(), t = ctx.currentTime; [0, 0.32].forEach(function(d) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.4, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.9); o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 1); }); setTimeout(function() { ctx.close(); }, 1600); } catch(error) {}
    }
    function closeEffect() { if(effect) { if(effect.dispose) effect.dispose(); effect.remove(); effect = null; } }
    function openEffect(type) {
      closeEffect(); layout();
      if(type === 'blackout') { blackoutEffect(); return; }
      if(type === 'magnifier') { magnifierEffect(); return; }
      var isLight = type === 'spotlight' || type === 'reading';
      var el = document.createElement('div'); el.className = 'sb-focus'; el.dataset.effect = type;
      el.innerHTML = (isLight ? '<div class="sb-spot-hole"></div>' : type === 'shade' ? '<div class="sb-shade"><span class="sb-shade-grip">' + icon('move') + '</span></div>' : '<div class="sb-laser-dot" hidden></div>') +
        '<div class="sb-focus-controls"><strong>' + CATALOG.find(function(t) { return t[0] === type; })[1] + '</strong>' +
        (type !== 'laser' ? '<input type="range" min="' + (isLight ? 40 : 0) + '" max="' + (isLight ? 460 : 100) + '" value="' + (isLight ? 200 : 0) + '" aria-label="' + (isLight ? 'Odak boyutu' : 'Perdeyi aç') + '">' : '') + iconButton('x', 'Aracı kapat', 'close-effect') + '</div>';
      host.prepend(el); effect = el;
      var x = host.clientWidth / 2, y = host.clientHeight / 2, size = Math.min(200, host.clientWidth * .7), down = null;
      function paint() {
        var hole = el.querySelector('.sb-spot-hole');
        if(hole) { hole.style.left = (type === 'reading' ? 0 : x - size / 2) + 'px'; hole.style.top = (y - size / 2) + 'px'; hole.style.setProperty('--spot-size', size + 'px'); }
      }
      paint();
      var slider = el.querySelector('input');
      if(slider) slider.addEventListener('input', function() { if(isLight) { size = Number(slider.value); paint(); } else el.querySelector('.sb-shade').style.setProperty('--reveal', slider.value + '%'); });
      el.querySelector('[data-sb-action="close-effect"]').addEventListener('click', closeEffect);
      el.addEventListener('pointerdown', function(e) {
        if(e.target.closest('.sb-focus-controls')) return;
        e.preventDefault(); var r = host.getBoundingClientRect();
        down = e.pointerId; el.setPointerCapture(down); x = e.clientX - r.left; y = e.clientY - r.top;
        if(isLight) paint();
      });
      el.addEventListener('pointermove', function(e) {
        if(e.target.closest('.sb-focus-controls')) return;
        var r = host.getBoundingClientRect();
        if(type === 'laser') {
          var dot = el.querySelector('.sb-laser-dot'); dot.hidden = false; dot.style.left = (e.clientX - r.left) + 'px'; dot.style.top = (e.clientY - r.top) + 'px';
        } else if(down === e.pointerId) {
          e.preventDefault(); x = e.clientX - r.left; y = e.clientY - r.top;
          if(isLight) paint();
          else { slider.value = Math.max(0, Math.min(100, 100 - y / Math.max(1, host.clientHeight) * 100)); slider.dispatchEvent(new Event('input')); }
        }
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(name) { el.addEventListener(name, function(e) {
        if(down === e.pointerId) { down = null; if(el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); }
        if(type === 'laser' && e.pointerType !== 'mouse') el.querySelector('.sb-laser-dot').hidden = true;
      }); });
      el.addEventListener('pointerleave', function() { if(type === 'laser') el.querySelector('.sb-laser-dot').hidden = true; });
    }
    function blackoutEffect() {
      var el = document.createElement('div'); el.className = 'sb-focus sb-blackout'; el.dataset.effect = 'blackout'; el.tabIndex = -1;
      el.innerHTML = '<div class="sb-blackout-message"><strong>Gözler öğretmende</strong><span>Devam etmek için dokunun</span></div>';
      host.prepend(el); effect = el; el.focus();
      el.addEventListener('click', closeEffect);
    }
    function stageCanvases() {
      return Array.prototype.filter.call(stage.querySelectorAll('canvas'), function(c) { if(!c.width || !c.height) return false; var cs = getComputedStyle(c); return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0 && !c.closest('.sb-layer'); });
    }
    function magnifierEffect() {
      var el = document.createElement('div'); el.className = 'sb-focus sb-magnifier'; el.dataset.effect = 'magnifier';
      el.innerHTML = '<canvas class="sb-lens" width="320" height="320" aria-hidden="true"></canvas><div class="sb-focus-controls"><strong>Büyüteç</strong><input type="range" min="15" max="40" value="20" aria-label="Büyütme oranı">' + iconButton('x', 'Aracı kapat', 'close-effect') + '</div>';
      host.prepend(el); effect = el;
      var lens = el.querySelector('canvas'), ctx = lens.getContext('2d'), slider = el.querySelector('input'), x = host.clientWidth / 2, y = host.clientHeight / 2, frame = null, alive = true;
      var bg = getComputedStyle(stage).backgroundColor || '#fff';
      function paint() {
        frame = null; if(!alive) return;
        var size = Math.min(320, Math.max(180, host.clientWidth * 0.28)), zoom = Number(slider.value) / 10, hr = host.getBoundingClientRect();
        var dpr = Math.min(2, root.devicePixelRatio || 1); lens.width = Math.round(size * dpr); lens.height = lens.width; lens.style.width = lens.style.height = size + 'px';
        lens.style.left = (x - size / 2) + 'px'; lens.style.top = (y - size / 2) + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = bg === 'rgba(0, 0, 0, 0)' ? '#fff' : bg; ctx.fillRect(0, 0, size, size);
        var cx = hr.left + x, cy = hr.top + y;
        ctx.save(); ctx.translate(size / 2, size / 2); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
        stageCanvases().forEach(function(c) { var r = c.getBoundingClientRect(); try { ctx.drawImage(c, r.left, r.top, r.width, r.height); } catch(error) {} });
        ctx.restore();
      }
      function queue() { if(frame === null) frame = requestAnimationFrame(paint); }
      var timer = setInterval(queue, 250); paint();
      slider.addEventListener('input', queue);
      el.querySelector('[data-sb-action="close-effect"]').addEventListener('click', closeEffect);
      function move(e) { if(e.target.closest('.sb-focus-controls')) return; e.preventDefault(); var r = host.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top; queue(); }
      el.addEventListener('pointerdown', function(e) { if(e.target.closest('.sb-focus-controls')) return; el.setPointerCapture(e.pointerId); move(e); });
      el.addEventListener('pointermove', function(e) { if(e.pointerType === 'mouse' || el.hasPointerCapture(e.pointerId)) move(e); });
      el.dispose = function() { alive = false; clearInterval(timer); if(frame !== null) cancelAnimationFrame(frame); };
    }
    function nextSlot(width) {
      // Yeni araçlar sağ kenarda üst üste binmeden sıralanır; sütun dolunca sola yeni sütun açılır.
      var top = safeTop();
      var rects = []; widgets.forEach(function(w) { rects.push({ x: w.el.offsetLeft, y: w.el.offsetTop, w: w.el.offsetWidth, h: w.el.offsetHeight }); });
      var colW = Math.max(width, 300) + 12, maxH = Math.max(240, host.clientHeight - safeBottom());
      for(var col = 0; col < 4; col++) {
        var x = Math.max(8, host.clientWidth - 8 - colW * (col + 1) + 12), y = top;
        var inCol = rects.filter(function(r) { return r.x < x + colW - 12 && r.x + r.w > x; }).sort(function(a, b) { return a.y - b.y; });
        inCol.forEach(function(r) { if(r.y < y + 200 && r.y + r.h + 10 > y) y = r.y + r.h + 10; });
        if(y + 200 <= maxH || col === 3) return { x: x, y: Math.min(y, maxH - 60) };
      }
      return { x: 8, y: top };
    }
    function baseWidget(type, title) {
      var state = stored[type] && typeof stored[type] === 'object' ? stored[type] : {};
      var fresh = !stored[type];
      var el = document.createElement('section'); el.className = 'sb-widget'; el.dataset.widget = type; el.setAttribute('aria-label', title);
      el.innerHTML = '<div class="sb-widget-header">' + iconButton('move', 'Aracı taşı', 'move') + '<strong>' + title + '</strong>' + iconButton('minus', 'Küçült', 'minimize') + iconButton('x', 'Aracı kapat', 'close') + '</div><div class="sb-widget-body"></div>';
      el.querySelector('[data-sb-action="move"]').classList.add('sb-drag');
      host.appendChild(el);
      if(fresh) { var slot = nextSlot(el.offsetWidth || 300); state.x = slot.x; state.y = slot.y; }
      var w = { el: el, body: el.lastElementChild, state: state, fresh: fresh, dispose: function() {} };
      var minBtn = el.querySelector('[data-sb-action="minimize"]');
      function syncMin() { el.classList.toggle('is-min', !!state.min); minBtn.setAttribute('aria-pressed', String(!!state.min)); minBtn.title = state.min ? 'Aç' : 'Küçült'; minBtn.setAttribute('aria-label', minBtn.title); }
      minBtn.addEventListener('click', function() { state.min = !state.min; syncMin(); position(w); save(); }); syncMin();
      widgets.set(type, w);
      function bringForward() { widgets.forEach(function(other) { other.el.style.zIndex = '1'; }); el.style.zIndex = '2'; }
      el.addEventListener('pointerdown', bringForward); el.addEventListener('focusin', bringForward); bringForward();
      el.querySelector('[data-sb-action="close"]').addEventListener('click', function() { w.dispose(); el.remove(); widgets.delete(type); delete stored[type]; save(); });
      var handle = el.querySelector('[data-sb-action="move"]'), drag = null;
      handle.addEventListener('pointerdown', function(e) { e.preventDefault(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: el.offsetLeft, top: el.offsetTop }; handle.setPointerCapture(e.pointerId); });
      handle.addEventListener('pointermove', function(e) { if(!drag || drag.id !== e.pointerId) return; e.preventDefault(); state.x = Math.max(8, drag.left + e.clientX - drag.x); state.y = Math.max(8, drag.top + e.clientY - drag.y); position(w); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(name) { handle.addEventListener(name, function(e) { if(!drag || drag.id !== e.pointerId) return; drag = null; save(); }); });
      handle.addEventListener('keydown', function(e) {
        var delta = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
        if(!delta) return; e.preventDefault(); e.stopPropagation(); state.x = el.offsetLeft + delta[0]; state.y = el.offsetTop + delta[1]; position(w); save();
      });
      return w;
    }
    function openWidget(type) {
      if(widgets.has(type)) { widgets.get(type).el.querySelector('button').focus(); return; }
      var item = CATALOG.find(function(t) { return t[0] === type; }); if(!item) return;
      layout(); var w = baseWidget(type, item[1]), b = w.body, s = w.state;
      if(type === 'timer') timerWidget(w);
      if(type === 'random' || type === 'groups') studentWidget(w, type === 'groups');
      if(type === 'score') scoreWidget(w);
      if(type === 'signal') {
        b.innerHTML = '<div class="sb-signal">' + [['#c94e46', 'Sessizlik'], ['#e5af25', 'Hazırlanıyoruz'], ['#3d9560', 'Çalışıyoruz']].map(function(a, i) { return '<button type="button" style="--signal:' + a[0] + '" aria-label="' + a[1] + '" title="' + a[1] + '" data-signal="' + i + '"></button>'; }).join('') + '</div><output class="sb-result"></output><label>Çalışma biçimi<select><option>Bireysel çalışma</option><option>Eşli çalışma</option><option>Grup çalışması</option><option>Öğretmeni dinliyoruz</option></select></label>';
        var select = b.querySelector('select'); select.selectedIndex = Math.max(0, Math.min(3, Number(s.mode) || 0));
        function updateSignal() { b.querySelectorAll('[data-signal]').forEach(function(button) { button.setAttribute('aria-pressed', String(Number(button.dataset.signal) === (Number(s.light) || 0))); }); b.querySelector('output').textContent = ['Sessizlik', 'Hazırlanıyoruz', 'Çalışıyoruz'][Number(s.light) || 0]; }
        b.querySelectorAll('[data-signal]').forEach(function(button) { button.addEventListener('click', function() { s.light = Number(button.dataset.signal); updateSignal(); save(); }); });
        select.addEventListener('change', function() { s.mode = select.selectedIndex; save(); }); updateSignal();
      }
      if(type === 'note') {
        b.innerHTML = '<textarea class="sb-note" aria-label="Ders notu" maxlength="3000" placeholder="Dersin konusu, yönerge veya görev…"></textarea>';
        b.firstChild.value = String(s.text || '').slice(0, 3000); b.firstChild.addEventListener('input', function() { s.text = b.firstChild.value; save(); });
      }
      if(type === 'noise') noiseWidget(w);
      if(type === 'dice') diceWidget(w);
      if(type === 'race') raceWidget(w);
      position(w); save();
    }
    function diceWidget(w) {
      var b = w.body, s = w.state; w.el.classList.add('sb-dice-widget');
      s.count = Math.max(1, Math.min(3, Number(s.count) || 1));
      b.innerHTML = '<div class="sb-dice-modes" role="group" aria-label="Zar sayısı">' + [1, 2, 3].map(function(n) { return '<button type="button" data-dice-count="' + n + '">' + n + ' zar</button>'; }).join('') + '<button type="button" data-dice-count="coin">Yazı-tura</button></div>' +
        '<div class="sb-dice-tray" aria-hidden="true"></div><output class="sb-result" aria-live="polite">Atmak için düğmeye bas</output>' +
        '<button type="button" class="sb-command sb-roll">' + icon('dice-5') + '<span>At</span></button>';
      var tray = b.querySelector('.sb-dice-tray'), out = b.querySelector('output'), button = b.querySelector('.sb-roll'), timer = null;
      var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
      // Opposite faces add up to 7, as on a real die. Each value lists the cube turn that brings it to the front.
      var FACES = [[1, 'front'], [6, 'back'], [3, 'right'], [4, 'left'], [2, 'top'], [5, 'bottom']];
      var FRONT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 2: [-90, 0], 5: [90, 0] };
      var TILT = 'rotateX(-16deg) rotateY(18deg) ';
      function pips(v) { var html = ''; for(var i = 0; i < 9; i++) html += '<i' + (PIPS[v].indexOf(i) >= 0 ? ' class="on"' : '') + '></i>'; return html; }
      function cube(v, z) { var f = FRONT[v]; return TILT + 'rotateZ(' + (z || 0) + 'deg) rotateX(' + f[0] + 'deg) rotateY(' + f[1] + 'deg)'; }
      function die(v, k) {
        var z = [-9, 7, -4][k || 0];
        return '<span class="sb-die3d"><span class="sb-die-shadow"></span><span class="sb-die-cube" style="transform:' + cube(v, z) + '">' +
          FACES.map(function(f) { return '<span class="sb-die-face is-' + f[1] + (f[0] === 1 ? ' is-one' : '') + '">' + pips(f[0]) + '</span>'; }).join('') + '</span></span>';
      }
      function coin(v) { return '<span class="sb-coin3d"><span class="sb-die-shadow"></span><span class="sb-coin-body" style="transform:rotateX(' + (v ? 0 : 180) + 'deg)"><span class="sb-coin sb-coin-face is-heads">YAZI</span><span class="sb-coin sb-coin-face is-tails">TURA</span></span></span>'; }
      function sync() { b.querySelectorAll('[data-dice-count]').forEach(function(x) { x.setAttribute('aria-pressed', String(String(s.count) === x.dataset.diceCount || (s.count === 'coin' && x.dataset.diceCount === 'coin'))); }); }
      function show(values) { tray.innerHTML = s.count === 'coin' ? coin(values[0]) : values.map(function(v, k) { return die(v, k); }).join(''); }
      function rnd(a, c) { return a + Math.random() * (c - a); }
      var running = [];
      function stopAll() { running.forEach(function(a) { try { a.cancel(); } catch (e) {} }); running = []; }
      function play(el, frames, opts) { if(!el || !el.animate) return null; var a = el.animate(frames, Object.assign({ fill: 'forwards' }, opts)); running.push(a); return a; }
      b.querySelectorAll('[data-dice-count]').forEach(function(x) { x.addEventListener('click', function() { stopAll(); s.count = x.dataset.diceCount === 'coin' ? 'coin' : Number(x.dataset.diceCount); sync(); show(s.count === 'coin' ? [1] : Array.from({ length: s.count }, function(_, i) { return [6, 3, 5][i]; })); out.textContent = 'Atmak için düğmeye bas'; button.disabled = false; save(); }); });
      button.addEventListener('click', function() {
        stopAll(); var reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var values = s.count === 'coin' ? [Math.random() < 0.5 ? 1 : 0] : rollDice(s.count);
        function done() {
          button.disabled = false;
          out.textContent = s.count === 'coin' ? (values[0] ? 'Yazı geldi' : 'Tura geldi') : values.length > 1 ? values.join(' + ') + ' = ' + values.reduce(function(a, v) { return a + v; }, 0) : values[0] + ' geldi';
        }
        show(values);
        if(reduce || !tray.animate) { done(); return; }
        button.disabled = true; out.textContent = s.count === 'coin' ? 'Para havada…' : 'Zar yuvarlanıyor…';
        var last = null;
        if(s.count === 'coin') {
          var wrap = tray.querySelector('.sb-coin3d'), body = tray.querySelector('.sb-coin-body'), shadow = tray.querySelector('.sb-die-shadow'), turns = 6 + Math.floor(Math.random() * 3), end = turns * 360 + (values[0] ? 0 : 180), dur = 1500;
          play(body, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(' + end + 'deg)' }], { duration: dur, easing: 'cubic-bezier(.2,.6,.3,1)' });
          last = play(wrap, [{ transform: 'translateY(0)', offset: 0 }, { transform: 'translateY(-62px) scale(.8)', offset: .42, easing: 'ease-in' }, { transform: 'translateY(0)', offset: .8, easing: 'ease-out' }, { transform: 'translateY(-10px)', offset: .9, easing: 'ease-in' }, { transform: 'translateY(0)', offset: 1 }], { duration: dur });
          play(shadow, [{ transform: 'scale(1)', opacity: .5 }, { transform: 'scale(.45)', opacity: .15, offset: .42 }, { transform: 'scale(1)', opacity: .5, offset: .8 }, { transform: 'scale(1)', opacity: .5 }], { duration: dur });
        } else {
          tray.querySelectorAll('.sb-die3d').forEach(function(el, k) {
            var cubeEl = el.querySelector('.sb-die-cube'), shadow = el.querySelector('.sb-die-shadow'), v = values[k], f = FRONT[v], z = [-9, 7, -4][k];
            var dur = 1250 + k * 140 + Math.random() * 200, from = -150 - Math.random() * 60, lift = rnd(50, 80);
            var sx = (2 + Math.floor(Math.random() * 2)) * 360, sy = (1 + Math.floor(Math.random() * 2)) * 360 * (Math.random() < 0.5 ? -1 : 1);
            var finalT = cube(v, z), startT = TILT + 'rotateZ(' + Math.round(rnd(-60, 60)) + 'deg) rotateX(' + (f[0] - sx) + 'deg) rotateY(' + (f[1] - sy) + 'deg)';
            var midT = TILT + 'rotateZ(' + Math.round(z + rnd(-20, 20)) + 'deg) rotateX(' + (f[0] - 120) + 'deg) rotateY(' + (f[1] + (sy > 0 ? -60 : 60)) + 'deg)';
            play(cubeEl, [{ transform: startT }, { transform: midT, offset: .55 }, { transform: TILT + 'rotateZ(' + (z + 6) + 'deg) rotateX(' + (f[0] - 14) + 'deg) rotateY(' + f[1] + 'deg)', offset: .86 }, { transform: finalT }], { duration: dur, easing: 'cubic-bezier(.25,.7,.35,1)' });
            var a = play(el, [
              { transform: 'translate(' + from + 'px,' + (-lift) + 'px)', offset: 0, easing: 'ease-in' },
              { transform: 'translate(' + (from * 0.45) + 'px,0)', offset: .3, easing: 'ease-out' },
              { transform: 'translate(' + (from * 0.2) + 'px,' + (-lift * 0.45) + 'px)', offset: .5, easing: 'ease-in' },
              { transform: 'translate(' + (from * 0.06) + 'px,0)', offset: .7, easing: 'ease-out' },
              { transform: 'translate(' + (from * 0.02) + 'px,' + (-lift * 0.12) + 'px)', offset: .82, easing: 'ease-in' },
              { transform: 'translate(0,0)', offset: .92 }, { transform: 'translate(0,0)', offset: 1 }], { duration: dur });
            play(shadow, [{ transform: 'scale(.5)', opacity: .12 }, { transform: 'scale(1)', opacity: .45, offset: .3 }, { transform: 'scale(.75)', opacity: .25, offset: .5 }, { transform: 'scale(1)', opacity: .45, offset: .7 }, { transform: 'scale(1)', opacity: .45 }], { duration: dur });
            if(!last || dur > last.effect.getTiming().duration) last = a;
          });
        }
        if(last) last.finished.then(done, function() {}); else done();
      });
      sync(); show(s.count === 'coin' ? [1] : Array.from({ length: s.count }, function(_, i) { return [6, 3, 5][i]; }));
      w.dispose = function() { clearInterval(timer); stopAll(); };
    }
    function raceWidget(w) {
      var b = w.body, s = w.state; w.el.classList.add('sb-race-widget');
      s.zones = Number(s.zones) === 3 ? 3 : 2;
      if(w.fresh) { s.x = Math.max(8, host.clientWidth - 236); s.y = safeTop() + 48; }
      var overlay = document.createElement('div'); overlay.className = 'sb-race'; overlay.setAttribute('aria-hidden', 'true'); host.prepend(overlay);
      b.innerHTML = '<div class="sb-dice-modes" role="group" aria-label="Bölüm sayısı" title="Tahta bölümlere ayrılır; öğrenciler aynı anda yazabilir."><button type="button" data-zones="2">2 takım</button><button type="button" data-zones="3">3 takım</button></div>' +
        '<div class="sb-race-actions"></div><button type="button" class="sb-command" data-race-new>' + icon('plus') + '<span>Yeni sayfa</span></button>';
      var colors = ['#2563eb', '#dc2626', '#16a34a'];
      function render() {
        overlay.innerHTML = Array.from({ length: s.zones }, function(_, i) { return '<div class="sb-race-zone" style="--zone:' + colors[i] + '"><span>' + (i + 1) + '. Takım</span></div>'; }).join('');
        b.querySelector('.sb-race-actions').innerHTML = Array.from({ length: s.zones }, function(_, i) { return '<button type="button" class="sb-race-clear" style="--zone:' + colors[i] + '" data-race-clear="' + i + '">' + (i + 1) + '. sil</button>'; }).join('');
        b.querySelectorAll('[data-zones]').forEach(function(x) { x.setAttribute('aria-pressed', String(Number(x.dataset.zones) === s.zones)); });
      }
      b.addEventListener('click', function(e) {
        var z = e.target.closest('[data-zones]'), c = e.target.closest('[data-race-clear]'), n = e.target.closest('[data-race-new]');
        if(z) { s.zones = Number(z.dataset.zones); render(); save(); }
        if(c && api.clearRegion) { var i = Number(c.dataset.raceClear); api.clearRegion(i / s.zones, (i + 1) / s.zones); }
        if(n && api.newPage) api.newPage();
      });
      if(api.multiDraw) api.multiDraw(true);
      render();
      w.dispose = function() { overlay.remove(); if(api.multiDraw) api.multiDraw(false); };
    }
    function scoreWidget(w) {
      var b = w.body, s = w.state, maxTeams = 20;
      w.el.classList.add('sb-score-widget');
      var length = Math.max(1, Math.min(maxTeams, Array.isArray(s.scores) && s.scores.length ? s.scores.length : 2));
      s.scores = Array.from({ length: length }, function(_, i) { return Math.max(0, Math.min(9999, Math.floor(Number(s.scores && s.scores[i]) || 0))); });
      s.names = Array.from({ length: length }, function(_, i) { return String(Array.isArray(s.names) && s.names[i] || (i + 1) + '. Takım').slice(0, 30); });
      b.innerHTML = '<div class="sb-score-toolbar"><span class="sb-score-count" role="status"></span><button type="button" class="sb-command sb-add-team" data-sb-action="add-team">' + icon('plus') + '<span>Takım ekle</span></button></div><div class="sb-score-grid"></div>';
      var grid = b.querySelector('.sb-score-grid'), add = b.querySelector('.sb-add-team');
      function render(focusIndex) {
        grid.replaceChildren();
        s.scores.forEach(function(score, i) {
          var team = document.createElement('div'); team.className = 'sb-score-team';
          team.innerHTML = '<div class="sb-team-heading"><input aria-label="' + (i + 1) + '. takım adı" maxlength="30">' + iconButton('x', (i + 1) + '. takımı kaldır', 'remove-team') + '</div><output class="sb-score" aria-label="' + (i + 1) + '. takım puanı" aria-live="polite"></output><div class="sb-actions">' + iconButton('minus', 'Puan azalt', 'less') + iconButton('plus', 'Puan ekle', 'more') + '</div>';
          var input = team.querySelector('input'), output = team.querySelector('output'); input.value = s.names[i]; output.value = score;
          input.addEventListener('input', function() { s.names[i] = input.value; save(); });
          ['less', 'more'].forEach(function(action) { team.querySelector('[data-sb-action="' + action + '"]').addEventListener('click', function() {
            s.scores[i] = Math.max(0, Math.min(9999, s.scores[i] + (action === 'more' ? 1 : -1))); output.value = s.scores[i]; save();
          }); });
          var remove = team.querySelector('[data-sb-action="remove-team"]'); remove.disabled = s.scores.length === 1;
          remove.addEventListener('click', function() {
            if(s.scores[i] > 0 && !(document.fullscreenElement || document.webkitFullscreenElement) && !root.confirm(s.names[i] + ' ve ' + s.scores[i] + ' puanı kaldırılsın mı?')) return;
            s.scores.splice(i, 1); s.names.splice(i, 1); render(Math.min(i, s.scores.length - 1)); save(); position(w);
          });
          grid.appendChild(team);
        });
        b.querySelector('.sb-score-count').textContent = s.scores.length + ' / ' + maxTeams + ' takım'; add.disabled = s.scores.length >= maxTeams;
        if(typeof focusIndex === 'number') { var input = grid.children[focusIndex].querySelector('input'); input.focus(); if(input.scrollIntoView) input.scrollIntoView({ block: 'nearest' }); }
      }
      add.addEventListener('click', function() {
        if(s.scores.length >= maxTeams) return;
        s.scores.push(0); s.names.push(s.scores.length + '. Takım'); render(s.scores.length - 1); save(); position(w);
      });
      render();
    }
    function timerWidget(w) {
      var b = w.body, s = w.state, interval = null, audio = null;
      s.minutes = Math.max(1, Math.min(120, Number(s.minutes) || 5));
      s.running = !!s.running && Number.isFinite(s.deadline); s.left = Math.max(0, Number.isFinite(s.left) ? s.left : s.minutes * 60000);
      b.innerHTML = '<label>Süre (dakika)<input type="number" min="1" max="120"></label><output class="sb-readout" aria-live="off"></output><div class="sb-timer-track"><span></span></div><div class="sb-actions">' + iconButton('play', 'Başlat veya duraklat', 'toggle') + iconButton('rotate-ccw', 'Süreyi sıfırla', 'reset') + '<label class="sb-check"><input type="checkbox">Bitiş sesi</label></div>';
      var input = b.querySelector('input[type=number]'), toggle = b.querySelector('[data-sb-action=toggle]'); input.value = s.minutes;
      b.querySelector('input[type=checkbox]').checked = s.bell !== false;
      function paint() {
        var left = remaining(s, Date.now()), seconds = Math.ceil(left / 1000);
        b.querySelector('output').value = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
        b.querySelector('.sb-timer-track span').style.width = Math.min(100, left / (s.minutes * 60000) * 100) + '%';
        w.el.classList.toggle('is-finished', left === 0); input.disabled = s.running;
        toggle.innerHTML = icon(s.running ? 'pause' : 'play');
        if(left === 0 && s.running) {
          s.running = false; s.left = 0; clearInterval(interval); interval = null; save();
          if(audio && s.bell !== false) {
            var tone = audio.createOscillator(), gain = audio.createGain(); tone.frequency.value = 660; gain.gain.setValueAtTime(.12, audio.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .7); tone.connect(gain); gain.connect(audio.destination); tone.start(); tone.stop(audio.currentTime + .7);
          }
          toggle.innerHTML = icon('play'); input.disabled = false;
        }
      }
      function startInterval() { clearInterval(interval); interval = setInterval(paint, 250); }
      toggle.addEventListener('click', function() {
        if(s.running) { s.left = remaining(s, Date.now()); s.running = false; clearInterval(interval); }
        else {
          if(!s.left) s.left = s.minutes * 60000;
          s.deadline = Date.now() + s.left; s.running = true; startInterval();
          try { var Audio = root.AudioContext || root.webkitAudioContext; if(Audio && s.bell !== false) { audio = audio || new Audio(); audio.resume().catch(function() {}); } } catch(error) {}
        }
        paint(); save();
      });
      b.querySelector('[data-sb-action=reset]').addEventListener('click', function() { s.running = false; s.left = s.minutes * 60000; clearInterval(interval); paint(); save(); });
      input.addEventListener('change', function() { s.minutes = Math.max(1, Math.min(120, Number(input.value) || 5)); input.value = s.minutes; s.left = s.minutes * 60000; paint(); save(); });
      b.querySelector('input[type=checkbox]').addEventListener('change', function(e) { s.bell = e.target.checked; save(); });
      if(s.running) startInterval(); paint();
      w.dispose = function() { clearInterval(interval); if(audio) audio.close().catch(function() {}); };
    }
    function studentWidget(w, groupMode) {
      var b = w.body, s = w.state, classes = [], source = '', pool = [], frame = null, generation = 0, closed = false, rosterTimer = null;
      w.el.classList.add(groupMode ? 'sb-groups' : 'sb-picker');
      b.innerHTML = '<div class="sb-roster-source"><label>Öğrenci kaynağı<select aria-label="Öğrenci kaynağı"><option value="">Elle girilen liste</option></select></label>' + iconButton('rotate-ccw', 'Ajanda listesini yenile', 'refresh-roster') + '</div>' +
        '<p class="sb-roster-status" role="status"></p><label class="sb-manual-list">Öğrenciler<textarea maxlength="5000" aria-label="Öğrenci listesi" placeholder="Her satıra bir öğrenci"></textarea></label>' +
        (groupMode ? '<label>Grup sayısı<input type="number" min="1" max="30" value="3" aria-label="Grup sayısı"></label><output class="sb-result sb-group-summary" aria-live="polite"></output><div class="sb-group-list"></div>' :
          '<canvas class="sb-wheel" width="900" height="900" hidden aria-hidden="true"></canvas><div class="sb-picker-stage"><span class="sb-picker-avatar" aria-hidden="true">?</span><span class="sb-picker-roll" aria-hidden="true"></span><output class="sb-result" aria-live="polite">Sıra kimde?</output><span class="sb-picker-count"></span></div><label class="sb-check"><input type="checkbox" data-sb-norepeat>Herkese sıra gelsin</label><label class="sb-check"><input type="checkbox" data-sb-wheel>Çark görünümü</label>') +
        '<button type="button" class="sb-command sb-pick-command">' + icon(groupMode ? 'users' : 'shuffle') + '<span>' + (groupMode ? 'Grupları oluştur' : 'Öğrenci seç') + '</span></button>';
      var select = b.querySelector('select'), names = b.querySelector('textarea'), status = b.querySelector('.sb-roster-status');
      var out = b.querySelector('output'), roll = b.querySelector('.sb-picker-roll'), avatar = b.querySelector('.sb-picker-avatar');
      var count = b.querySelector('.sb-picker-count'), command = b.querySelector('.sb-pick-command'), repeat = b.querySelector('[data-sb-norepeat]');
      var wheelToggle = b.querySelector('[data-sb-wheel]'), wheel = b.querySelector('.sb-wheel'), wheelAngle = 0;
      if(!groupMode) {
        // Büyük çark: pencere tahtanın ortasında genişler; kenarından da boyutlandırılabilir.
        var bigBtn = document.createElement('span'); bigBtn.innerHTML = iconButton('maximize-2', 'Çarkı büyüt', 'wheel-big'); bigBtn = bigBtn.firstChild;
        w.el.querySelector('[data-sb-action="minimize"]').before(bigBtn);
        var syncBig = function() { w.el.classList.toggle('is-wide', !!s.big); bigBtn.setAttribute('aria-pressed', String(!!s.big)); bigBtn.title = s.big ? 'Çarkı küçült' : 'Çarkı büyüt'; bigBtn.setAttribute('aria-label', bigBtn.title); bigBtn.hidden = !s.wheel; };
        bigBtn.addEventListener('click', function() {
          s.big = !s.big; w.el.style.width = '';
          if(s.big) { var bw = Math.min(host.clientWidth - 24, 820); s.x = Math.max(8, (host.clientWidth - bw) / 2); s.y = safeTop(); }
          syncBig(); position(w); drawWheel(wheelAngle, wheelNames()); save();
        });
        w.syncBig = syncBig;
      }
      var WHEEL_COLORS = ['#7c3aed', '#2563eb', '#0891b2', '#16a34a', '#ca8a04', '#ea580c', '#dc2626', '#db2777'];
      function drawWheel(angle, names) {
        if(!wheel || wheel.hidden) return; var c = wheel.getContext('2d'), size = wheel.width, k = size / 520, r = size / 2 - 14 * k, n = Math.max(1, names.length), slice = Math.PI * 2 / n;
        c.clearRect(0, 0, size, size); c.save(); c.translate(size / 2, size / 2);
        for(var i = 0; i < n; i++) {
          var a0 = -Math.PI / 2 + angle + i * slice;
          c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, a0, a0 + slice); c.closePath(); c.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length]; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2 * k; c.stroke();
          if(n <= 40) { c.save(); c.rotate(a0 + slice / 2); c.fillStyle = '#fff'; c.font = '800 ' + Math.max(11, Math.min(26, 300 / n)) * k + 'px Nunito, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(String(names[i] || '').slice(0, 16), r - 12 * k, 0); c.restore(); }
        }
        c.beginPath(); c.arc(0, 0, 26 * k, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.restore();
        c.beginPath(); c.moveTo(size / 2 - 16 * k, 2); c.lineTo(size / 2 + 16 * k, 2); c.lineTo(size / 2, 34 * k); c.closePath(); c.fillStyle = '#111827'; c.fill();
      }
      function wheelNames() { return list().map(function(st) { return st.name; }); }
      names.value = String(s.names || '').slice(0, 5000); if(repeat) repeat.checked = s.noRepeat !== false;
      if(wheelToggle) { wheelToggle.checked = !!s.wheel; wheel.hidden = !s.wheel; w.el.classList.toggle('has-wheel', !!s.wheel); wheelToggle.addEventListener('change', function() { s.wheel = wheelToggle.checked; wheel.hidden = !s.wheel; w.el.classList.toggle('has-wheel', s.wheel); if(!s.wheel) s.big = false; if(w.syncBig) w.syncBig(); drawWheel(wheelAngle, wheelNames()); position(w); save(); }); if(w.syncBig) w.syncBig(); }
      if(groupMode) b.querySelector('input[type=number]').value = Math.max(1, Math.min(30, Number(s.groupCount) || 3));
      function list() { var c = classes.find(function(c) { return c.id === source; }); return c ? c.students : splitNames(names.value).map(function(name, i) { return { id: i, name: name }; }); }
      function cancel() {
        if(frame !== null) cancelAnimationFrame(frame); frame = null; if(roll) roll.textContent = '';
        if(!out.textContent && !groupMode) out.textContent = 'Sıra kimde?';
        w.el.classList.remove('is-picking'); command.disabled = false; select.disabled = false; if(repeat) repeat.disabled = false;
      }
      function updateCount() { if(!count) return; var n = list().length, left = (pool.length || (w.el.classList.contains('has-winner') && repeat.checked)) ? pool.length : n; count.textContent = n ? left + ' / ' + n + ' öğrenci sırada' : 'Liste bekleniyor'; }
      function reset() { if(wheel) drawWheel(wheelAngle, wheelNames()); cancel(); pool = []; out.textContent = groupMode ? list().length + ' öğrenci' : 'Sıra kimde?'; if(avatar) avatar.textContent = '?'; if(groupMode) b.querySelector('.sb-group-list').replaceChildren(); w.el.classList.remove('has-winner'); updateCount(); }
      function syncSource() {
        source = select.value; b.querySelector('.sb-manual-list').hidden = !!source;
        s.classId = source; s.manualSource = !source; reset(); position(w); save();
      }
      select.addEventListener('change', syncSource);
      names.addEventListener('input', function() { s.names = names.value; reset(); save(); });
      if(repeat) repeat.addEventListener('change', function() { s.noRepeat = repeat.checked; reset(); save(); });
      if(groupMode) b.querySelector('input[type=number]').addEventListener('change', function(event) {
        s.groupCount = Math.max(1, Math.min(30, Number(event.target.value) || 3)); event.target.value = s.groupCount; reset(); save();
      });
      command.addEventListener('click', function() {
        var students = list(); if(!students.length) { out.textContent = 'Öğrenci listesi boş'; return; }
        if(groupMode) {
          var result = b.querySelector('.sb-group-list'), number = Math.max(1, Math.min(30, Number(b.querySelector('input[type=number]').value) || 3));
          var groups = makeGroups(students, number); result.replaceChildren();
          groups.forEach(function(group, i) {
            var section = document.createElement('section'), title = document.createElement('strong'), members = document.createElement('ul');
            title.textContent = (i + 1) + '. Grup · ' + group.length + ' öğrenci';
            group.forEach(function(student) { var li = document.createElement('li'); li.textContent = student.name; members.appendChild(li); });
            section.append(title, members); result.appendChild(section);
          });
          out.textContent = students.length + ' öğrenci · ' + groups.length + ' grup'; s.groupCount = number; save(); position(w); return;
        }
        cancel(); if(!pool.length || !repeat.checked) pool = shuffled(students);
        var winner = pool[pool.length - 1], start = null, last = -1;
        function finish() {
          frame = null; pool.pop(); cancel(); out.textContent = winner.name;
          avatar.textContent = winner.name.split(/\s+/).slice(0, 2).map(function(n) { return n.charAt(0); }).join('').toLocaleUpperCase('tr-TR');
          w.el.classList.add('has-winner'); updateCount();
          command.querySelector('span:last-child').textContent = 'Sıradaki öğrenciyi seç';
        }
        if(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
        command.disabled = true; select.disabled = true; repeat.disabled = true; w.el.classList.remove('has-winner'); w.el.classList.add('is-picking'); out.textContent = ''; avatar.textContent = '·';
        if(s.wheel && wheel) {
          var all = wheelNames(), idx = Math.max(0, all.indexOf(winner.name)), n = Math.max(1, all.length), slice = Math.PI * 2 / n;
          // Kazananın dilim ortası ibrenin altına gelecek şekilde hedef açı; en az 4 tam tur.
          var target = -(idx * slice + slice / 2), from = wheelAngle, turns = Math.PI * 2 * 4;
          var to = target - Math.PI * 2 * Math.ceil((turns + target - from) / (Math.PI * 2));
          var spinStart = null;
          (function spin(time) {
            if(spinStart === null) spinStart = time;
            var t = Math.min(1, (time - spinStart) / 3200), e = 1 - Math.pow(1 - t, 3);
            wheelAngle = from + (to - from) * e; drawWheel(wheelAngle, all);
            if(t < 1) frame = requestAnimationFrame(spin); else { wheelAngle = ((to % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); finish(); }
          })(performance.now());
          return;
        }
        function tick(time) {
          if(start === null) start = time;
          var progress = Math.min(1, (time - start) / 1400), step = Math.floor(18 * (1 - Math.pow(1 - progress, 2)));
          if(step !== last) { roll.textContent = students[step % students.length].name; last = step; }
          if(progress === 1) finish(); else frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
      });
      async function refresh() {
        clearTimeout(rosterTimer);
        var token = ++generation; cancel(); classes = []; source = ''; select.replaceChildren();
        var manual = document.createElement('option'); manual.value = ''; manual.textContent = 'Elle girilen liste'; select.appendChild(manual);
        b.querySelector('.sb-manual-list').hidden = false; reset(); status.textContent = 'Ajanda kontrol ediliyor…';
        try {
          if(!root.SmartboardRoster) { status.textContent = 'Ajanda bağlantısı kullanılamıyor. Elle liste girebilirsiniz.'; return; }
          var timer;
          var data = await Promise.race([root.SmartboardRoster.load(root.kemalUserAuth, localStorage), new Promise(function(resolve) { timer = rosterTimer = setTimeout(function() { resolve({ classes: [], status: 'error' }); }, 9000); })]).finally(function() { clearTimeout(timer); });
          if(closed || token !== generation) return;
          classes = data.classes;
          classes.forEach(function(c) { var option = document.createElement('option'); option.value = c.id; option.textContent = c.name + ' · ' + c.students.length + ' öğrenci'; select.appendChild(option); });
          var selected = classes.find(function(c) { return c.id === s.classId; }) || classes.find(function(c) { return c.active; }) || classes[0];
          if(selected && !s.manualSource) select.value = selected.id;
          source = select.value; b.querySelector('.sb-manual-list').hidden = !!source;
          status.textContent = classes.length ? (data.status === 'local' ? 'Çevrimdışı · Bu hesaba ait yerel ajanda' : 'Ajandadaki sınıflar hazır') :
            data.status === 'guest' ? 'Ajandanız için öğretmen hesabınızla giriş yapın.' : data.status === 'error' ? 'Ajandaya ulaşılamadı. Yenileyebilir veya elle liste girebilirsiniz.' : 'Ajandada kayıtlı öğrenci bulunamadı.';
          reset(); position(w);
        } catch(error) { if(!closed && token === generation) status.textContent = 'Ajandaya ulaşılamadı. Elle liste girebilirsiniz.'; }
      }
      var refreshButton = b.querySelector('[data-sb-action="refresh-roster"]'); refreshButton.addEventListener('click', refresh);
      function onStorage(event) { if(event.key === 'kemalOgretmenAjandasi.v1' || event.key === 'kemalOgretmenAjandasi.v1.owner') refresh(); }
      function onVisibility() { if(document.hidden) cancel(); }
      root.addEventListener('kemal-user-auth-changed', refresh); root.addEventListener('storage', onStorage); document.addEventListener('visibilitychange', onVisibility);
      w.suspend = cancel;
      w.dispose = function() { closed = true; generation++; clearTimeout(rosterTimer); cancel(); classes = []; root.removeEventListener('kemal-user-auth-changed', refresh); root.removeEventListener('storage', onStorage); document.removeEventListener('visibilitychange', onVisibility); };
      refresh();
    }
    function noiseWidget(w) {
      var b = w.body, stream = null, context = null, interval = null, generation = 0;
      var history = [], smooth = 0, expanded = false, phase = 0, disposed = false;
      w.el.classList.add('sb-noise-widget');
      b.innerHTML = '<div class="sb-noise-scene" data-mode="bubbles" aria-hidden="true"><div class="sb-noise-bubbles">' + Array.from({length:16},function(_,i){return '<span style="--bubble:'+i+';--bubble-color:'+['#32a8ac','#e5b635','#e67b79','#6c9e48'][i%4]+'"></span>';}).join('') + '</div><div class="sb-noise-columns">' + Array.from({length:16},function(){return '<span></span>';}).join('') + '</div><div class="sb-noise-caption">Sakin sınıf</div></div>' +
        '<div class="sb-noise-summary"><output class="sb-noise-label" aria-live="polite">Mikrofon kapalı</output><output class="sb-noise-value">0 / 100</output></div><div class="sb-noise-meter"><span></span><i class="sb-noise-limit"></i></div>' +
        '<svg class="sb-noise-graph" viewBox="0 0 300 70" preserveAspectRatio="none" role="img" aria-label="Son 14 saniyenin göreceli ses grafiği"><path class="sb-noise-grid" d="M0 20H300M0 45H300"/><path class="sb-noise-target"/><path class="sb-noise-line"/></svg>' +
        '<div class="sb-noise-controls"><label>Görünüm<select class="sb-noise-mode"><option value="bubbles">Baloncuklar</option><option value="columns">Ritim çubukları</option><option value="graph">Ses grafiği</option></select></label><label>Çalışma<select class="sb-noise-preset"><option value="35">Sessiz çalışma</option><option value="60" selected>Grup çalışması</option><option value="85">Alkış ölçer</option></select></label><label>Hassasiyet<input class="sb-noise-sensitivity" type="range" min="1" max="12" value="5"></label><label>Ses sınırı <output class="sb-noise-target-value">60</output><input class="sb-noise-threshold" type="range" min="10" max="95" value="60"></label><label class="sb-check"><input class="sb-noise-smoothing" type="checkbox" checked>Ani sesleri yumuşat</label></div>' +
        '<div class="sb-actions"><button class="sb-command" type="button">Mikrofonu aç</button>'+iconButton('expand','Ses göstergesini tam ekran aç','noise-fullscreen')+'</div><p class="sb-noise-privacy">Göreceli seviye; desibel ölçümü değildir. Ses kaydedilmez veya gönderilmez.</p>';
      var button = b.querySelector('.sb-command'), output = b.querySelector('.sb-noise-label'), scene = b.querySelector('.sb-noise-scene');
      var gain = b.querySelector('.sb-noise-sensitivity'), threshold = b.querySelector('.sb-noise-threshold'), smoothing = b.querySelector('.sb-noise-smoothing');
      var bubbles = b.querySelectorAll('.sb-noise-bubbles span'), columns = b.querySelectorAll('.sb-noise-columns span');
      function settings() {
        b.querySelector('.sb-noise-limit').style.left = threshold.value+'%'; b.querySelector('.sb-noise-target-value').value=threshold.value;
        var y=66-Number(threshold.value)*.6;b.querySelector('.sb-noise-target').setAttribute('d','M0 '+y+'H300');
        w.state.sensitivity=Number(gain.value);w.state.threshold=Number(threshold.value);w.state.noiseMode=b.querySelector('.sb-noise-mode').value;save();
      }
      gain.value = Math.max(1,Math.min(12,Number(w.state.sensitivity)||5));threshold.value=Math.max(10,Math.min(95,Number(w.state.threshold)||60));
      if(['bubbles','columns','graph'].indexOf(w.state.noiseMode)>=0)b.querySelector('.sb-noise-mode').value=w.state.noiseMode;
      scene.dataset.mode=b.querySelector('.sb-noise-mode').value;
      b.querySelector('.sb-noise-mode').addEventListener('change',function(e){scene.dataset.mode=e.target.value;settings();});
      b.querySelector('.sb-noise-preset').addEventListener('change',function(e){threshold.value=e.target.value;settings();});
      gain.addEventListener('input',settings);threshold.addEventListener('input',settings);settings();
      function paint(level) {
        phase++;
        var limit=Number(threshold.value), high=level>limit, color=high?'#c94e46':level>limit*.72?'#c19124':'#278b83';
        var bar=b.querySelector('.sb-noise-meter span');bar.style.width=level+'%';bar.style.background=color;
        b.querySelector('.sb-noise-value').value=Math.round(level)+' / 100';
        var text=high?'Biraz daha sessiz':level>limit*.72?'Sınıf hareketli':'Sakin sınıf';if(stream&&output.value!==text)output.value=text;
        scene.classList.toggle('is-loud',high);scene.querySelector('.sb-noise-caption').textContent=stream?text:'Mikrofon kapalı';
        history.push(level);if(history.length>120)history.shift();
        b.querySelector('.sb-noise-line').setAttribute('d',history.map(function(v,i){return (i?'L':'M')+(i*300/119).toFixed(1)+' '+(66-v*.6).toFixed(1);}).join(' '));
        var reduced=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches;
        bubbles.forEach(function(el,i){var jump=reduced?0:level*(.35+((i*7)%11)/14)*Math.abs(Math.sin(phase*.34+i*1.7));el.style.transform='translateY(-'+jump.toFixed(1)+'px)';});
        columns.forEach(function(el,i){el.style.height=Math.max(4,level*(.35+Math.abs(Math.sin(phase*.3+i))*.65))+'%';el.style.background=color;});
      }
      function exitExpanded() {
        if(!expanded)return;expanded=false;w.el.classList.remove('is-noise-expanded');host.appendChild(w.el);position(w);
        var fs=document.fullscreenElement||document.webkitFullscreenElement;if(fs===w.el){var exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)Promise.resolve(exit.call(document)).catch(function(){});}
        var control=b.querySelector('[data-sb-action=noise-fullscreen]');control.setAttribute('aria-label','Ses göstergesini tam ekran aç');control.title='Ses göstergesini tam ekran aç';
      }
      b.querySelector('[data-sb-action=noise-fullscreen]').addEventListener('click',function(){
        if(expanded){exitExpanded();return;}expanded=true;w.el.classList.add('is-noise-expanded');
        (document.fullscreenElement||document.webkitFullscreenElement||(stage.classList.contains('is-board-fullscreen')?stage:document.body)).appendChild(w.el);
        this.setAttribute('aria-label','Ses göstergesini küçült');this.title='Ses göstergesini küçült';
        var enter=w.el.requestFullscreen||w.el.webkitRequestFullscreen;if(enter)Promise.resolve(enter.call(w.el)).catch(function(){});
      });
      function fullscreenChanged(){if(expanded&&!(document.fullscreenElement||document.webkitFullscreenElement))exitExpanded();}
      function escape(e){if(e.key==='Escape')exitExpanded();}
      ['fullscreenchange','webkitfullscreenchange'].forEach(function(n){document.addEventListener(n,fullscreenChanged);});document.addEventListener('keydown',escape);
      function stop() {
        generation++; clearInterval(interval); interval = null;
        if(stream) stream.getTracks().forEach(function(track) { track.stop(); }); stream = null;
        if(context) context.close().catch(function() {}); context = null;
        button.textContent = 'Mikrofonu aç'; button.disabled = false; output.value = 'Mikrofon kapalı'; smooth=0;history=[];paint(0);
      }
      button.addEventListener('click', async function() {
        if(stream) { stop(); return; }
        if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { output.value = 'Bu tarayıcıda mikrofon kullanılamıyor'; return; }
        var request = ++generation; button.disabled = true;
        try {
          var next = await navigator.mediaDevices.getUserMedia({ audio: {echoCancellation:false,noiseSuppression:false,autoGainControl:false} });
          if(request !== generation || disposed || !w.el.isConnected) { next.getTracks().forEach(function(t) { t.stop(); }); return; }
          stream = next; var Audio = root.AudioContext || root.webkitAudioContext; context = new Audio(); await context.resume();
          if(request !== generation || !context) { stop(); return; }
          var analyser = context.createAnalyser(); analyser.fftSize = 1024; context.createMediaStreamSource(stream).connect(analyser);
          var data = new Uint8Array(analyser.fftSize);
          interval = setInterval(function() {
            analyser.getByteTimeDomainData(data); var sum = 0;
            for(var i = 0; i < data.length; i++) { var n = (data[i] - 128) / 128; sum += n * n; }
            var level = Math.min(100, Math.sqrt(sum / data.length) * Number(gain.value) * 100);
            smooth=smoothing.checked?smooth*.68+level*.32:level;paint(smooth);
          }, 120);
          button.textContent = 'Mikrofonu kapat'; button.disabled = false;
        } catch(error) { stop(); output.value = 'Mikrofon açılamadı. Tarayıcı iznini kontrol edin.'; }
      });
      function onVisibility() { if(document.hidden) stop(); }
      document.addEventListener('visibilitychange', onVisibility);
      w.suspend = function(){stop();exitExpanded();};
      w.dispose = function() { disposed=true;stop();exitExpanded();document.removeEventListener('visibilitychange', onVisibility);document.removeEventListener('keydown',escape);['fullscreenchange','webkitfullscreenchange'].forEach(function(n){document.removeEventListener(n,fullscreenChanged);}); };
    }
    var imageInput = document.createElement('input'); imageInput.type = 'file'; imageInput.accept = 'image/png,image/jpeg,image/webp'; imageInput.hidden = true; catalog.appendChild(imageInput);
    imageInput.addEventListener('change', async function() {
      var file = imageInput.files[0]; if(!file) return;
      try { await api.addImage(file); closeCatalog(); } catch(error) { catalog.querySelector('.sb-status').textContent = error.message || 'Görsel açılamadı'; }
      imageInput.value = '';
    });
    document.addEventListener('keydown', function(e) { if(e.key === 'Escape' && (effect || !catalog.hidden)) { closeEffect(); closeCatalog(); } });
    root.addEventListener('scroll', queueLayout, { passive: true }); root.addEventListener('resize', queueLayout);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function(name) { document.addEventListener(name, queueLayout); });
    if(root.ResizeObserver) new ResizeObserver(queueLayout).observe(stage);
    root.addEventListener('pagehide', function() { save(); widgets.forEach(function(w) { w.dispose(); }); });
    Object.keys(stored).forEach(function(type) { if(['timer', 'random', 'groups', 'score', 'signal', 'note'].indexOf(type) >= 0) openWidget(type); });
    layout();
    return { closeEffect: closeEffect, layout: queueLayout, open: openWidget, setSandbox: function(active) {
      if(sandbox === !!active) return;
      sandbox = !!active; if(sandbox) closeEffect();
      widgets.forEach(function(w) { w.el.hidden = sandbox; if(sandbox && w.suspend) w.suspend(); });
    } };
  }
  root.SmartboardStudio = { init: init, splitNames: splitNames, makeGroups: makeGroups, remaining: remaining, rollDice: rollDice, wheelIndex: wheelIndex, fold: fold, catalog: CATALOG, groups: GROUPS };
  if(typeof module !== 'undefined' && module.exports) module.exports = root.SmartboardStudio;
})(typeof window !== 'undefined' ? window : globalThis);
