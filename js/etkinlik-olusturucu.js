/* Kemal Öğretmenim - Etkinlik oluşturucu arayüzü (motor: js/etkinlik-motoru.js) */
(function() {
  'use strict';

  var E = window.kemalActivityEngine;
  if (!E) return;

  var STORE_KEY = 'kemal_etkinlikler_v1';
  var $ = function(id) { return document.getElementById(id); };

  var editor = {
    title: $('actTitle'),
    grade: $('actGrade'),
    lines: $('actLines'),
    count: $('actCount'),
    templates: $('actTemplates'),
    examples: $('actExamples'),
    saved: $('actSaved'),
    share: $('actShareBox'),
    status: $('actStatus')
  };
  var player = {
    root: $('actPlayer'),
    title: $('actPlayTitle'),
    meta: $('actPlayMeta'),
    template: $('actPlayTemplate'),
    stage: $('actStage')
  };

  var state = { template: 'eslestirme', playing: null, timers: [] };

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function clearTimers() {
    state.timers.forEach(function(t) { clearTimeout(t); clearInterval(t); });
    state.timers = [];
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function announce(text) {
    if (editor.status) editor.status.textContent = text;
  }

  // ---------- Düzenleyici ----------
  function currentActivity() {
    return E.normalize({
      t: editor.title.value,
      g: editor.grade.value,
      m: state.template,
      p: E.parseLines(editor.lines.value)
    });
  }

  function fillEditor(activity) {
    editor.title.value = activity.t || '';
    editor.grade.value = activity.g || '';
    editor.lines.value = E.pairsToText(activity.p);
    if (activity.m) state.template = activity.m;
    refreshEditor();
  }

  function refreshEditor() {
    var act = currentActivity();
    var withAnswer = act.p.filter(function(p) { return p[1]; }).length;
    editor.count.textContent = act.p.length
      ? act.p.length + ' satır, ' + withAnswer + ' tanesi cevaplı' + (act.p.length >= E.MAX_PAIRS ? ' (en fazla ' + E.MAX_PAIRS + ')' : '')
      : 'Henüz satır yok';
    editor.templates.innerHTML = E.TEMPLATES.map(function(t) {
      var st = E.templateStatus(act, t.id);
      var selected = state.template === t.id;
      return '<button type="button" class="act-template' + (selected ? ' is-selected' : '') + '" data-template="' + t.id + '" aria-pressed="' + selected + '"' + (st.ok ? '' : ' aria-disabled="true"') + '>' +
        '<span class="act-template-icon" aria-hidden="true">' + ICONS[t.id] + '</span>' +
        '<span class="act-template-copy"><strong>' + esc(t.name) + '</strong><span>' + esc(st.ok ? t.desc : st.reason) + '</span></span></button>';
    }).join('');
    var ok = E.templateStatus(act, state.template).ok;
    $('actPlay').disabled = !ok;
    $('actPlayFull').disabled = !ok;
    $('actShare').disabled = !act.p.length;
    $('actLive').disabled = !E.templateStatus(act, 'test').ok;
    $('actSave').disabled = !act.p.length;
  }

  var ICONS = {
    eslestirme: '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M4 6h5M4 12h5M4 18h5M15 6h5M15 12h5M15 18h5M9 6l6 6M9 12l6 6M9 18l6-12"/></svg>',
    hafiza: '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="3" y="4" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="14" y="4" width="7" height="7" rx="1.5" fill="currentColor" opacity=".35"/><rect x="3" y="14" width="7" height="7" rx="1.5" fill="currentColor" opacity=".35"/><rect x="14" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    test: '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="6" cy="7" r="2" fill="currentColor"/><circle cx="6" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M11 7h9M11 17h9"/></svg>',
    kartlar: '<svg viewBox="0 0 24 24" width="22" height="22"><rect x="4" y="5" width="16" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M8 21h8M9 11h6"/></svg>',
    cark: '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path stroke="currentColor" stroke-width="2" d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/></svg>'
  };

  // ---------- Kayıtlı etkinlikler (yalnız bu cihazda) ----------
  function readSaved() {
    try { var list = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); return Array.isArray(list) ? list : []; } catch (e) { return []; }
  }
  function writeSaved(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 30))); return true; } catch (e) { return false; }
  }
  function renderSaved() {
    var list = readSaved();
    if (!list.length) { editor.saved.innerHTML = '<p class="act-empty">Kaydettiğin etkinlikler burada listelenir. Bu bilgisayarda saklanır.</p>'; return; }
    editor.saved.innerHTML = '<ul class="act-saved-list">' + list.map(function(item, i) {
      var act = E.normalize(item);
      return '<li><button type="button" class="act-saved-open" data-saved="' + i + '"><strong>' + esc(act.t) + '</strong><span>' + act.p.length + ' satır' + (act.g ? ' · ' + act.g + '. sınıf' : '') + '</span></button>' +
        '<button type="button" class="act-saved-del" data-saved-del="' + i + '" aria-label="' + esc(act.t) + ' etkinliğini listeden kaldır">Kaldır</button></li>';
    }).join('') + '</ul>';
  }
  function saveCurrent() {
    var act = currentActivity();
    if (!act.p.length) return;
    var list = readSaved().filter(function(item) { return E.normalize(item).t !== act.t; });
    list.unshift(act);
    announce(writeSaved(list) ? '"' + act.t + '" kaydedildi.' : 'Kaydedilemedi: tarayıcı depolaması dolu olabilir.');
    renderSaved();
  }

  // ---------- Paylaşım ----------
  function showShare() {
    var act = currentActivity();
    if (!act.p.length) return;
    var url = E.shareUrl(act, location.origin.indexOf('kemalogretmenim.com.tr') !== -1 ? location.origin : undefined);
    var done = function(copied) {
      editor.share.hidden = false;
      editor.share.innerHTML = '<p>' + (copied ? 'Bağlantı kopyalandı. Öğrencilerine ya da meslektaşına gönderebilirsin.' : 'Bağlantıyı seçip kopyala:') + '</p>' +
        '<input type="text" readonly value="' + esc(url) + '" aria-label="Paylaşım bağlantısı">' +
        '<p class="act-hint">Etkinlik bağlantının içinde taşınır, hesap gerekmez. Bağlantıyı açan herkes oynayabilir.</p>';
      var input = editor.share.querySelector('input');
      if (!copied && input) { input.focus(); input.select(); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function() { done(true); }, function() { done(false); });
    } else done(false);
  }

  // ---------- Oynatıcı ----------
  function openPlayer(activity, template, full) {
    clearTimers();
    var act = E.normalize(activity);
    var tpl = template && E.templateStatus(act, template).ok ? template : firstPlayable(act);
    if (!tpl) { announce('Bu liste ile oynanabilecek bir şablon yok. Daha fazla satır ekle.'); return; }
    state.playing = act;
    state.template = tpl;
    document.body.classList.add('act-is-playing');
    player.root.hidden = false;
    player.title.textContent = act.t;
    player.meta.textContent = (act.g ? act.g + '. sınıf · ' : '') + act.p.length + ' satır';
    player.template.innerHTML = E.TEMPLATES.map(function(t) {
      var ok = E.templateStatus(act, t.id).ok;
      return '<option value="' + t.id + '"' + (t.id === tpl ? ' selected' : '') + (ok ? '' : ' disabled') + '>' + esc(t.name) + '</option>';
    }).join('');
    render();
    if (full) enterFullscreen();
    player.root.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  function firstPlayable(act) {
    var order = [act.m, 'eslestirme', 'test', 'hafiza', 'kartlar', 'cark'];
    for (var i = 0; i < order.length; i += 1) if (order[i] && E.templateStatus(act, order[i]).ok) return order[i];
    return '';
  }

  function closePlayer() {
    clearTimers();
    exitFullscreen();
    player.root.hidden = true;
    document.body.classList.remove('act-is-playing');
    state.playing = null;
  }

  function enterFullscreen() {
    var el = player.root;
    var fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) { try { var r = fn.call(el); if (r && r.catch) r.catch(function() {}); } catch (e) { /* desteklenmiyor */ } }
  }
  function exitFullscreen() {
    var fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (!fsEl) return;
    var fn = document.exitFullscreen || document.webkitExitFullscreen;
    if (fn) { try { var r = fn.call(document); if (r && r.catch) r.catch(function() {}); } catch (e) { /* yok */ } }
  }

  function render() {
    clearTimers();
    var act = state.playing;
    if (!act) return;
    var fn = RENDERERS[state.template];
    player.stage.innerHTML = '';
    player.stage.setAttribute('data-template', state.template);
    fn(act, player.stage, Date.now());
  }

  function finish(stage, title, detail) {
    stage.innerHTML = '<div class="act-finish" role="status"><img src="/assets/akvaryum/canlilar/web-v1/palyaco-baligi.webp" width="120" height="80" alt="">' +
      '<h3>' + esc(title) + '</h3><p>' + esc(detail) + '</p>' +
      '<div class="act-finish-actions"><button type="button" class="act-btn primary" data-act="again">Tekrar oyna</button>' +
      '<button type="button" class="act-btn" data-act="edit">Listeyi düzenle</button></div></div>';
  }

  function timerText(start) {
    var s = Math.round((Date.now() - start) / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  var RENDERERS = {
    eslestirme: function(act, stage, seed) {
      var rounds = E.matchingRounds(act, seed);
      var roundIndex = 0, correct = 0, wrong = 0, start = Date.now(), picked = null;
      function draw() {
        var round = rounds[roundIndex];
        stage.innerHTML = '<div class="act-score"><span>Tur ' + (roundIndex + 1) + '/' + rounds.length + '</span><span>Doğru <b id="actOk">' + correct + '</b></span><span>Yanlış <b id="actNo">' + wrong + '</b></span><span id="actTime">0:00</span></div>' +
          '<div class="act-match"><div class="act-match-col" role="group" aria-label="Sorular">' + round.left.map(function(p) {
            return '<button type="button" class="act-chip" data-side="q" data-id="' + p.id + '">' + esc(p.q) + '</button>';
          }).join('') + '</div><div class="act-match-col" role="group" aria-label="Cevaplar">' + round.right.map(function(p) {
            return '<button type="button" class="act-chip is-answer" data-side="a" data-id="' + p.id + '">' + esc(p.a) + '</button>';
          }).join('') + '</div></div><p class="act-hint">Önce soldan bir öğe, sonra sağdan karşılığını seç.</p>';
      }
      draw();
      state.timers.push(setInterval(function() { var t = $('actTime'); if (t) t.textContent = timerText(start); }, 1000));
      stage.onclick = function(ev) {
        var btn = ev.target.closest('.act-chip');
        if (!btn || btn.classList.contains('is-done')) return;
        var side = btn.getAttribute('data-side');
        if (!picked || picked.getAttribute('data-side') === side) {
          if (picked) picked.classList.remove('is-picked');
          picked = btn; btn.classList.add('is-picked');
          return;
        }
        var match = picked.getAttribute('data-id') === btn.getAttribute('data-id');
        var a = picked, b = btn;
        picked.classList.remove('is-picked');
        picked = null;
        if (match) {
          a.classList.add('is-done'); b.classList.add('is-done');
          a.disabled = true; b.disabled = true;
          correct += 1;
          $('actOk').textContent = correct;
          if (!stage.querySelector('.act-chip:not(.is-done)')) {
            state.timers.push(setTimeout(function() {
              roundIndex += 1;
              if (roundIndex < rounds.length) draw();
              else { clearTimers(); finish(stage, 'Tebrikler, hepsini eşleştirdin!', correct + ' doğru, ' + wrong + ' yanlış deneme · süre ' + timerText(start)); }
            }, 500));
          }
        } else {
          wrong += 1;
          $('actNo').textContent = wrong;
          a.classList.add('is-wrong'); b.classList.add('is-wrong');
          state.timers.push(setTimeout(function() { a.classList.remove('is-wrong'); b.classList.remove('is-wrong'); }, 600));
        }
      };
    },

    hafiza: function(act, stage, seed) {
      var cards = E.memoryCards(act, seed);
      var open = [], found = 0, moves = 0, lock = false, start = Date.now();
      stage.innerHTML = '<div class="act-score"><span>Hamle <b id="actMoves">0</b></span><span>Bulunan <b id="actFound">0</b>/' + (cards.length / 2) + '</span><span id="actTime">0:00</span></div>' +
        '<div class="act-memory" style="--cols:' + (cards.length > 12 ? 5 : 4) + '">' + cards.map(function(c, i) {
          return '<button type="button" class="act-card" data-i="' + i + '" aria-label="Kapalı kart ' + (i + 1) + '"><span class="act-card-front" aria-hidden="true">?</span><span class="act-card-back">' + esc(c.text) + '</span></button>';
        }).join('') + '</div>';
      state.timers.push(setInterval(function() { var t = $('actTime'); if (t) t.textContent = timerText(start); }, 1000));
      stage.onclick = function(ev) {
        var btn = ev.target.closest('.act-card');
        if (!btn || lock || btn.classList.contains('is-open') || btn.classList.contains('is-done')) return;
        var card = cards[Number(btn.getAttribute('data-i'))];
        btn.classList.add('is-open');
        btn.setAttribute('aria-label', card.text);
        open.push({ btn: btn, card: card });
        if (open.length < 2) return;
        moves += 1;
        $('actMoves').textContent = moves;
        var x = open[0], y = open[1];
        open = [];
        if (x.card.pair === y.card.pair && x.card.side !== y.card.side) {
          x.btn.classList.add('is-done'); y.btn.classList.add('is-done');
          found += 1;
          $('actFound').textContent = found;
          if (found === cards.length / 2) {
            state.timers.push(setTimeout(function() { clearTimers(); finish(stage, 'Bütün eşleri buldun!', moves + ' hamlede, ' + timerText(start) + ' sürede.'); }, 700));
          }
        } else {
          lock = true;
          state.timers.push(setTimeout(function() {
            [x, y].forEach(function(o) { o.btn.classList.remove('is-open'); o.btn.setAttribute('aria-label', 'Kapalı kart'); });
            lock = false;
          }, 1000));
        }
      };
    },

    test: function(act, stage, seed) {
      var qs = E.quizQuestions(act, seed);
      var index = 0, score = 0, answered = false;
      function draw() {
        var q = qs[index];
        answered = false;
        stage.innerHTML = '<div class="act-score"><span>Soru ' + (index + 1) + '/' + qs.length + '</span><span>Puan <b>' + score + '</b></span></div>' +
          '<div class="act-quiz"><p class="act-quiz-q">' + esc(q.q) + '</p><div class="act-quiz-options">' + q.options.map(function(o, i) {
            return '<button type="button" class="act-option" data-o="' + i + '"><span class="act-option-key">' + 'ABCD'.charAt(i) + '</span>' + esc(o) + '</button>';
          }).join('') + '</div><div class="act-quiz-next" id="actNext"></div></div>';
      }
      draw();
      stage.onclick = function(ev) {
        var next = ev.target.closest('[data-act="next"]');
        if (next) {
          index += 1;
          if (index < qs.length) draw();
          else finish(stage, score === qs.length ? 'Hepsi doğru, harika!' : 'Test bitti', qs.length + ' sorudan ' + score + ' doğru (%' + Math.round(score / qs.length * 100) + ').');
          return;
        }
        var btn = ev.target.closest('.act-option');
        if (!btn || answered) return;
        answered = true;
        var q = qs[index];
        var choice = Number(btn.getAttribute('data-o'));
        if (choice === q.answer) { score += 1; btn.classList.add('is-right'); }
        else { btn.classList.add('is-wrong'); stage.querySelector('[data-o="' + q.answer + '"]').classList.add('is-right'); }
        stage.querySelectorAll('.act-option').forEach(function(b) { b.disabled = true; });
        $('actNext').innerHTML = '<button type="button" class="act-btn primary" data-act="next">' + (index + 1 < qs.length ? 'Sonraki soru' : 'Sonucu gör') + '</button>';
        stage.querySelector('[data-act="next"]').focus();
      };
    },

    kartlar: function(act, stage, seed) {
      var list = E.shuffle(act.p, seed);
      var index = 0;
      function draw() {
        var p = list[index];
        stage.innerHTML = '<div class="act-score"><span>Kart ' + (index + 1) + '/' + list.length + '</span></div>' +
          '<button type="button" class="act-flash" aria-live="polite"><span class="act-flash-q">' + esc(p[0]) + '</span>' +
          (p[1] ? '<span class="act-flash-a" hidden>' + esc(p[1]) + '</span><span class="act-hint">Cevabı görmek için karta dokun</span>' : '') + '</button>' +
          '<div class="act-flash-nav"><button type="button" class="act-btn" data-act="prev"' + (index ? '' : ' disabled') + '>Önceki</button>' +
          '<button type="button" class="act-btn primary" data-act="nextcard">' + (index + 1 < list.length ? 'Sonraki' : 'Baştan') + '</button></div>';
      }
      draw();
      stage.onclick = function(ev) {
        if (ev.target.closest('.act-flash')) {
          var a = stage.querySelector('.act-flash-a');
          var h = stage.querySelector('.act-flash .act-hint');
          if (a) { a.hidden = !a.hidden; if (h) h.hidden = !a.hidden; }
          return;
        }
        var act2 = ev.target.closest('[data-act]');
        if (!act2) return;
        if (act2.getAttribute('data-act') === 'prev' && index > 0) { index -= 1; draw(); }
        if (act2.getAttribute('data-act') === 'nextcard') { index = (index + 1) % list.length; draw(); }
      };
    },

    cark: function(act, stage) {
      var pool = act.p.map(function(p, i) { return { n: i + 1, q: p[0], a: p[1] }; });
      var rotation = 0, spinning = false;
      var COLORS = ['#7151b9', '#f59e0b', '#0f9f75', '#e0313f', '#185fa5', '#ec4899', '#00957f', '#e06a00'];
      function wheelSvg() {
        var n = pool.length, r = 150, cx = 160, cy = 160;
        var parts = pool.map(function(item, i) {
          var a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
          var x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
          var large = a1 - a0 > Math.PI ? 1 : 0;
          var mid = (a0 + a1) / 2, tx = cx + r * 0.72 * Math.cos(mid), ty = cy + r * 0.72 * Math.sin(mid);
          var color = COLORS[i % COLORS.length];
          if (n % COLORS.length === 1 && i === n - 1) color = COLORS[(i + 2) % COLORS.length];
          var path = n === 1 ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '"/>' :
            '<path d="M' + cx + ' ' + cy + ' L' + x0.toFixed(2) + ' ' + y0.toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' Z" fill="' + color + '" stroke="#fff" stroke-width="2"/>';
          return path + '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" fill="#fff" font-size="' + (n > 20 ? 12 : 16) + '" font-weight="800" text-anchor="middle" dominant-baseline="central">' + item.n + '</text>';
        }).join('');
        return '<svg viewBox="0 0 320 320" class="act-wheel-svg" aria-hidden="true"><g id="actWheel" style="transform-origin:160px 160px;transform:rotate(' + rotation + 'deg)">' + parts + '</g><circle cx="160" cy="160" r="22" fill="#fff" stroke="#e4e6e9" stroke-width="3"/></svg>';
      }
      function draw(message) {
        stage.innerHTML = '<div class="act-score"><span>Kalan soru <b>' + pool.length + '</b></span></div>' +
          '<div class="act-wheel"><div class="act-wheel-box"><span class="act-wheel-pointer" aria-hidden="true"></span>' + wheelSvg() + '</div>' +
          '<div class="act-wheel-side"><div class="act-wheel-result" id="actWheelResult" aria-live="polite">' + (message || '<p class="act-hint">Çarkı çevir, gelen soruyu sınıfa sor.</p>') + '</div>' +
          '<div class="act-finish-actions"><button type="button" class="act-btn primary" data-act="spin"' + (pool.length ? '' : ' disabled') + '>Çarkı çevir</button></div></div></div>';
      }
      draw();
      stage.onclick = function(ev) {
        var b = ev.target.closest('[data-act]');
        if (!b) return;
        var kind = b.getAttribute('data-act');
        if (kind === 'answer') { var el = stage.querySelector('.act-wheel-answer'); if (el) el.hidden = false; b.remove(); return; }
        if (kind === 'remove') {
          var n = Number(b.getAttribute('data-n'));
          pool = pool.filter(function(p) { return p.n !== n; });
          if (!pool.length) { finish(stage, 'Bütün sorular soruldu!', act.p.length + ' soru tamamlandı.'); return; }
          draw(); return;
        }
        if (kind !== 'spin' || spinning || !pool.length) return;
        spinning = true;
        var pick = Math.floor(Math.random() * pool.length);
        var seg = 360 / pool.length;
        var target = 360 - (pick * seg + seg / 2);
        rotation = rotation - (rotation % 360) + 360 * 5 + target;
        var g = $('actWheel');
        var dur = reducedMotion() ? 0 : 3800;
        g.style.transition = dur ? 'transform ' + dur + 'ms cubic-bezier(.17,.67,.12,.99)' : 'none';
        g.style.transform = 'rotate(' + rotation + 'deg)';
        b.disabled = true;
        state.timers.push(setTimeout(function() {
          spinning = false;
          b.disabled = false;
          var item = pool[pick];
          $('actWheelResult').innerHTML = '<span class="act-wheel-num">' + item.n + '</span><p class="act-quiz-q">' + esc(item.q) + '</p>' +
            (item.a ? '<p class="act-wheel-answer" hidden>' + esc(item.a) + '</p><button type="button" class="act-btn" data-act="answer">Cevabı göster</button>' : '') +
            '<button type="button" class="act-btn" data-act="remove" data-n="' + item.n + '">Bu soruyu çarktan çıkar</button>';
        }, dur + 50));
      };
    }
  };

  // ---------- Olaylar ----------
  editor.lines.addEventListener('input', refreshEditor);
  editor.title.addEventListener('input', refreshEditor);
  editor.grade.addEventListener('change', refreshEditor);
  editor.templates.addEventListener('click', function(ev) {
    var b = ev.target.closest('[data-template]');
    if (!b) return;
    state.template = b.getAttribute('data-template');
    refreshEditor();
  });
  editor.examples.innerHTML = E.EXAMPLES.map(function(ex, i) {
    return '<button type="button" class="act-example" data-example="' + i + '">' + esc(ex.t) + '<span>' + ex.g + '. sınıf</span></button>';
  }).join('');
  editor.examples.addEventListener('click', function(ev) {
    var b = ev.target.closest('[data-example]');
    if (!b) return;
    fillEditor(E.normalize(E.EXAMPLES[Number(b.getAttribute('data-example'))]));
    announce('Örnek yüklendi. Satırları değiştirip kendi etkinliğini yapabilirsin.');
  });
  editor.saved.addEventListener('click', function(ev) {
    var open = ev.target.closest('[data-saved]');
    var del = ev.target.closest('[data-saved-del]');
    var list = readSaved();
    if (open) { fillEditor(E.normalize(list[Number(open.getAttribute('data-saved'))])); announce('Etkinlik düzenleyiciye yüklendi.'); }
    if (del) { var i = Number(del.getAttribute('data-saved-del')); var removed = list.splice(i, 1)[0]; writeSaved(list); renderSaved(); announce('"' + E.normalize(removed).t + '" listeden kaldırıldı.'); }
  });
  $('actLive').addEventListener('click', function() {
    var act = currentActivity();
    if (!E.templateStatus(act, 'test').ok) return;
    location.href = '/ogretmen/canli-yarisma.html' + location.search + '#e=' + E.encode(act);
  });
  $('actPlay').addEventListener('click', function() { openPlayer(currentActivity(), state.template, false); });
  $('actPlayFull').addEventListener('click', function() { openPlayer(currentActivity(), state.template, true); });
  $('actShare').addEventListener('click', showShare);
  $('actSave').addEventListener('click', saveCurrent);
  player.template.addEventListener('change', function() { state.template = player.template.value; render(); });
  player.root.addEventListener('click', function(ev) {
    var b = ev.target.closest('[data-act]');
    if (!b) return;
    var kind = b.getAttribute('data-act');
    if (kind === 'again' || kind === 'restart') render();
    if (kind === 'full') enterFullscreen();
    if (kind === 'edit' || kind === 'close') {
      var act = state.playing;
      closePlayer();
      if (act && kind === 'edit') { fillEditor(act); editor.lines.focus(); }
    }
  });

  // Paylaşılan bağlantı: #e=... doğrudan oynatıcıyı açar.
  var hash = location.hash.match(/[#&]e=([A-Za-z0-9_-]+)/);
  var shared = hash ? E.decode(hash[1]) : null;
  if (shared) {
    fillEditor(shared);
    openPlayer(shared, shared.m, false);
  } else {
    refreshEditor();
  }
  renderSaved();
})();
