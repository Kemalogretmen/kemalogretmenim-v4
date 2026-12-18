/* Kemal Öğretmenim - Sosyal kanıt
 * İçerik sayfasında "Bu hafta N kişi inceledi" rozeti ve ana sayfada
 * "Bu hafta en çok açılanlar" listesi. Veriler Supabase'deki toplu,
 * anonim sayımlardan gelir (get_page_activity, get_popular_content);
 * kişi, oturum ya da ham ziyaret bilgisi istemcide hiç yoktur.
 */
(function(root) {
  'use strict';

  var SUPABASE_URL = 'https://mwxcvlyrkptxrwgkmqum.supabase.co';
  var SUPABASE_KEY = 'sb_publishable__nk391uzfRC4bg3HQFHjlA_tH5kzmDY';
  var CACHE_MS = 30 * 60 * 1000;
  var CACHE_PREFIX = 'kemal_social_proof_v1:';

  var PAGES = {
    '/dokuman.html': { param: 'id', label: 'Doküman' },
    '/sinav_sitesi/index.html': { param: 'examId', label: 'Sınav' },
    '/hizli-okuma/index.html': { param: 'metinId', label: 'Okuma metni' },
    '/oyun/iframe-oyun.html': { param: 'id', label: 'Oyun' }
  };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmt(n) {
    var num = Number(n) || 0;
    try { return num.toLocaleString('tr-TR'); } catch (error) { return String(num); }
  }

  // '/dokuman.html?id=12' gibi, analitik kaydıyla aynı biçimde içerik yolu.
  function contentPath(pathname, search) {
    var page = PAGES[pathname];
    if (!page) return '';
    var value = '';
    try { value = new URLSearchParams(search || '').get(page.param) || ''; } catch (error) { value = ''; }
    if (!/^[A-Za-z0-9_.-]{1,80}$/.test(value)) return '';
    return pathname + '?' + page.param + '=' + value;
  }

  function typeLabel(path) {
    var base = String(path || '').split('?')[0];
    return PAGES[base] ? PAGES[base].label : 'İçerik';
  }

  function activityText(data) {
    if (!data) return '';
    var recent = Number(data.recent) || 0;
    var month = Number(data.month) || 0;
    if (recent >= 5) return 'Bu hafta ' + fmt(recent) + ' kişi inceledi';
    if (month >= 10) return 'Son 30 günde ' + fmt(month) + ' kişi inceledi';
    return '';
  }

  function cleanTitle(title) {
    return String(title || '')
      .replace(/\s*[|–—-]\s*Kemal Öğretmenim.*$/i, '')
      .replace(/^[^\p{L}\p{N}]+/u, '')
      .trim();
  }

  // Sayfa yüklenirken yazılan genel başlıklar (içerik adı değil).
  var GENERIC_TITLE = /yükleniyor|görüntüleyici|^(hızlı okuma|sınav merkezi|oyun|doküman)$/i;

  function hrefKey(href) {
    var text = String(href || '');
    var q = text.indexOf('?');
    if (q === -1) return text;
    var base = text.slice(0, q);
    var page = PAGES[base];
    if (!page) return text.split('&')[0];
    return contentPath(base, text.slice(q)) || text.split('&')[0];
  }

  // Sunucudan gelen satırları karta dönüştürür; mümkünse içerik akışındaki
  // başlık ve sınıf bilgisini kullanır, başlığı olmayanı atlar.
  function popularItems(rows, feedItems) {
    var byKey = {};
    (feedItems || []).forEach(function(item) {
      if (item && item.href) byKey[hrefKey(item.href)] = item;
    });
    var out = [];
    (rows || []).forEach(function(row) {
      if (!row || !row.page_path) return;
      var key = hrefKey(row.page_path);
      if (!key || !PAGES[key.split('?')[0]]) return;
      var feed = byKey[key];
      var title = cleanTitle(feed && feed.title) || cleanTitle(row.page_title);
      if (!title || GENERIC_TITLE.test(title)) return;
      out.push({
        href: key,
        title: title,
        type: (feed && feed.contentTypeLabel) || typeLabel(key),
        grade: (feed && feed.gradeLabel) || '',
        visitors: Number(row.visitors) || 0
      });
    });
    return out;
  }

  function readCache(key) {
    try {
      var raw = root.sessionStorage && root.sessionStorage.getItem(CACHE_PREFIX + key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || Date.now() - parsed.at > CACHE_MS) return null;
      return parsed.data;
    } catch (error) { return null; }
  }

  function writeCache(key, data) {
    try { root.sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), data: data })); } catch (error) { /* yer yok */ }
  }

  function rpc(name, body) {
    var key = name + ':' + JSON.stringify(body || {});
    var cached = readCache(key);
    if (cached) return Promise.resolve(cached);
    if (typeof root.fetch !== 'function') return Promise.resolve(null);
    return root.fetch(SUPABASE_URL + '/rest/v1/rpc/' + name, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body || {})
    }).then(function(response) {
      return response.ok ? response.json() : null;
    }).then(function(data) {
      if (data) writeCache(key, data);
      return data;
    }).catch(function() { return null; });
  }

  var EYE = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7Zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9Zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z"/></svg>';

  function mountActivity(doc) {
    var d = doc || root.document;
    if (!d) return Promise.resolve('');
    var mount = d.querySelector('[data-social-proof]');
    if (!mount) return Promise.resolve('');
    var path = contentPath(root.location.pathname, root.location.search);
    if (!path) return Promise.resolve('');
    return rpc('get_page_activity', { input_paths: [path], days: 7 }).then(function(data) {
      var text = activityText(data);
      if (!text) return '';
      mount.innerHTML = '<span class="social-proof-pill">' + EYE + '<span>' + esc(text) + '</span></span>';
      mount.hidden = false;
      return text;
    });
  }

  function renderPopularHtml(items) {
    return '<div class="social-popular-head"><div><p class="social-popular-eyebrow">TOPLULUK</p>' +
      '<h2 id="homePopularTitle">Bu hafta en çok açılanlar</h2></div>' +
      '<p class="social-popular-note">Ziyaretçilerin bu hafta en çok incelediği içerikler.</p></div>' +
      '<ol class="social-popular-list">' + items.map(function(item, index) {
        var meta = [item.type, item.grade].filter(Boolean).join(' · ');
        return '<li><a class="social-popular-item" href="' + esc(item.href) + '">' +
          '<span class="social-popular-rank" aria-hidden="true">' + (index + 1) + '</span>' +
          '<span class="social-popular-copy"><span class="social-popular-meta">' + esc(meta) + '</span>' +
          '<span class="social-popular-name">' + esc(item.title) + '</span></span>' +
          '<span class="social-popular-count">' + EYE + '<span>' + fmt(item.visitors) + ' kişi</span></span></a></li>';
      }).join('') + '</ol>';
  }

  function mountPopular(doc) {
    var d = doc || root.document;
    var section = d && d.getElementById('homePopular');
    if (!section) return Promise.resolve([]);
    var feedPromise = root.kemalContentFeed && typeof root.kemalContentFeed.getAllItems === 'function'
      ? root.kemalContentFeed.getAllItems().catch(function() { return []; })
      : Promise.resolve([]);
    return Promise.all([rpc('get_popular_content', { days: 7, limit_count: 12 }), feedPromise]).then(function(results) {
      var items = popularItems(Array.isArray(results[0]) ? results[0] : [], results[1] || []).slice(0, 6);
      if (items.length < 3) return [];
      section.innerHTML = '<div class="home-container">' + renderPopularHtml(items) + '</div>';
      section.hidden = false;
      return items;
    });
  }

  function init() {
    mountActivity();
    mountPopular();
  }

  var api = {
    contentPath: contentPath,
    activityText: activityText,
    popularItems: popularItems,
    cleanTitle: cleanTitle,
    renderPopularHtml: renderPopularHtml,
    mountActivity: mountActivity,
    mountPopular: mountPopular
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.kemalSocialProof = api;

  if (root.document && typeof module === 'undefined') {
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
