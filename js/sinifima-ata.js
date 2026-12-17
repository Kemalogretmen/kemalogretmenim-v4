/*
 * "Sınıfıma ata" düğmesi: onaylı öğretmen bir içerik sayfasındayken görünür ve
 * içeriği öğretmen panelindeki "Ödev Ver" formuna seçili olarak götürür.
 * js/user-auth.js bu dosyayı yalnızca öğretmen oturumlarında yükler.
 */
(function() {
  'use strict';

  if (window.kemalAssignButton) return;

  var PAGES = [
    { path: /^\/dokuman(\.html)?$/, type: 'document', param: 'id' },
    { path: /^\/calisma-kagidi(\.html)?$/, type: 'worksheet', param: 'id' },
    { path: /^\/hizli-okuma\/(index(\.html)?)?$/, type: 'reading', param: 'metinId', pageTitle: false },
    { path: /^\/hizli-okuma\/e-kitap-oku(\.html)?$/, type: 'reading', param: 'id' },
    { path: /^\/sinav_sitesi\/(index(\.html)?)?$/, type: 'exam', param: 'examId', pageTitle: false },
    { path: /^\/oyun\/iframe-oyun(\.html)?$/, type: 'game', param: '' },
    { path: /^\/oyun\/matematik-vadisi(\.html)?$/, type: 'game', param: '' },
  ];
  var SITE_SUFFIX = /\s*[|·–-]\s*(Kemal\s*Öğretmen(im)?|kemalogretmenim(\.com\.tr)?).*$/i;

  function detectPage() {
    var path = window.location.pathname;
    var params = new URLSearchParams(window.location.search);
    for (var i = 0; i < PAGES.length; i += 1) {
      var page = PAGES[i];
      if (!page.path.test(path)) continue;
      var id = page.param ? String(params.get(page.param) || '').trim() : '';
      if (page.param && !id) return null;
      return { type: page.type, id: id, pageTitle: page.pageTitle !== false };
    }
    return null;
  }

  function currentTitle() {
    var heading = document.querySelector('main h1, h1');
    var text = heading && heading.textContent ? heading.textContent.trim() : '';
    if (!text || text.length > 140) text = String(document.title || '').replace(SITE_SUFFIX, '').trim();
    return text.replace(/\s+/g, ' ').slice(0, 140);
  }

  function isApprovedTeacher() {
    var auth = window.kemalUserAuth;
    var profile = auth && typeof auth.getProfile === 'function' ? auth.getProfile() : null;
    return Boolean(profile && profile.role === 'teacher' && profile.approval_status === 'active' && profile.active !== false);
  }

  function buildHref(page) {
    var params = new URLSearchParams();
    params.set('ata', '1');
    params.set('icerik', window.location.pathname + window.location.search);
    params.set('tur', page.type);
    if (page.id) params.set('kimlik', page.id);
    var title = page.pageTitle ? currentTitle() : '';
    if (title) params.set('baslik', title);
    return '/ogretmen-paneli.html?' + params.toString();
  }

  function injectStyles() {
    if (document.getElementById('kemalAssignButtonStyles')) return;
    var style = document.createElement('style');
    style.id = 'kemalAssignButtonStyles';
    style.textContent = [
      '.kemal-assign-btn{position:fixed;left:18px;bottom:18px;z-index:880;display:inline-flex;align-items:center;gap:8px;',
      'min-height:46px;padding:0 18px 0 14px;border-radius:999px;border:0;background:#4F46E5;color:#fff;',
      'font:800 15px/1 Nunito,system-ui,sans-serif;text-decoration:none;box-shadow:0 10px 28px rgba(49,46,129,.32);',
      'transition:transform .15s ease,box-shadow .15s ease,background .15s ease}',
      '.kemal-assign-btn:hover{background:#4338CA;transform:translateY(-1px);box-shadow:0 14px 32px rgba(49,46,129,.38)}',
      '.kemal-assign-btn:focus-visible{outline:3px solid #A5B4FC;outline-offset:3px}',
      '.kemal-assign-btn svg{width:20px;height:20px;flex:0 0 auto}',
      '.kemal-assign-btn small{font-weight:700;opacity:.8;font-size:12px}',
      '@media (max-width:640px){.kemal-assign-btn{left:auto;right:12px;bottom:12px;min-height:44px;padding:0 14px 0 12px;font-size:14px}.kemal-assign-btn small{display:none}}',
      '@media print{.kemal-assign-btn{display:none!important}}',
      'html[data-theme="dark"] .kemal-assign-btn{background:#6366F1;box-shadow:0 10px 28px rgba(0,0,0,.45)}',
    ].join('');
    document.head.appendChild(style);
  }

  function render() {
    var existing = document.getElementById('kemalAssignButton');
    var page = detectPage();
    if (!page || !isApprovedTeacher()) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    injectStyles();
    var link = document.createElement('a');
    link.id = 'kemalAssignButton';
    link.className = 'kemal-assign-btn';
    link.href = '/ogretmen-paneli.html';
    link.title = 'Bu içeriği sınıfınıza ödev olarak verin; sonuçlar öğretmen panelinde görünür.';
    link.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 19V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13"/><path d="M2 19h20"/><path d="M9 10l2 2 4-4"/></svg>' +
      '<span>Sınıfıma ata</span><small>ödev ver</small>';
    // Başlık sayfa yüklendikten sonra değişebildiği için bağlantı tıklama anında kurulur.
    link.addEventListener('click', function() {
      link.href = buildHref(page);
    });
    link.addEventListener('focus', function() {
      link.href = buildHref(page);
    });
    document.body.appendChild(link);
  }

  window.kemalAssignButton = { render: render, detectPage: detectPage };
  window.addEventListener('kemal-user-auth-changed', render);
  window.addEventListener('kemal-user-auth-ready', render);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render);
  } else {
    render();
  }
})();
