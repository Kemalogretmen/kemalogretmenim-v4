/* İçerik sayfalarında "Benzer içerikler" şeridi.
 * Sayfa yüklendikten sonra içerik akışından mevcut içeriği bulur, aynı sınıf
 * ve dersten ortak kelimeli içerikleri listeler. Kapsayıcı: [data-related-content]. */
(function() {
  'use strict';
  var box = document.querySelector('[data-related-content]');
  if (!box) return;

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function load(src, globalName) {
    if (window[globalName]) return Promise.resolve(window[globalName]);
    return new Promise(function(resolve, reject) {
      var existing = document.querySelector('script[src^="' + src.split('?')[0] + '"]');
      var script = existing || document.createElement('script');
      script.addEventListener('load', function() { resolve(window[globalName]); }, { once: true });
      script.addEventListener('error', reject, { once: true });
      if (!existing) {
        script.src = src;
        script.defer = true;
        document.head.appendChild(script);
      }
    });
  }

  function currentUids() {
    var params = new URLSearchParams(window.location.search);
    var kind = box.getAttribute('data-related-content');
    var id = params.get(box.getAttribute('data-related-param') || 'id');
    if (!id) return [];
    return kind.split(',').map(function(prefix) { return prefix.trim() + ':' + id; });
  }

  function safeHref(href) {
    return /^\/(?!\/)/.test(String(href || '')) ? href : '';
  }

  function render(items) {
    var cards = items.map(function(item) {
      var href = safeHref(item.href);
      if (!href) return '';
      var meta = [item.gradeLabel, item.contentTypeLabel || item.sourceLabel].filter(Boolean).join(' · ');
      return '<a class="related-card" href="' + esc(href) + '"><span class="related-icon" aria-hidden="true">' + esc(item.icon || '📄') + '</span>' +
        '<span><strong>' + esc(item.title) + '</strong><small>' + esc(meta) + '</small></span></a>';
    }).join('');
    if (!cards) return;
    box.innerHTML = '<h2 class="related-title">Benzer içerikler</h2><div class="related-grid">' + cards + '</div>';
    box.hidden = false;
  }

  async function run() {
    var uids = currentUids();
    if (!uids.length) return;
    try {
      var engine = await load('/js/site-search-query.js?v=20261218', 'kemalSearchQuery');
      var feed = await load('/js/content-feed.js', 'kemalContentFeed');
      if (!engine || !feed) return;
      var items = await feed.getAllItems({ forceRefresh: false });
      var base = (items || []).filter(function(item) { return uids.indexOf(String(item.uid)) !== -1; })[0];
      if (!base) return;
      render(engine.similar(items, base, 6));
    } catch (error) {
      box.hidden = true;
    }
  }

  function later() {
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 4000 });
    else window.setTimeout(run, 1500);
  }
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
})();
