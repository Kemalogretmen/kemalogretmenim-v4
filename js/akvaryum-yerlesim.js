/* Sınıf Akvaryumu · yön/yükseklik sınıfları, döndürme düzeltmesi, dokunmatik seçici ve Tahta modu (21 Aralık 2026).
   Akvaryumun kendi durumuna dokunmaz: yalnız <html> sınıflarını, ekran yüksekliği değişkenini ve kendi penceresini yönetir. */
(function () {
  'use strict';
  var root = document.documentElement;
  var TAHTA_KEY = 'kemal_akvaryum_tahta_v1';
  var isApp = /SinifAkvaryumu\//.test(navigator.userAgent || '');
  var lastOrientation = '';

  function viewport() {
    var vv = window.visualViewport;
    var w = window.innerWidth || root.clientWidth || 0;
    var h = window.innerHeight || root.clientHeight || 0;
    return { w: w, h: h, vh: Math.round((vv && vv.height) || h) };
  }

  function classes(w, h) {
    var portrait = h >= w;
    var dikey = portrait && w <= 1100;
    var kisa = !portrait && h <= 560;
    var tam = w <= 600 || h <= 560;
    return { 'akv-dikey': dikey, 'akv-kisa': kisa, 'akv-tam-pencere': tam, 'akv-alt-pencere': dikey && !tam };
  }

  function measure() {
    var v = viewport();
    if (!v.w || !v.h) return;
    var next = classes(v.w, v.h);
    Object.keys(next).forEach(function (name) { root.classList.toggle(name, next[name]); });
    root.style.setProperty('--akv-vh', v.vh + 'px');
    var orientation = v.h >= v.w ? 'dikey' : 'yatay';
    if (lastOrientation && orientation !== lastOrientation) afterRotate();
    lastOrientation = orientation;
  }

  // Android uygulaması döndürmede sayfayı yeniden kurmaz; eski yakınlaştırma kalırsa
  // pencereler ve açılır listeler kayar. Görünüm etiketini kısa süreliğine yenileyerek ölçeği 1'e döndürür.
  function afterRotate() {
    if (isApp) {
      var meta = document.querySelector('meta[name="viewport"]');
      if (meta) {
        var original = meta.getAttribute('content') || 'width=device-width, initial-scale=1';
        if (!/maximum-scale/.test(original)) {
          meta.setAttribute('content', original + ', maximum-scale=1');
          window.setTimeout(function () { meta.setAttribute('content', original); }, 450);
        }
      }
    }
    if (window.scrollX) window.scrollTo(0, window.scrollY);
    // Açık pencere yeni ekranın başına dönsün; düğmeler ekran dışında kalmasın.
    var open = document.querySelector('dialog[open]:not(.akv-secici)');
    if (open && open.scrollTop > open.scrollHeight - open.clientHeight) open.scrollTop = Math.max(0, open.scrollHeight - open.clientHeight);
  }

  var pendingMeasure = 0;
  function schedule() {
    if (pendingMeasure) return;
    pendingMeasure = window.requestAnimationFrame(function () { pendingMeasure = 0; measure(); });
  }

  measure();
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', function () { schedule(); window.setTimeout(measure, 120); window.setTimeout(measure, 400); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', schedule);
  if (window.screen && window.screen.orientation && window.screen.orientation.addEventListener) window.screen.orientation.addEventListener('change', schedule);

  /* ——— Dokunmatik seçici ———
     Dokunmatik ekranda (telefon, tablet, akıllı tahta) sistem açılır listesi yerine akvaryuma uygun bir liste açılır.
     Fare ve klavyede sistemin kendi listesi kullanılır. */
  var touchStart = null;
  function selectFrom(target) {
    var select = target && target.closest ? target.closest('select') : null;
    if (!select || select.disabled || select.multiple || select.size > 1 || select.closest('[data-native-select]')) return null;
    return select;
  }
  document.addEventListener('touchstart', function (event) {
    var select = selectFrom(event.target);
    if (!select || event.touches.length !== 1) { touchStart = null; return; }
    event.preventDefault();
    touchStart = { select: select, x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { capture: true, passive: false });
  document.addEventListener('touchend', function (event) {
    if (!touchStart) return;
    var start = touchStart, touch = event.changedTouches[0];
    touchStart = null;
    event.preventDefault();
    if (!touch || Math.abs(touch.clientX - start.x) > 14 || Math.abs(touch.clientY - start.y) > 14) return;
    openPicker(start.select);
  }, { capture: true, passive: false });
  document.addEventListener('touchcancel', function () { touchStart = null; }, true);

  function labelFor(select) {
    var aria = select.getAttribute('aria-label');
    if (aria) return aria;
    var label = select.labels && select.labels[0];
    if (label) {
      var copy = label.cloneNode(true);
      Array.prototype.forEach.call(copy.querySelectorAll('select,option,input,textarea'), function (node) { node.remove(); });
      var text = copy.textContent.replace(/\s+/g, ' ').trim();
      if (text) return text;
    }
    return 'Seçiniz';
  }

  function openPicker(select) {
    if (typeof HTMLDialogElement !== 'function') return;
    var old = document.querySelector('dialog.akv-secici');
    if (old) old.remove();
    var dialog = document.createElement('dialog');
    dialog.className = 'akv-secici';
    dialog.setAttribute('aria-label', labelFor(select));
    var head = document.createElement('div');
    head.className = 'akv-secici-baslik';
    var title = document.createElement('strong');
    title.textContent = labelFor(select);
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'akv-secici-kapat';
    close.setAttribute('aria-label', 'Kapat');
    close.textContent = '×';
    head.appendChild(title); head.appendChild(close);
    var list = document.createElement('div');
    list.className = 'akv-secici-liste';
    list.setAttribute('role', 'listbox');
    var current = null;
    function addOption(option) {
      if (option.hidden) return;
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'akv-secici-secenek';
      item.setAttribute('role', 'option');
      item.textContent = option.textContent.replace(/\s+/g, ' ').trim() || option.value;
      var selected = option.index === select.selectedIndex;
      item.setAttribute('aria-selected', selected ? 'true' : 'false');
      item.disabled = option.disabled || !!(option.parentNode && option.parentNode.disabled);
      item.addEventListener('click', function () {
        if (select.selectedIndex !== option.index) {
          select.selectedIndex = option.index;
          select.dispatchEvent(new Event('input', { bubbles: true }));
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        dialog.close();
      });
      if (selected) current = item;
      list.appendChild(item);
    }
    Array.prototype.forEach.call(select.children, function (child) {
      if (child.tagName === 'OPTGROUP') {
        var group = document.createElement('div');
        group.className = 'akv-secici-grup';
        group.textContent = child.label || '';
        list.appendChild(group);
        Array.prototype.forEach.call(child.children, addOption);
      } else if (child.tagName === 'OPTION') addOption(child);
    });
    dialog.appendChild(head); dialog.appendChild(list);
    close.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (event) { if (event.target === dialog) dialog.close(); });
    // Esc yalnız bu listeyi kapatsın, arkadaki akvaryum penceresini değil.
    dialog.addEventListener('keydown', function (event) { if (event.key === 'Escape') event.stopPropagation(); });
    dialog.addEventListener('close', function () { dialog.remove(); });
    document.body.appendChild(dialog);
    try { dialog.showModal(); } catch (_) { dialog.remove(); return; }
    if (current) { current.scrollIntoView({ block: 'center' }); current.focus({ preventScroll: true }); }
  }

  /* ——— Tahta modu ——— */
  function readTahta() {
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get('tahta') === '1') return true;
      if (params.get('tahta') === '0') return false;
      return window.localStorage.getItem(TAHTA_KEY) === '1';
    } catch (_) { return false; }
  }
  function setTahta(on, save) {
    root.classList.toggle('akv-tahta', on);
    var button = document.querySelector('[data-akv-tahta]');
    if (button) {
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.title = on ? 'Tahta modunu kapat' : 'Tahta modu: büyük düğmeler';
      button.setAttribute('aria-label', button.title);
    }
    if (save) { try { window.localStorage.setItem(TAHTA_KEY, on ? '1' : '0'); } catch (_) {} }
  }
  function toast(text) {
    var node = document.getElementById('toast');
    if (!node) return;
    node.textContent = text;
    node.classList.add('visible');
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(function () { node.classList.remove('visible'); }, 2600);
  }
  root.classList.toggle('akv-tahta', readTahta());
  function bindTahta() {
    setTahta(root.classList.contains('akv-tahta'), false);
    var button = document.querySelector('[data-akv-tahta]');
    if (!button || button.dataset.akvBound) return;
    button.dataset.akvBound = '1';
    button.addEventListener('click', function () {
      var on = !root.classList.contains('akv-tahta');
      setTahta(on, true);
      toast(on ? 'Tahta modu açık: düğmeler ve davranış kartları büyüdü.' : 'Tahta modu kapandı.');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { measure(); bindTahta(); }, { once: true });
  else bindTahta();
  window.addEventListener('load', measure, { once: true });

  window.AkvaryumYerlesim = { classes: classes, measure: measure, openPicker: openPicker, setTahta: setTahta };
}());
