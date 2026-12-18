/* Kemal Öğretmenim - Canlı yarışma motoru
 * Öğretmen ekranı (ogretmen/canli-yarisma.html) ile öğrenci ekranı (yarisma.html)
 * arasındaki mesajların biçimi, puanlama ve sıralama. Ağ ve ekran işi yoktur;
 * mesajlar Supabase Realtime yayın kanalından (veritabanına yazılmadan) geçer.
 * Öğrenci adları yalnızca yarışma süresince kanalda dolaşır, hiçbir yerde saklanmaz.
 */
(function(root) {
  'use strict';

  var QUESTION_MS = 20000;
  var MAX_PLAYERS = 60;
  var CODE_ALPHABET = '0123456789';

  function makeCode(rand) {
    var r = rand || Math.random;
    var code = '';
    for (var i = 0; i < 6; i += 1) code += CODE_ALPHABET.charAt(Math.floor(r() * 10));
    if (code.charAt(0) === '0') code = '1' + code.slice(1);
    return code;
  }

  function validCode(code) { return /^[1-9][0-9]{5}$/.test(String(code || '')); }

  function channelName(code) { return 'kemal-yarisma-' + code; }

  // Takma ad: en fazla 16 karakter, yalnızca harf, rakam, boşluk ve - . _
  function cleanName(name) {
    return String(name == null ? '' : name)
      .replace(/[^\p{L}\p{N} ._-]/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 16);
  }

  // Doğru cevap: 500 taban + kalan süreye göre en fazla 500 hız puanı. Yanlış/boş: 0.
  function score(correct, msUsed, msTotal) {
    if (!correct) return 0;
    var total = msTotal || QUESTION_MS;
    var used = Math.max(0, Math.min(total, Number(msUsed) || 0));
    return 500 + Math.round(500 * (1 - used / total));
  }

  function newGame(questions) {
    return { phase: 'lobby', index: -1, questions: questions || [], players: {}, answers: {}, startedAt: 0 };
  }

  function addPlayer(game, id, name) {
    var safeId = String(id || '').slice(0, 40);
    var safeName = cleanName(name);
    if (!safeId || !safeName) return { ok: false, reason: 'Ad gerekli.' };
    if (game.players[safeId]) { game.players[safeId].name = safeName; return { ok: true, player: game.players[safeId] }; }
    if (Object.keys(game.players).length >= MAX_PLAYERS) return { ok: false, reason: 'Yarışma dolu.' };
    var taken = Object.keys(game.players).some(function(k) { return game.players[k].name.toLocaleLowerCase('tr-TR') === safeName.toLocaleLowerCase('tr-TR'); });
    var finalName = safeName;
    if (taken) {
      var n = 2;
      while (Object.keys(game.players).some(function(k) { return game.players[k].name.toLocaleLowerCase('tr-TR') === (safeName + ' ' + n).toLocaleLowerCase('tr-TR'); })) n += 1;
      finalName = (safeName.slice(0, 13) + ' ' + n);
    }
    game.players[safeId] = { id: safeId, name: finalName, total: 0, streak: 0, last: 0 };
    return { ok: true, player: game.players[safeId] };
  }

  function startQuestion(game, now) {
    game.index += 1;
    if (game.index >= game.questions.length) { game.phase = 'end'; return null; }
    game.phase = 'question';
    game.startedAt = now != null ? now : Date.now();
    game.answers = {};
    return game.questions[game.index];
  }

  // Öğrenci cevabı; yalnızca soru açıkken, bir kez ve geçerli şıkla kabul edilir.
  function submitAnswer(game, id, index, choice, now) {
    if (game.phase !== 'question' || index !== game.index) return false;
    if (!game.players[id] || game.answers[id]) return false;
    var q = game.questions[game.index];
    var c = Number(choice);
    if (!(c >= 0 && c < q.options.length)) return false;
    var used = (now != null ? now : Date.now()) - game.startedAt;
    if (used > QUESTION_MS + 1500) return false;
    game.answers[id] = { choice: c, used: Math.max(0, used) };
    return true;
  }

  function allAnswered(game) {
    var ids = Object.keys(game.players);
    return ids.length > 0 && ids.every(function(id) { return game.answers[id]; });
  }

  // Soru kapanınca puanları işler; dağılım ve oyuncu başına sonuç döner.
  function reveal(game) {
    var q = game.questions[game.index];
    var counts = q.options.map(function() { return 0; });
    var results = {};
    Object.keys(game.players).forEach(function(id) {
      var p = game.players[id];
      var a = game.answers[id];
      var correct = !!a && a.choice === q.answer;
      if (a) counts[a.choice] += 1;
      var gained = a ? score(correct, a.used) : 0;
      p.total += gained;
      p.streak = correct ? p.streak + 1 : 0;
      p.last = gained;
      results[id] = { correct: correct, gained: gained, answered: !!a };
    });
    game.phase = 'reveal';
    return { counts: counts, answer: q.answer, results: results };
  }

  function leaderboard(game, limit) {
    return Object.keys(game.players).map(function(id) { return game.players[id]; })
      .sort(function(a, b) { return b.total - a.total || a.name.localeCompare(b.name, 'tr'); })
      .slice(0, limit || 1000)
      .map(function(p, i) { return { rank: i + 1, id: p.id, name: p.name, total: p.total, last: p.last, streak: p.streak }; });
  }

  function rankOf(game, id) {
    var list = leaderboard(game);
    for (var i = 0; i < list.length; i += 1) if (list[i].id === id) return { rank: list[i].rank, of: list.length, total: list[i].total };
    return null;
  }

  // Öğretmenin kanala yayınladığı durum (öğrenciye gidecek; doğru cevap yalnızca açıklamada).
  function publicState(game, extra) {
    var q = game.index >= 0 && game.index < game.questions.length ? game.questions[game.index] : null;
    var out = {
      phase: game.phase,
      index: game.index,
      total: game.questions.length,
      players: Object.keys(game.players).map(function(id) { return { id: id, name: game.players[id].name }; })
    };
    if (q && (game.phase === 'question' || game.phase === 'reveal')) {
      out.q = { text: q.q, options: q.options };
      out.endsAt = game.startedAt + QUESTION_MS;
    }
    if (extra) Object.keys(extra).forEach(function(k) { out[k] = extra[k]; });
    return out;
  }

  var api = {
    QUESTION_MS: QUESTION_MS,
    MAX_PLAYERS: MAX_PLAYERS,
    makeCode: makeCode,
    validCode: validCode,
    channelName: channelName,
    cleanName: cleanName,
    score: score,
    newGame: newGame,
    addPlayer: addPlayer,
    startQuestion: startQuestion,
    submitAnswer: submitAnswer,
    allAnswered: allAnswered,
    reveal: reveal,
    leaderboard: leaderboard,
    rankOf: rankOf,
    publicState: publicState
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.kemalLiveQuiz = api;
})(typeof window !== 'undefined' ? window : globalThis);
