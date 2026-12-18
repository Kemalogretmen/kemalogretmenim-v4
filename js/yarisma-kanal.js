/* Canlı yarışma iletişim kanalı: Supabase Realtime yayını (veritabanına yazılmaz).
 * ?yerel=1 ile aynı tarayıcıdaki sekmeler arasında BroadcastChannel kullanılır
 * (deneme ve internetsiz gösterim için). */
(function(root) {
  'use strict';

  var SUPABASE_URL = 'https://mwxcvlyrkptxrwgkmqum.supabase.co';
  var SUPABASE_KEY = 'sb_publishable__nk391uzfRC4bg3HQFHjlA_tH5kzmDY';
  var SDK_SRC = '/js/vendor/supabase-2.118.0.min.js';
  var client = null;

  function localMode() {
    try { return new URLSearchParams(root.location.search).get('yerel') === '1'; } catch (e) { return false; }
  }

  function loadSdk() {
    if (root.supabase && root.supabase.createClient) return Promise.resolve();
    return new Promise(function(resolve, reject) {
      var s = document.createElement('script');
      s.src = SDK_SRC;
      s.onload = function() { resolve(); };
      s.onerror = function() { reject(new Error('Bağlantı kütüphanesi yüklenemedi.')); };
      document.head.appendChild(s);
    });
  }

  function openLocal(name, onMessage) {
    var bc = new BroadcastChannel(name);
    bc.onmessage = function(ev) { onMessage(ev.data); };
    return Promise.resolve({
      mode: 'yerel',
      send: function(msg) { bc.postMessage(msg); return Promise.resolve(); },
      close: function() { bc.close(); }
    });
  }

  function openRealtime(name, onMessage, onStatus) {
    return loadSdk().then(function() {
      if (!client) {
        client = root.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
          auth: { persistSession: false, autoRefreshToken: false, storageKey: 'kemal-yarisma' },
          realtime: { params: { eventsPerSecond: 20 } }
        });
      }
      var channel = client.channel(name, { config: { broadcast: { self: false, ack: false } } });
      channel.on('broadcast', { event: 'm' }, function(event) { onMessage(event && event.payload); });
      return new Promise(function(resolve, reject) {
        var settled = false;
        var timer = setTimeout(function() {
          if (!settled) { settled = true; reject(new Error('Sunucuya bağlanılamadı.')); }
        }, 12000);
        channel.subscribe(function(status) {
          if (onStatus) onStatus(status);
          if (settled) return;
          if (status === 'SUBSCRIBED') {
            settled = true; clearTimeout(timer);
            resolve({
              mode: 'canli',
              send: function(msg) { return channel.send({ type: 'broadcast', event: 'm', payload: msg }); },
              close: function() { try { client.removeChannel(channel); } catch (e) { /* kapalı */ } }
            });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            settled = true; clearTimeout(timer);
            reject(new Error('Sunucuya bağlanılamadı.'));
          }
        });
      });
    });
  }

  function open(name, onMessage, onStatus) {
    if (localMode() && typeof BroadcastChannel === 'function') return openLocal(name, onMessage);
    return openRealtime(name, onMessage, onStatus);
  }

  root.kemalLiveChannel = { open: open, localMode: localMode };
})(window);
