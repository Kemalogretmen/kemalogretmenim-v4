/* Sesli okuma akıcılığı ölçümü - ekran (ogretmen/sesli-okuma.html) */
(function() {
  'use strict';

  var F = window.kemalFluency;
  var STORE = 'kemal_sesli_okuma_v1';
  var $ = function(id) { return document.getElementById(id); };
  var texts = [];
  var run = null;
  var result = null;
  var client = null;

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ---------- Kayıtlar (yalnızca bu cihazda) ----------
  function readAll() {
    try { var v = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function writeAll(list) {
    try { localStorage.setItem(STORE, JSON.stringify(list.slice(-500))); return true; } catch (e) { return false; }
  }

  // ---------- Metin kaynağı ----------
  function sb() {
    if (client) return client;
    if (!window.supabase || !window.kemalSiteStore) return null;
    var cfg = window.kemalSiteStore.getReadingConfig();
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'kemal-sesli-okuma' } });
    return client;
  }

  function grades(m) {
    var list = Array.isArray(m.siniflar) ? m.siniflar.map(Number) : [];
    if (m.sinif != null) list.push(Number(m.sinif));
    return list;
  }

  function loadTexts() {
    var select = $('flText'), status = $('flLibStatus');
    var c = sb();
    if (!c) { status.textContent = 'Metin listesi açılamadı. "Kendi metnim" sekmesinden metni yapıştırabilirsin.'; select.innerHTML = '<option value="">Metin yok</option>'; return; }
    select.disabled = true;
    select.innerHTML = '<option>Metinler yükleniyor…</option>';
    c.from('metinler').select('id,baslik,sinif,siniflar,hedef_hiz,kelime_sayisi,aktif,gizli,oturum_gerekli').eq('aktif', true).order('baslik', { ascending: true })
      .then(function(res) {
        if (res.error) throw res.error;
        texts = (res.data || []).filter(function(m) { return m.gizli !== true && m.oturum_gerekli !== true; });
        fillTexts();
      })
      .catch(function() {
        texts = [];
        status.textContent = 'Metin listesine ulaşılamadı. İnternet bağlantını kontrol et ya da "Kendi metnim" sekmesini kullan.';
        select.innerHTML = '<option value="">Metin yok</option>';
        updatePrepare();
      });
  }

  function fillTexts() {
    var g = Number($('flGrade').value);
    var list = texts.filter(function(m) { return grades(m).indexOf(g) !== -1; });
    var select = $('flText');
    select.innerHTML = list.length
      ? '<option value="">Metin seç (' + list.length + ')</option>' + list.map(function(m) {
        return '<option value="' + esc(m.id) + '">' + esc(m.baslik) + (m.kelime_sayisi ? ' · ' + m.kelime_sayisi + ' kelime' : '') + '</option>';
      }).join('')
      : '<option value="">Bu sınıf için metin yok</option>';
    select.disabled = !list.length;
    $('flLibStatus').textContent = '';
    updatePrepare();
  }

  function activeTab() { return $('flTabOwn').getAttribute('aria-selected') === 'true' ? 'own' : 'lib'; }

  function updatePrepare() {
    var ok = activeTab() === 'own' ? F.tokenize($('flOwnText').value).length >= 5 : !!$('flText').value;
    $('flPrepare').disabled = !ok;
  }

  function setTab(tab) {
    $('flTabLib').setAttribute('aria-selected', String(tab === 'lib'));
    $('flTabOwn').setAttribute('aria-selected', String(tab === 'own'));
    $('flLib').hidden = tab !== 'lib';
    $('flOwn').hidden = tab !== 'own';
    updatePrepare();
  }

  function fetchText() {
    if (activeTab() === 'own') {
      return Promise.resolve({ id: null, title: $('flOwnTitle').value.trim() || 'Kendi metnim', body: $('flOwnText').value, target: null });
    }
    var id = $('flText').value;
    var meta = texts.filter(function(m) { return String(m.id) === String(id); })[0] || {};
    return sb().from('metinler').select('id,baslik,plain_text,icerik,icerik_html,hedef_hiz').eq('id', id).single().then(function(res) {
      if (res.error || !res.data) throw new Error('Metin açılamadı.');
      var m = res.data;
      var body = m.plain_text || m.icerik || F.stripHtml(m.icerik_html || '');
      return { id: m.id, title: m.baslik || meta.baslik || 'Metin', body: body, target: Number(m.hedef_hiz || meta.hedef_hiz) || null };
    });
  }

  // ---------- Ölçüm ----------
  function renderWords() {
    $('flTextView').innerHTML = run.words.map(function(t, i) {
      return '<button type="button" class="fl-word" data-i="' + i + '" aria-pressed="false">' + esc(t.w) + '</button>' + (t.br ? '<span class="fl-br"></span>' : ' ');
    }).join('');
  }

  function prepare() {
    var btn = $('flPrepare');
    btn.disabled = true;
    btn.textContent = 'Metin açılıyor…';
    fetchText().then(function(text) {
      var words = F.tokenize(text.body);
      if (words.length < 5) throw new Error('Metin çok kısa.');
      run = { text: text, words: words, errors: {}, start: 0, elapsed: 0, timer: null, limit: Number(document.querySelector('input[name="flMode"]:checked').value) * 1000, phase: 'ready', last: null };
      $('flRunTitle').textContent = text.title;
      $('flRunMeta').textContent = words.length + ' kelime' + (text.target ? ' · hedef hız ' + text.target + ' kelime/dk' : '') + ' · ' + (run.limit ? '1 dakika' : 'metin bitene kadar') + ($('flStudent').value.trim() ? ' · ' + $('flStudent').value.trim() : '');
      renderWords();
      $('flClock').textContent = run.limit ? F.formatTime(run.limit) : '0:00';
      $('flErrCount').textContent = '0';
      $('flStart').hidden = false; $('flStop').hidden = true; $('flLastActions').hidden = true;
      $('flBanner').innerHTML = 'Öğrenci okumaya başladığı anda <b>Başlat</b>\'a bas. Yanlış okunan, atlanan ya da 3 saniyeden uzun takılınan kelimeye dokun; yanlışlıkla dokunduğunda tekrar dokunarak geri al.';
      $('flBanner').className = 'fl-banner';
      $('flSetup').hidden = true; $('flResult').hidden = true; $('flRun').hidden = false;
      $('flRun').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }).catch(function(error) {
      $('flLibStatus').textContent = error.message + ' Başka bir metin seç ya da kendi metnini yapıştır.';
    }).then(function() { btn.textContent = 'Ölçüme geç'; updatePrepare(); });
  }

  function tickClock() {
    var ms = Date.now() - run.start;
    $('flClock').textContent = run.limit ? F.formatTime(Math.max(0, run.limit - ms) + 999) : F.formatTime(ms);
    if (run.limit && ms >= run.limit) stop(true);
  }

  function start() {
    run.phase = 'reading';
    run.start = Date.now();
    run.timer = setInterval(tickClock, 200);
    $('flStart').hidden = true; $('flStop').hidden = false;
    $('flTextView').classList.add('is-live');
    $('flBanner').textContent = 'Dinliyorsun. Hatalı kelimelere dokun.';
  }

  function stop(timeUp) {
    if (run.phase !== 'reading') return;
    clearInterval(run.timer);
    run.elapsed = timeUp && run.limit ? run.limit : Date.now() - run.start;
    run.phase = 'last';
    $('flClock').textContent = F.formatTime(run.elapsed);
    $('flStop').hidden = true;
    $('flLastActions').hidden = false;
    $('flBanner').className = 'fl-banner is-ask';
    $('flBanner').innerHTML = (timeUp ? '<b>Süre doldu.</b> ' : '') + 'Öğrencinin okuduğu <b>son kelimeye</b> dokun.';
    if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) { /* yok */ } }
  }

  function finish(lastIndex) {
    run.last = lastIndex;
    run.phase = 'done';
    $('flTextView').classList.remove('is-live');
    var errors = Object.keys(run.errors).filter(function(i) { return Number(i) <= lastIndex; });
    result = F.compute(lastIndex + 1, errors.length, run.elapsed, run.text.target);
    result.errorWords = errors.map(function(i) { return run.words[i].w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); });
    Array.prototype.forEach.call(document.querySelectorAll('.fl-word'), function(b) {
      if (Number(b.getAttribute('data-i')) > lastIndex) b.classList.add('is-unread');
      if (Number(b.getAttribute('data-i')) === lastIndex) b.classList.add('is-last');
    });
    $('flLastActions').hidden = true;
    $('flBanner').className = 'fl-banner';
    $('flBanner').textContent = 'Ölçüm tamamlandı.';
    renderResult();
  }

  function renderResult() {
    var r = result;
    var lv = r.level;
    var bar = r.target ? Math.min(100, r.targetRatio) : 0;
    $('flResultBody').innerHTML =
      '<div class="fl-metrics">' +
        '<div class="fl-metric fl-metric-main"><span>Doğru kelime/dk</span><b>' + r.wcpm + '</b></div>' +
        '<div class="fl-metric"><span>Doğruluk</span><b>%' + String(r.accuracy).replace('.', ',') + '</b></div>' +
        '<div class="fl-metric"><span>Süre</span><b>' + F.formatTime(r.seconds * 1000) + '</b></div>' +
        '<div class="fl-metric"><span>Okunan / hata</span><b>' + r.read + ' / ' + r.errors + '</b></div>' +
      '</div>' +
      '<div class="fl-level fl-level-' + lv.id + '"><b>' + esc(lv.name) + '</b><span>' + esc(lv.text) + '</span></div>' +
      (r.target ? '<div class="fl-target"><div class="fl-target-label"><span>Metnin hedef hızı ' + r.target + ' kelime/dk</span><b>%' + r.targetRatio + '</b></div><div class="fl-track"><span style="width:' + bar + '%"></span></div></div>' : '') +
      (r.seconds < 15 ? '<p class="fl-level fl-level-ogretim">Ölçüm 15 saniyeden kısa sürdü; dakikaya çevrilen sonuç güvenilir olmayabilir.</p>' : '') +
      (r.errorWords.length ? '<p class="fl-errwords"><b>Zorlandığı kelimeler:</b> ' + r.errorWords.map(esc).join(', ') + '</p>' : '<p class="fl-errwords">Hatasız okudu.</p>');
    $('flProsody').innerHTML = F.PROSODY.map(function(p) {
      return '<fieldset class="fl-pro"><legend>' + esc(p.name) + '</legend><div class="fl-pro-opts">' + p.levels.map(function(text, i) {
        return '<label title="' + esc(text) + '"><input type="radio" name="flPro_' + p.id + '" value="' + (i + 1) + '"><span>' + (i + 1) + '</span></label>';
      }).join('') + '</div><p class="fl-pro-desc" id="flProDesc_' + p.id + '">Seçim yapılmadı</p></fieldset>';
    }).join('') + '<p class="fl-pro-total" id="flProTotal"></p>';
    $('flNote').value = '';
    $('flSaveStatus').textContent = '';
    $('flSave').disabled = false;
    $('flResult').hidden = false;
    $('flResult').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function prosodyScores() {
    var out = {};
    F.PROSODY.forEach(function(p) {
      var c = document.querySelector('input[name="flPro_' + p.id + '"]:checked');
      if (c) out[p.id] = Number(c.value);
    });
    return out;
  }

  function save() {
    var scores = prosodyScores();
    var pt = F.prosodyTotal(scores);
    var rec = {
      id: 'o' + Date.now().toString(36),
      date: new Date().toISOString().slice(0, 16).replace('T', ' '),
      student: $('flStudent').value.trim() || 'Adsız öğrenci',
      className: $('flClass').value.trim(),
      title: run.text.title,
      textId: run.text.id,
      seconds: result.seconds, read: result.read, errors: result.errors, wcpm: result.wcpm, accuracy: result.accuracy,
      levelId: result.level.id, levelName: result.level.name, target: result.target,
      prosody: pt ? pt.total : null, prosodyScores: scores,
      errorWords: result.errorWords.slice(0, 40),
      note: $('flNote').value.trim()
    };
    var list = readAll(); list.push(rec);
    if (writeAll(list)) { $('flSaveStatus').textContent = 'Kaydedildi.'; $('flSave').disabled = true; }
    else $('flSaveStatus').textContent = 'Kaydedilemedi: tarayıcı depolaması dolu veya kapalı.';
    renderHistory();
  }

  // ---------- Geçmiş ----------
  function renderHistory() {
    var list = readAll();
    var names = Array.from(new Set(list.map(function(r) { return r.student; }))).sort(function(a, b) { return a.localeCompare(b, 'tr'); });
    var filter = $('flFilter');
    var current = filter.value;
    filter.innerHTML = '<option value="">Tüm öğrenciler</option>' + names.map(function(n) { return '<option' + (n === current ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
    $('flStudentList').innerHTML = names.map(function(n) { return '<option value="' + esc(n) + '">'; }).join('');
    var chosen = list.filter(function(r) { return !filter.value || r.student === filter.value; });
    var rows = chosen.slice().reverse();
    $('flCsv').disabled = !rows.length;
    if (!rows.length) { $('flHistoryBody').innerHTML = '<p class="fl-hint">Henüz kayıt yok.</p>'; return; }
    var tr = filter.value ? F.trend(chosen) : null;
    $('flHistoryBody').innerHTML = (tr ? '<p class="fl-trend">' + esc(filter.value) + ': ' + tr.count + ' ölçümde ' + tr.first + ' → ' + tr.last + ' doğru kelime/dk <b class="' + (tr.change >= 0 ? 'is-up' : 'is-down') + '">(' + (tr.change >= 0 ? '+' : '') + tr.change + ')</b></p>' : '') +
      '<div class="fl-table-wrap"><table class="fl-table"><thead><tr><th>Tarih</th><th>Öğrenci</th><th>Metin</th><th>D.K./dk</th><th>Doğruluk</th><th>Düzey</th><th>Prozodi</th><th><span class="sr-only">İşlem</span></th></tr></thead><tbody>' +
      rows.map(function(r) {
        return '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.student) + (r.className ? ' <small>' + esc(r.className) + '</small>' : '') + '</td><td>' + esc(r.title) + '</td><td><b>' + r.wcpm + '</b></td><td>%' + String(r.accuracy).replace('.', ',') + '</td>' +
          '<td><span class="fl-chip fl-level-' + esc(r.levelId) + '">' + esc(r.levelName) + '</span></td><td>' + (r.prosody == null ? '–' : r.prosody + '/16') + '</td>' +
          '<td><button type="button" class="fl-del" data-del="' + esc(r.id) + '" aria-label="' + esc(r.student + ' ' + r.date + ' ölçümünü sil') + '">Sil</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function downloadCsv() {
    var list = readAll().filter(function(r) { return !$('flFilter').value || r.student === $('flFilter').value; });
    var blob = new Blob([F.csv(list)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sesli-okuma-olcumleri.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function() { URL.revokeObjectURL(a.href); }, 2000);
  }

  function printStudent() {
    $('flPrintSheet').innerHTML = '<h1>' + esc(run.text.title) + '</h1><p>' + run.words.map(function(t) { return esc(t.w) + (t.br ? '</p><p>' : ' '); }).join('') + '</p>';
    document.body.classList.add('fl-printing-student');
    window.print();
    setTimeout(function() { document.body.classList.remove('fl-printing-student'); }, 500);
  }

  // ---------- Olaylar ----------
  $('flTabLib').addEventListener('click', function() { setTab('lib'); });
  $('flTabOwn').addEventListener('click', function() { setTab('own'); });
  $('flGrade').addEventListener('change', fillTexts);
  $('flText').addEventListener('change', updatePrepare);
  $('flOwnText').addEventListener('input', updatePrepare);
  $('flPrepare').addEventListener('click', prepare);
  $('flStart').addEventListener('click', start);
  $('flStop').addEventListener('click', function() { stop(false); });
  $('flAllRead').addEventListener('click', function() { if (run && run.phase === 'last') finish(run.words.length - 1); });
  $('flBack').addEventListener('click', function() {
    if (run && run.phase === 'reading' && !confirm('Ölçüm yarıda kalacak. Çıkılsın mı?')) return;
    if (run) clearInterval(run.timer);
    run = null; $('flRun').hidden = true; $('flResult').hidden = true; $('flSetup').hidden = false;
  });
  $('flPrintStudent').addEventListener('click', function() { if (run) printStudent(); });
  $('flTextView').addEventListener('click', function(ev) {
    var b = ev.target.closest('.fl-word');
    if (!b || !run) return;
    var i = Number(b.getAttribute('data-i'));
    if (run.phase === 'reading') {
      if (run.errors[i]) delete run.errors[i]; else run.errors[i] = true;
      b.classList.toggle('is-error', !!run.errors[i]);
      b.setAttribute('aria-pressed', String(!!run.errors[i]));
      $('flErrCount').textContent = Object.keys(run.errors).length;
    } else if (run.phase === 'last') {
      finish(i);
    }
  });
  $('flResult').addEventListener('change', function(ev) {
    var m = ev.target.name && ev.target.name.match(/^flPro_(.+)$/);
    if (!m) return;
    var p = F.PROSODY.filter(function(x) { return x.id === m[1]; })[0];
    $('flProDesc_' + p.id).textContent = p.levels[Number(ev.target.value) - 1];
    var t = F.prosodyTotal(prosodyScores());
    $('flProTotal').textContent = t ? 'Prozodi toplamı: ' + t.total + '/16 · ' + t.note : '';
    $('flSave').disabled = false; $('flSaveStatus').textContent = '';
  });
  $('flSave').addEventListener('click', save);
  $('flPrint').addEventListener('click', function() { window.print(); });
  $('flAgain').addEventListener('click', function() {
    run = null; result = null;
    $('flRun').hidden = true; $('flResult').hidden = true; $('flSetup').hidden = false;
    $('flStudent').value = ''; $('flStudent').focus();
  });
  $('flFilter').addEventListener('change', renderHistory);
  $('flCsv').addEventListener('click', downloadCsv);
  $('flHistoryBody').addEventListener('click', function(ev) {
    var b = ev.target.closest('[data-del]');
    if (!b || !confirm('Bu ölçüm silinsin mi?')) return;
    writeAll(readAll().filter(function(r) { return r.id !== b.getAttribute('data-del'); }));
    renderHistory();
  });
  window.addEventListener('beforeunload', function(ev) { if (run && run.phase === 'reading') { ev.preventDefault(); ev.returnValue = ''; } });

  renderHistory();
  loadTexts();
})();
