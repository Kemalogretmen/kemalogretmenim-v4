/* Canlı yarışma - öğrenci (telefon/tablet) ekranı */
(function() {
  'use strict';

  var Q = window.kemalLiveQuiz, C = window.kemalLiveChannel;
  var stage = document.getElementById('lqStage');
  var conn = document.getElementById('lqConn');
  var COLORS = ['#e0313f', '#185fa5', '#e06a00', '#0f9f75'];
  var SHAPES = ['▲', '◆', '●', '■'];
  var params = new URLSearchParams(location.search);
  var code = (params.get('kod') || '').replace(/\D/g, '');
  var local = C.localMode();

  var me = { id: playerId(), name: '' };
  var channel = null;
  var state = null;
  var joined = false;
  var joinTimer = null;
  var findTimer = null;
  var answered = {};
  var qSeenAt = {};
  var tick = null;
  var lastKey = '';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function playerId() {
    var key = 'kemal-yarisma-oyuncu';
    try {
      var v = sessionStorage.getItem(key);
      if (!v) { v = 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); sessionStorage.setItem(key, v); }
      return v;
    } catch (e) { return 'p' + Math.random().toString(36).slice(2, 12); }
  }

  function savedName() { try { return sessionStorage.getItem('kemal-yarisma-ad') || ''; } catch (e) { return ''; } }
  function saveName(n) { try { sessionStorage.setItem('kemal-yarisma-ad', n); } catch (e) { /* yok */ } }

  function send(msg) { if (channel) channel.send(msg).catch(function() {}); }

  // ---------- Katılma formu ----------
  function renderForm(message) {
    var needCode = !Q.validCode(code);
    stage.innerHTML = '<div class="lq-card"><h1 class="lq-sq" style="font-size:24px;margin-top:0">Yarışmaya katıl</h1>' +
      (message ? '<p class="lq-error" role="alert">' + esc(message) + '</p>' : '') +
      '<form class="lq-form" id="lqJoin" autocomplete="off" novalidate>' +
      '<label>Yarışma kodu<input id="lqCode" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" value="' + esc(code) + '" placeholder="000000"' + (needCode ? ' autofocus' : '') + ' required></label>' +
      '<label>Adın veya takma adın<input id="lqName" maxlength="16" value="' + esc(savedName()) + '" placeholder="Örn. Ayşe K."' + (needCode ? '' : ' autofocus') + ' required></label>' +
      '<button class="lq-btn primary lq-big" type="submit">Katıl</button>' +
      '<p class="lq-muted lq-small">Kodu tahtada görürsün. Adın yalnızca bu yarışma boyunca görünür, kaydedilmez.</p></form></div>';
    document.getElementById('lqJoin').addEventListener('submit', function(ev) {
      ev.preventDefault();
      var c = document.getElementById('lqCode').value.replace(/\D/g, '');
      var n = Q.cleanName(document.getElementById('lqName').value);
      if (!Q.validCode(c)) { renderForm('Kod 6 haneli olmalı. Tahtadaki kodu kontrol et.'); return; }
      if (!n) { code = c; renderForm('Lütfen bir ad yaz.'); return; }
      code = c; me.name = n; saveName(n);
      connect();
    });
  }

  function renderWait(title, text) {
    stage.innerHTML = '<div class="lq-card lq-wait"><div class="lq-dots" aria-hidden="true"><span></span><span></span><span></span></div>' +
      '<strong>' + esc(title) + '</strong>' + (text ? '<p class="lq-muted">' + esc(text) + '</p>' : '') + '</div>';
  }

  // ---------- Bağlantı ----------
  function connect() {
    renderWait('Bağlanılıyor…', 'Yarışma kodu: ' + code);
    if (channel) { channel.close(); channel = null; }
    C.open(Q.channelName(code), onMessage).then(function(ch) {
      channel = ch;
      conn.textContent = ch.mode === 'yerel' ? 'Yerel deneme' : 'Bağlı';
      conn.className = 'lq-conn is-on';
      send({ type: 'hello' });
      sendJoin();
      clearInterval(joinTimer);
      joinTimer = setInterval(function() { if (!joined) sendJoin(); }, 3000);
      clearTimeout(findTimer);
      findTimer = setTimeout(function() {
        if (!state) renderWait('Yarışma bekleniyor…', 'Bu kodla açık bir yarışma bulunamadı. Kodu kontrol et; öğretmenin ekranı açıksa birkaç saniye içinde bağlanırsın.');
      }, 8000);
      if (!state) renderWait('Yarışma aranıyor…', 'Kod: ' + code);
    }).catch(function(error) {
      conn.textContent = 'Bağlantı yok';
      conn.className = 'lq-conn is-off';
      renderForm(error.message + ' İnternet bağlantını kontrol edip tekrar dene.');
    });
  }

  function sendJoin() { send({ type: 'join', id: me.id, name: me.name }); }

  function onMessage(msg) {
    if (!msg || msg.type !== 'state' || !msg.state) return;
    state = msg.state;
    var mine = (state.players || []).filter(function(p) { return p.id === me.id; })[0];
    joined = !!mine;
    if (mine) me.name = mine.name;
    if (state.phase === 'lobby') { answered = {}; qSeenAt = {}; }
    if (!joined && state.phase !== 'end') sendJoin();
    render();
  }

  // ---------- Ekranlar ----------
  function header() {
    var score = state && state.you && state.you[me.id] ? state.you[me.id].total : null;
    return '<div class="lq-me"><span>Oyuncu: <b>' + esc(me.name) + '</b></span>' +
      (score != null ? '<span>Puan: <b>' + score + '</b></span>' : '') + '</div>';
  }

  function render() {
    var s = state;
    var key = s.phase + ':' + s.index + ':' + (joined ? 1 : 0) + ':' + (answered[s.index] ? 1 : 0) + ':' + (s.phase === 'lobby' ? (s.players || []).length : '');
    if (key === lastKey) return;
    lastKey = key;
    clearInterval(tick);
    if (!joined && s.phase !== 'end') { renderWait('Katılıyorsun…', 'Öğretmenin ekranına bağlanılıyor.'); return; }
    if (s.phase === 'lobby') {
      stage.innerHTML = header() + '<div class="lq-card lq-wait"><div class="lq-dots" aria-hidden="true"><span></span><span></span><span></span></div>' +
        '<strong>Katıldın!</strong><p class="lq-muted">Adını tahtada görebilirsin. Öğretmen yarışmayı başlatınca soru burada çıkacak.</p>' +
        '<p class="lq-muted lq-small">Katılan: ' + (s.players || []).length + ' kişi</p></div>';
      return;
    }
    if (s.phase === 'question' && s.q) {
      if (!qSeenAt[s.index]) qSeenAt[s.index] = Date.now();
      if (answered[s.index] != null) {
        var a = answered[s.index];
        stage.innerHTML = header() + '<div class="lq-card lq-wait"><span class="lq-shape" style="background:' + COLORS[a] + ';color:#fff;width:56px;height:56px;font-size:28px" aria-hidden="true">' + SHAPES[a] + '</span>' +
          '<strong>Cevabın alındı</strong><p class="lq-muted">Diğer arkadaşların cevaplıyor. Sonuç tahtada ve burada görünecek.</p></div>';
        return;
      }
      stage.innerHTML = header() +
        '<div class="lq-qhead"><span>Soru ' + (s.index + 1) + ' / ' + s.total + '</span><span class="lq-left" id="lqLeft" style="width:48px;height:48px;font-size:20px"></span></div>' +
        '<div class="lq-timer"><span id="lqBar"></span></div>' +
        '<h1 class="lq-sq">' + esc(s.q.text) + '</h1>' +
        '<div class="lq-answers">' + s.q.options.map(function(o, i) {
          return '<button type="button" class="lq-answer" data-c="' + i + '" style="--c:' + COLORS[i] + '"><span class="lq-shape" aria-hidden="true">' + SHAPES[i] + '</span>' + esc(o) + '</button>';
        }).join('') + '</div>';
      var start = qSeenAt[s.index];
      var update = function() {
        var left = Q.QUESTION_MS - (Date.now() - start);
        var bar = document.getElementById('lqBar'), num = document.getElementById('lqLeft');
        if (bar) bar.style.transform = 'scaleX(' + Math.max(0, left / Q.QUESTION_MS) + ')';
        if (num) num.textContent = Math.max(0, Math.ceil(left / 1000));
      };
      update();
      tick = setInterval(update, 200);
      return;
    }
    if (s.phase === 'reveal') {
      var r = s.you && s.you[me.id];
      var right = s.q && s.answer != null ? s.q.options[s.answer] : '';
      if (!r) { renderWait('Bu soruya yetiştin mi?', 'Bir sonraki soruda cevap verebilirsin.'); return; }
      var cls = r.correct ? 'is-right' : (r.answered ? 'is-wrong' : 'is-none');
      var title = r.correct ? 'Doğru!' : (r.answered ? 'Yanlış' : 'Süre doldu');
      stage.innerHTML = header() + '<div class="lq-feedback ' + cls + '"><strong>' + title + '</strong>' +
        (r.correct ? '<span class="lq-big-num">+' + r.gained + '</span>' : '<p>Doğru cevap: ' + esc(right) + '</p>') +
        '<p>Sıralaman: ' + r.rank + ' / ' + r.of + '</p></div>' +
        '<p class="lq-muted lq-small" style="text-align:center">Sonraki soru için tahtayı izle.</p>';
      return;
    }
    if (s.phase === 'end') {
      var f = s.you && s.you[me.id];
      stage.innerHTML = '<div class="lq-card lq-final"><h1 class="lq-sq" style="margin:0">Yarışma bitti</h1>' +
        (f ? '<p class="lq-muted">' + esc(me.name) + ', sıralaman</p><span class="lq-big-num">' + f.rank + '.</span><p class="lq-muted">' + f.of + ' kişi arasında · ' + f.total + ' puan</p>' +
          '<p class="lq-muted">' + (f.rank === 1 && f.total > 0 ? 'Birinci oldun, tebrikler!' : (f.rank <= 3 && f.total > 0 ? 'İlk üçe girdin, harika iş!' : 'Güzel yarıştın. Bir dahaki sefere daha da iyi olacak!')) + '</p>'
          : '<p class="lq-muted">Bu yarışmada puanın yok.</p>') + '</div>';
    }
  }

  stage.addEventListener('click', function(ev) {
    var b = ev.target.closest('.lq-answer');
    if (!b || !state || state.phase !== 'question' || answered[state.index] != null) return;
    var c = Number(b.getAttribute('data-c')), i = state.index;
    answered[i] = c;
    var msg = { type: 'answer', id: me.id, i: i, c: c };
    send(msg);
    // Yayın mesajı kaybolabilir; öğretmen ekranı tekrarları yok sayar.
    setTimeout(function() { if (state && state.phase === 'question' && state.index === i) send(msg); }, 1200);
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) { /* yok */ } }
    render();
  });

  window.addEventListener('pagehide', function() { clearInterval(joinTimer); clearInterval(tick); if (channel) channel.close(); });

  me.name = Q.cleanName(savedName());
  if (Q.validCode(code) && me.name && params.get('devam') === '1') connect();
  else renderForm('');
})();
