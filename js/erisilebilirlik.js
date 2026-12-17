/* Erişilebilirlik ve yazı ayarları paneli. site-theme.js tercihleri sayfa açılırken uygular;
   bu dosya yalnızca kullanıcı paneli açtığında yüklenir. Tercihler bu cihazda saklanır. */
(function () {
  'use strict';
  if (window.kemalA11y) return;
  var theme = window.kemalTheme || {};
  var key = theme.a11yKey || 'kemal-erisilebilirlik';
  var SIZES = [['100', 'Normal'], ['115', 'Büyük'], ['130', 'Daha büyük'], ['150', 'En büyük']];
  var TOGGLES = [
    ['readable', 'Okunaklı yazı tipi', 'Harfleri ayırt etmesi kolay yazı tipi ve daha geniş harf aralığı.'],
    ['spacing', 'Geniş satır aralığı', 'Uzun metinleri satır kaydırmadan takip etmeyi kolaylaştırır.'],
    ['contrast', 'Yüksek kontrast', 'Yazı ve arka plan arasındaki farkı artırır.'],
    ['motion', 'Hareketleri azalt', 'Kayan, yanıp sönen ve canlandırılmış öğeleri durdurur.'],
    ['links', 'Bağlantıların altını çiz', 'Metin içindeki bağlantıları ayırt etmeyi kolaylaştırır.']
  ];
  var dialog = null, lastTrigger = null, prefs = {};

  function read() {
    if (theme.readA11y) return theme.readA11y();
    try { return JSON.parse(window.localStorage.getItem(key) || '{}') || {}; } catch (_) { return {}; }
  }
  function save() {
    var clean = {};
    if (prefs.size && prefs.size !== '100') clean.size = prefs.size;
    TOGGLES.forEach(function (t) { if (prefs[t[0]] === true) clean[t[0]] = true; });
    try {
      if (Object.keys(clean).length) window.localStorage.setItem(key, JSON.stringify(clean));
      else window.localStorage.removeItem(key);
    } catch (_) { /* Tercih bu oturumda yine uygulanır. */ }
    if (theme.applyA11y) theme.applyA11y(clean);
    // Menü yerleşimi gibi genişliğe bağlı hesaplar yeni yazı boyutuna göre yenilensin.
    try { window.dispatchEvent(new Event('resize')); } catch (_) { /* Eski tarayıcılar */ }
    sync();
    announce();
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function build() {
    dialog = el('dialog', 'a11y-dialog');
    dialog.setAttribute('aria-labelledby', 'a11yTitle');
    var head = el('div', 'a11y-head');
    var title = el('h2', '', 'Görünüm ve erişilebilirlik'); title.id = 'a11yTitle';
    var close = el('button', 'a11y-close'); close.type = 'button'; close.setAttribute('aria-label', 'Paneli kapat'); close.textContent = '×';
    close.addEventListener('click', hide);
    head.append(title, close);

    var sizeGroup = el('fieldset', 'a11y-group');
    sizeGroup.append(el('legend', '', 'Yazı boyutu'));
    var sizeRow = el('div', 'a11y-sizes');
    SIZES.forEach(function (size) {
      var b = el('button', 'a11y-size'); b.type = 'button'; b.dataset.size = size[0];
      b.innerHTML = '<span class="a11y-size-sample" aria-hidden="true">A</span>';
      b.append(el('span', '', size[1]));
      b.style.setProperty('--sample', (Number(size[0]) / 100 * 15) + 'px');
      b.addEventListener('click', function () { prefs.size = size[0]; save(); });
      sizeRow.append(b);
    });
    sizeGroup.append(sizeRow);

    var list = el('div', 'a11y-toggles');
    TOGGLES.forEach(function (t) {
      var b = el('button', 'a11y-toggle'); b.type = 'button'; b.dataset.flag = t[0]; b.setAttribute('role', 'switch');
      var copy = el('span', 'a11y-toggle-copy');
      copy.append(el('strong', '', t[1]), el('span', '', t[2]));
      b.append(copy, el('span', 'a11y-switch'));
      b.addEventListener('click', function () { prefs[t[0]] = !prefs[t[0]]; save(); });
      list.append(b);
    });

    var foot = el('div', 'a11y-foot');
    var reset = el('button', 'a11y-reset', 'Varsayılana dön'); reset.type = 'button';
    reset.addEventListener('click', function () { prefs = {}; save(); });
    var done = el('button', 'a11y-done', 'Tamam'); done.type = 'button';
    done.addEventListener('click', hide);
    var status = el('p', 'a11y-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    foot.append(reset, done);

    dialog.append(head, sizeGroup, list, el('p', 'a11y-note', 'Ayarlar bu cihazda saklanır ve sitenin tüm sayfalarında geçerlidir.'), status, foot);
    dialog.addEventListener('cancel', function (event) { event.preventDefault(); hide(); });
    dialog.addEventListener('click', function (event) { if (event.target === dialog) hide(); });
    document.body.append(dialog);
  }
  function sync() {
    if (!dialog) return;
    var size = prefs.size || '100';
    Array.prototype.forEach.call(dialog.querySelectorAll('.a11y-size'), function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.size === size));
    });
    Array.prototype.forEach.call(dialog.querySelectorAll('.a11y-toggle'), function (b) {
      b.setAttribute('aria-checked', String(prefs[b.dataset.flag] === true));
    });
  }
  function announce() {
    var status = dialog && dialog.querySelector('.a11y-status');
    if (!status) return;
    var active = TOGGLES.filter(function (t) { return prefs[t[0]]; }).map(function (t) { return t[1].toLowerCase(); });
    var size = SIZES.filter(function (s) { return s[0] === (prefs.size || '100'); })[0][1].toLowerCase();
    status.textContent = 'Yazı boyutu ' + size + (active.length ? '; açık: ' + active.join(', ') : '') + '.';
  }
  function open(trigger) {
    lastTrigger = trigger || document.activeElement;
    prefs = read();
    if (!dialog) build();
    sync();
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    var first = dialog.querySelector('.a11y-size[aria-pressed="true"]') || dialog.querySelector('button');
    if (first) first.focus();
  }
  function hide() {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close(); else dialog.removeAttribute('open');
    if (lastTrigger && lastTrigger.isConnected && lastTrigger.focus) lastTrigger.focus();
  }
  window.kemalA11y = { open: open, close: hide, read: read };
})();
