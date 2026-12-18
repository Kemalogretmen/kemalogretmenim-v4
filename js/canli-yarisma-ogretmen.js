/* Canlı yarışma - öğretmen (tahta) ekranı */
(function() {
  'use strict';

  var A = window.kemalActivityEngine, Q = window.kemalLiveQuiz, C = window.kemalLiveChannel;
  var stage = document.getElementById('lqStage');
  var conn = document.getElementById('lqConn');
  var COLORS = ['#e0313f', '#185fa5', '#e06a00', '#0f9f75'];
  var SHAPES = ['▲', '◆', '●', '■'];

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var hash = location.hash.match(/[#&]e=([A-Za-z0-9_-]+)/);
  var activity = hash ? A.decode(hash[1]) : null;
  if (!activity || !A.templateStatus(activity, 'test').ok) {
    conn.textContent = '';
    stage.innerHTML = '<div class="lq-card lq-center"><h2>Önce bir etkinlik seç</h2><p>Canlı yarışma, Etkinlik Oluşturucu\'da hazırladığın en az 4 farklı cevaplı bir listeden oluşur.</p>' +
      '<a class="lq-btn primary" href="/ogretmen/etkinlik-olusturucu.html">Etkinlik oluşturucuya git</a></div>';
    return;
  }

  document.getElementById('lqTitle').textContent = activity.t;
  document.title = activity.t + ' · Canlı Yarışma | Kemal Öğretmenim';

  var code = Q.makeCode();
  var game = Q.newGame(A.quizQuestions(activity, Date.now()));
  var channel = null;
  var lastReveal = null;
  var tick = null;
  var heartbeat = null;
  var local = C.localMode();

  function joinUrl() {
    var origin = location.origin.indexOf('kemalogretmenim.com.tr') !== -1 || local ? location.origin : 'https://kemalogretmenim.com.tr';
    return origin + '/yarisma.html?kod=' + code + (local ? '&yerel=1' : '');
  }

  function qrSvg(text) {
    if (typeof window.qrcode !== 'function') return '';
    var qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
  }

  function broadcast(extra) {
    if (!channel) return;
    channel.send({ type: 'state', state: Q.publicState(game, extra) }).catch(function() {});
  }

  function revealExtra() {
    if (!lastReveal) return null;
    var you = {};
    Object.keys(lastReveal.results).forEach(function(id) {
      var r = lastReveal.results[id], rank = Q.rankOf(game, id);
      you[id] = { correct: r.correct, gained: r.gained, answered: r.answered, rank: rank.rank, of: rank.of, total: rank.total };
    });
    return { answer: lastReveal.answer, counts: lastReveal.counts, you: you };
  }

  function currentExtra() {
    if (game.phase === 'reveal') return revealExtra();
    if (game.phase === 'end') {
      var you = {};
      Q.leaderboard(game).forEach(function(p, i, list) { you[p.id] = { rank: p.rank, of: list.length, total: p.total }; });
      return { you: you, top: Q.leaderboard(game, 3) };
    }
    return null;
  }

  function onMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'join') {
      var r = Q.addPlayer(game, msg.id, msg.name);
      if (r.ok) { render(); broadcast(currentExtra()); }
    } else if (msg.type === 'answer') {
      if (Q.submitAnswer(game, String(msg.id || ''), Number(msg.i), Number(msg.c))) {
        updateAnswerCount();
        if (Q.allAnswered(game)) closeQuestion();
      }
    } else if (msg.type === 'hello') {
      broadcast(currentExtra());
    }
  }

  function startNext() {
    lastReveal = null;
    var q = Q.startQuestion(game);
    if (!q) { finish(); return; }
    render();
    broadcast();
    clearInterval(tick);
    tick = setInterval(function() {
      var left = game.startedAt + Q.QUESTION_MS - Date.now();
      var bar = document.getElementById('lqBar');
      var num = document.getElementById('lqLeft');
      if (bar) bar.style.transform = 'scaleX(' + Math.max(0, left / Q.QUESTION_MS) + ')';
      if (num) num.textContent = Math.max(0, Math.ceil(left / 1000));
      if (left <= 0) closeQuestion();
    }, 200);
  }

  function closeQuestion() {
    if (game.phase !== 'question') return;
    clearInterval(tick);
    lastReveal = Q.reveal(game);
    render();
    broadcast(revealExtra());
  }

  function finish() {
    clearInterval(tick);
    game.phase = 'end';
    render();
    broadcast(currentExtra());
  }

  function updateAnswerCount() {
    var el = document.getElementById('lqAnswered');
    if (el) el.textContent = Object.keys(game.answers).length + ' / ' + Object.keys(game.players).length;
  }

  function playersHtml() {
    var list = Object.keys(game.players).map(function(id) { return game.players[id]; });
    if (!list.length) return '<p class="lq-muted">Öğrenciler katıldıkça adları burada görünür.</p>';
    return '<ul class="lq-players">' + list.map(function(p) { return '<li>' + esc(p.name) + '</li>'; }).join('') + '</ul>';
  }

  function boardHtml(limit) {
    return '<ol class="lq-board">' + Q.leaderboard(game, limit).map(function(p) {
      return '<li><span class="lq-rank">' + p.rank + '</span><span class="lq-name">' + esc(p.name) + '</span>' +
        (p.last ? '<span class="lq-gain">+' + p.last + '</span>' : '') + '<span class="lq-total">' + p.total + '</span></li>';
    }).join('') + '</ol>';
  }

  function render() {
    var count = Object.keys(game.players).length;
    if (game.phase === 'lobby') {
      var url = joinUrl();
      stage.innerHTML = '<div class="lq-lobby"><div class="lq-card lq-join">' +
        '<p class="lq-muted">Telefon veya tabletten katıl</p><p class="lq-url">' + esc(url.replace(/^https?:\/\//, '').replace(/\?.*$/, '')) + '</p>' +
        '<p class="lq-muted">Yarışma kodu</p><p class="lq-code" aria-label="Yarışma kodu ' + code.split('').join(' ') + '">' + code.slice(0, 3) + ' ' + code.slice(3) + '</p>' +
        '<div class="lq-qr" aria-hidden="true">' + qrSvg(url) + '</div></div>' +
        '<div class="lq-card"><h2>Katılanlar <span class="lq-pill">' + count + '</span></h2>' + playersHtml() +
        '<p class="lq-muted lq-small">' + game.questions.length + ' soru · her soru ' + (Q.QUESTION_MS / 1000) + ' saniye. Öğrenciler takma ad kullanabilir; adlar kaydedilmez.</p>' +
        '<button type="button" class="lq-btn primary lq-big" data-act="start"' + (count ? '' : ' disabled') + '>Yarışmayı başlat</button></div></div>';
      return;
    }
    var q = game.questions[game.index];
    if (game.phase === 'question') {
      stage.innerHTML = '<div class="lq-qhead"><span>Soru ' + (game.index + 1) + ' / ' + game.questions.length + '</span><span class="lq-left" id="lqLeft">' + (Q.QUESTION_MS / 1000) + '</span><span>Cevaplayan <b id="lqAnswered">0 / ' + count + '</b></span></div>' +
        '<div class="lq-timer"><span id="lqBar"></span></div>' +
        '<h2 class="lq-question">' + esc(q.q) + '</h2>' +
        '<div class="lq-options">' + q.options.map(function(o, i) {
          return '<div class="lq-option" style="--c:' + COLORS[i] + '"><span class="lq-shape" aria-hidden="true">' + SHAPES[i] + '</span>' + esc(o) + '</div>';
        }).join('') + '</div>' +
        '<div class="lq-actions"><button type="button" class="lq-btn" data-act="close">Süreyi bitir</button></div>';
      updateAnswerCount();
      return;
    }
    if (game.phase === 'reveal') {
      var max = Math.max(1, Math.max.apply(null, lastReveal.counts));
      stage.innerHTML = '<div class="lq-qhead"><span>Soru ' + (game.index + 1) + ' / ' + game.questions.length + '</span></div>' +
        '<h2 class="lq-question">' + esc(q.q) + '</h2>' +
        '<div class="lq-reveal">' + q.options.map(function(o, i) {
          var right = i === lastReveal.answer;
          return '<div class="lq-option' + (right ? ' is-right' : ' is-dim') + '" style="--c:' + COLORS[i] + '"><span class="lq-shape" aria-hidden="true">' + SHAPES[i] + '</span>' + esc(o) +
            '<span class="lq-count"><span class="lq-count-bar" style="width:' + Math.round(lastReveal.counts[i] / max * 100) + '%"></span><b>' + lastReveal.counts[i] + '</b></span>' + (right ? '<span class="lq-check">Doğru cevap</span>' : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="lq-card"><h2>Sıralama</h2>' + boardHtml(5) + '</div>' +
        '<div class="lq-actions"><button type="button" class="lq-btn primary lq-big" data-act="next">' + (game.index + 1 < game.questions.length ? 'Sonraki soru' : 'Sonuçları göster') + '</button></div>';
      return;
    }
    if (game.phase === 'end') {
      var top = Q.leaderboard(game, 3);
      var order = [1, 0, 2];
      stage.innerHTML = '<div class="lq-card lq-center"><h2>Yarışma bitti</h2>' +
        '<div class="lq-podium">' + order.filter(function(i) { return top[i]; }).map(function(i) {
          return '<div class="lq-step lq-step-' + (i + 1) + '"><span class="lq-step-name">' + esc(top[i].name) + '</span><span class="lq-step-score">' + top[i].total + '</span><span class="lq-step-place">' + (i + 1) + '</span></div>';
        }).join('') + '</div>' + boardHtml() +
        '<div class="lq-actions"><button type="button" class="lq-btn primary" data-act="again">Aynı sorularla yeni yarışma</button>' +
        '<a class="lq-btn" href="/ogretmen/etkinlik-olusturucu.html' + location.hash + '">Etkinliğe dön</a></div></div>';
    }
  }

  stage.addEventListener('click', function(ev) {
    var b = ev.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'start' && game.phase === 'lobby') startNext();
    if (act === 'close') closeQuestion();
    if (act === 'next') startNext();
    if (act === 'again') {
      var players = game.players;
      game = Q.newGame(A.quizQuestions(activity, Date.now()));
      Object.keys(players).forEach(function(id) { Q.addPlayer(game, id, players[id].name); });
      lastReveal = null;
      render(); broadcast();
    }
  });

  document.getElementById('lqFull').addEventListener('click', function() {
    var el = document.documentElement;
    var fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) { try { var r = fn.call(el); if (r && r.catch) r.catch(function() {}); } catch (e) { /* yok */ } }
  });

  render();
  C.open(Q.channelName(code), onMessage).then(function(ch) {
    channel = ch;
    conn.textContent = ch.mode === 'yerel' ? 'Yerel deneme modu' : 'Bağlı';
    conn.classList.add('is-on');
    heartbeat = setInterval(function() { broadcast(currentExtra()); }, 2500);
  }).catch(function(error) {
    conn.textContent = 'Bağlantı kurulamadı';
    conn.classList.add('is-off');
    stage.insertAdjacentHTML('afterbegin', '<p class="lq-error" role="alert">' + esc(error.message) + ' İnternet bağlantısını kontrol edip sayfayı yenileyin.</p>');
  });
  window.addEventListener('pagehide', function() { clearInterval(heartbeat); clearInterval(tick); if (channel) channel.close(); });
})();
