/* Kaydedilen içerikler için klasörler (koleksiyonlar) ve paylaşım bağlantısı.
 * Klasör adları içerik kaydının meta.collections dizisinde tutulur; böylece
 * kayıtla birlikte hesaba eşitlenir. Paylaşım bağlantısı içerik listesini
 * adresin # kısmında taşır; sunucuya bir şey yazılmaz. */
(function(root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.kemalCollections = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
  'use strict';

  var MAX_NAME = 40;
  var MAX_ITEMS = 60;

  function clean(value, max) {
    return String(value == null ? '' : value).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 200);
  }

  function normalizeName(name) {
    return clean(name, MAX_NAME);
  }

  function sameName(a, b) {
    return normalizeName(a).toLocaleLowerCase('tr-TR') === normalizeName(b).toLocaleLowerCase('tr-TR');
  }

  function collectionsOf(record) {
    var list = record && record.meta && Array.isArray(record.meta.collections) ? record.meta.collections : [];
    var out = [];
    list.forEach(function(name) {
      var n = normalizeName(name);
      if (n && !out.some(function(x) { return sameName(x, n); })) out.push(n);
    });
    return out;
  }

  function listCollections(records) {
    var map = {};
    (records || []).forEach(function(record) {
      collectionsOf(record).forEach(function(name) {
        var key = name.toLocaleLowerCase('tr-TR');
        if (!map[key]) map[key] = { name: name, count: 0 };
        map[key].count += 1;
      });
    });
    return Object.keys(map).map(function(k) { return map[k]; }).sort(function(a, b) {
      return a.name.localeCompare(b.name, 'tr');
    });
  }

  function toggle(list, name, on) {
    var n = normalizeName(name);
    var next = (list || []).filter(function(x) { return !sameName(x, n); });
    if (on && n) next.push(n);
    return next;
  }

  function inCollection(record, name) {
    return collectionsOf(record).some(function(x) { return sameName(x, name); });
  }

  function safePath(href) {
    var h = clean(href, 400);
    if (/^https:\/\/kemalogretmenim\.com\.tr\//i.test(h)) h = h.replace(/^https:\/\/kemalogretmenim\.com\.tr/i, '');
    return /^\/(?!\/)[^\s]*$/.test(h) ? h : '';
  }

  function toBase64Url(text) {
    var bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text) : Buffer.from(text, 'utf8');
    var bin = '';
    for (var i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    var b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(value) {
    var b64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return typeof TextDecoder !== 'undefined' ? new TextDecoder().decode(bytes) : Buffer.from(bytes).toString('utf8');
  }

  // records: içerik kayıtları; yalnızca site içi bağlantılar paylaşılır.
  function buildPayload(name, records, author) {
    var items = [];
    (records || []).forEach(function(record) {
      var href = safePath(record.href);
      if (!href || items.length >= MAX_ITEMS) return;
      items.push({ t: clean(record.title, 160) || 'İçerik', h: href, y: clean(record.type, 20), g: clean(record.grade, 40), s: clean(record.subject, 60) });
    });
    return { v: 1, n: normalizeName(name), a: clean(author, 60), i: items };
  }

  function encode(payload) {
    return toBase64Url(JSON.stringify(payload));
  }

  function decode(value) {
    try {
      var data = JSON.parse(fromBase64Url(value));
      if (!data || data.v !== 1 || !Array.isArray(data.i)) return null;
      var items = data.i.slice(0, MAX_ITEMS).map(function(item) {
        return { t: clean(item && item.t, 160) || 'İçerik', h: safePath(item && item.h), y: clean(item && item.y, 20), g: clean(item && item.g, 40), s: clean(item && item.s, 60) };
      }).filter(function(item) { return item.h; });
      return { name: normalizeName(data.n) || 'Paylaşılan klasör', author: clean(data.a, 60), items: items };
    } catch (error) {
      return null;
    }
  }

  function shareUrl(origin, payload) {
    return String(origin || '').replace(/\/$/, '') + '/koleksiyon.html#k=' + encode(payload);
  }

  return {
    normalizeName: normalizeName,
    collectionsOf: collectionsOf,
    listCollections: listCollections,
    toggle: toggle,
    inCollection: inCollection,
    buildPayload: buildPayload,
    encode: encode,
    decode: decode,
    shareUrl: shareUrl,
    safePath: safePath
  };
});
