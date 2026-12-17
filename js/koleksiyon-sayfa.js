/* Paylaşılan klasör sayfası: #k= içindeki listeyi gösterir; giriş yapan
 * öğretmen listeyi kendi Kaydettiklerim'ine klasör olarak ekleyebilir. */
(function() {
  'use strict';
  var api = window.kemalCollections;
  var ICONS = { exam: '📝', reading: '📖', document: '📄', worksheet: '📄', video: '🎬', game: '🎮' };
  var TYPES = { exam: 'Sınav', reading: 'Okuma', document: 'Doküman', worksheet: 'Çalışma kağıdı', video: 'Video', game: 'Oyun' };

  function qs(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function readPayload() {
    var match = String(window.location.hash || '').match(/[#&]k=([A-Za-z0-9_-]+)/);
    return match && api ? api.decode(match[1]) : null;
  }

  function note(text, isError) {
    var el = qs('collectionNote');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'collection-note' + (isError ? ' error' : '');
  }

  function render(data) {
    var list = qs('collectionList');
    if (!data) {
      qs('collectionTitle').textContent = 'Klasör açılamadı';
      qs('collectionSub').textContent = 'Bağlantı eksik ya da bozuk görünüyor. Paylaşan öğretmenden bağlantıyı yeniden göndermesini isteyin.';
      list.innerHTML = '<div class="collection-empty"><a href="/index.html">Ana sayfaya dön</a></div>';
      return;
    }
    document.title = data.name + ' | Kemal Öğretmenim';
    qs('collectionTitle').textContent = data.name;
    qs('collectionSub').textContent = data.items.length + ' içerik' + (data.author ? ' · Hazırlayan: ' + data.author : '');
    list.innerHTML = data.items.length ? data.items.map(function(item) {
      var meta = [TYPES[item.y] || '', item.g ? (/^\d+$/.test(item.g) ? item.g + '. Sınıf' : item.g) : '', item.s].filter(Boolean).join(' · ');
      return '<a class="collection-item" href="' + esc(item.h) + '"><span class="collection-icon" aria-hidden="true">' + esc(ICONS[item.y] || '📚') + '</span>' +
        '<span><strong>' + esc(item.t) + '</strong>' + (meta ? '<small>' + esc(meta) + '</small>' : '') + '</span></a>';
    }).join('') : '<div class="collection-empty">Bu klasörde içerik yok.</div>';
    if (data.items.length) setupSave(data);
  }

  function itemFromShared(item) {
    var params = new URLSearchParams(item.h.split('?')[1] || '');
    var id = params.get('id') || params.get('examId') || params.get('metinId') || item.h;
    return { type: item.y || 'content', id: id, href: item.h, title: item.t, grade: item.g, subject: item.s };
  }

  function setupSave(data) {
    var tools = qs('collectionTools');
    var button = qs('collectionSaveBtn');
    if (!tools || !button) return;
    tools.hidden = false;
    button.addEventListener('click', async function() {
      button.disabled = true;
      try {
        var auth = await window.kemalLoadUserAuth();
        var state = auth && typeof auth.ready === 'function' ? await auth.ready() : null;
        var user = state && state.user;
        var progress = window.kemalContentProgress;
        if (!user) {
          note('Klasörü kaydetmek için önce giriş yapın.', true);
          button.disabled = false;
          return;
        }
        if (!progress || typeof progress.upsertRecord !== 'function') throw new Error('progress');
        var now = new Date().toISOString();
        data.items.forEach(function(item) {
          var base = itemFromShared(item);
          var existing = typeof progress.getRecord === 'function' ? progress.getRecord(base) : null;
          var lists = api.toggle(existing ? api.collectionsOf(existing) : [], data.name, true);
          progress.upsertRecord(base, {
            status: existing && existing.status ? existing.status : 'read',
            silent: true,
            meta: { accountUid: user.id, saved: true, favorite: true, savedAt: (existing && existing.meta && existing.meta.savedAt) || now, collections: lists }
          });
        });
        note('"' + data.name + '" klasörü Kaydettiklerim listenize eklendi.');
        var link = qs('collectionPanelLink');
        if (link) link.hidden = false;
      } catch (error) {
        note('Klasör kaydedilemedi. Sayfayı yenileyip tekrar deneyin.', true);
        button.disabled = false;
      }
    });
  }

  function loadScript(src, name) {
    if (window[name]) return Promise.resolve(window[name]);
    return new Promise(function(resolve) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function() { resolve(window[name] || null); };
      s.onerror = function() { resolve(null); };
      document.body.appendChild(s);
    });
  }

  window.kemalLoadUserAuth = function() {
    return loadScript('/js/user-auth.js?v=20261218-ata', 'kemalUserAuth').then(function(auth) {
      return loadScript('/js/content-progress.js?v=20261218-seri', 'kemalContentProgress').then(function() { return auth; });
    });
  };

  render(readPayload());
  window.addEventListener('hashchange', function() { render(readPayload()); });
})();
