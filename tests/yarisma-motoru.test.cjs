const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Q = require('../js/yarisma-motoru.js');

const root = path.join(__dirname, '..');
const questions = [
  { q: '6 × 7', options: ['42', '36', '48', '49'], answer: 0 },
  { q: 'Kedi', options: ['Köpek', 'Pisi', 'Kuş', 'Balık'], answer: 1 }
];

test('kod 6 haneli, 0 ile başlamaz ve kanal adı koda bağlı', () => {
  for (let i = 0; i < 200; i += 1) assert.ok(Q.validCode(Q.makeCode()));
  assert.equal(Q.makeCode(() => 0), '100000');
  assert.equal(Q.validCode('012345'), false);
  assert.equal(Q.validCode('12345'), false);
  assert.equal(Q.channelName('123456'), 'kemal-yarisma-123456');
});

test('takma ad temizlenir, aynı ad numaralanır, sınır uygulanır', () => {
  assert.equal(Q.cleanName('  <b>Ayşe</b>   K. '), 'bAyşeb K.');
  assert.equal(Q.cleanName('ÇokUzunBirİsimDenemesi1'), 'ÇokUzunBirİsimDe');
  const g = Q.newGame(questions);
  assert.equal(Q.addPlayer(g, 'a', 'Ali').player.name, 'Ali');
  assert.equal(Q.addPlayer(g, 'b', 'ali').player.name, 'ali 2');
  assert.equal(Q.addPlayer(g, 'c', '').ok, false);
  assert.equal(Q.addPlayer(g, 'a', 'Ali').player.name, 'Ali', 'aynı oyuncu tekrar katılınca çoğalmaz');
  assert.equal(Object.keys(g.players).length, 2);
  for (let i = 0; i < Q.MAX_PLAYERS; i += 1) Q.addPlayer(g, 'x' + i, 'Oyuncu' + i);
  assert.equal(Object.keys(g.players).length, Q.MAX_PLAYERS);
});

test('cevap yalnızca açık soruda, bir kez ve süre içinde kabul edilir; hız puanı verilir', () => {
  const g = Q.newGame(questions);
  Q.addPlayer(g, 'a', 'Ali'); Q.addPlayer(g, 'b', 'Can'); Q.addPlayer(g, 'c', 'Ece');
  assert.equal(Q.submitAnswer(g, 'a', 0, 0, 1000), false, 'lobide cevap yok');
  Q.startQuestion(g, 1000);
  assert.equal(Q.submitAnswer(g, 'a', 0, 0, 3000), true);
  assert.equal(Q.submitAnswer(g, 'a', 0, 1, 3500), false, 'ikinci cevap yok sayılır');
  assert.equal(Q.submitAnswer(g, 'b', 0, 9, 3500), false, 'geçersiz şık');
  assert.equal(Q.submitAnswer(g, 'b', 1, 1, 3500), false, 'yanlış soru numarası');
  assert.equal(Q.submitAnswer(g, 'zz', 0, 0, 3500), false, 'katılmamış oyuncu');
  assert.equal(Q.submitAnswer(g, 'b', 0, 2, 6000), true);
  assert.equal(Q.allAnswered(g), false);
  assert.equal(Q.submitAnswer(g, 'c', 0, 0, 1000 + Q.QUESTION_MS + 2000), false, 'süre dolunca');
  const r = Q.reveal(g);
  assert.deepEqual(r.counts, [1, 0, 1, 0]);
  assert.equal(r.results.a.correct, true);
  assert.equal(r.results.a.gained, Q.score(true, 2000));
  assert.ok(r.results.a.gained > 500 && r.results.a.gained <= 1000);
  assert.equal(r.results.b.gained, 0);
  assert.equal(r.results.c.answered, false);
  assert.equal(g.phase, 'reveal');
  assert.equal(Q.score(true, 0), 1000);
  assert.equal(Q.score(true, Q.QUESTION_MS * 5), 500);
  assert.equal(Q.score(false, 0), 0);
});

test('sıralama puana göre, durum yayını soru sırasında doğru cevabı göstermez', () => {
  const g = Q.newGame(questions);
  Q.addPlayer(g, 'a', 'Ali'); Q.addPlayer(g, 'b', 'Can');
  Q.startQuestion(g, 0);
  const during = Q.publicState(g);
  assert.equal(during.phase, 'question');
  assert.deepEqual(during.q, { text: '6 × 7', options: ['42', '36', '48', '49'] });
  assert.equal('answer' in during.q, false);
  assert.equal(JSON.stringify(during).includes('"answer"'), false);
  Q.submitAnswer(g, 'b', 0, 0, 100);
  Q.submitAnswer(g, 'a', 0, 0, 9000);
  assert.equal(Q.allAnswered(g), true);
  Q.reveal(g);
  const board = Q.leaderboard(g);
  assert.deepEqual(board.map((p) => p.id), ['b', 'a']);
  assert.equal(Q.rankOf(g, 'a').rank, 2);
  assert.equal(Q.rankOf(g, 'a').of, 2);
  assert.equal(Q.startQuestion(g, 20000).q, 'Kedi');
  Q.reveal(g);
  assert.equal(Q.startQuestion(g, 40000), null);
  assert.equal(g.phase, 'end');
});

test('öğretmen ve öğrenci sayfaları gerekli dosyaları yükler, oluşturucuda düğme var', () => {
  const host = fs.readFileSync(path.join(root, 'ogretmen/canli-yarisma.html'), 'utf8');
  const student = fs.readFileSync(path.join(root, 'yarisma.html'), 'utf8');
  const creator = fs.readFileSync(path.join(root, 'ogretmen/etkinlik-olusturucu.html'), 'utf8');
  for (const src of ['/js/yarisma-motoru.js', '/js/yarisma-kanal.js', '/css/canli-yarisma.css']) {
    assert.ok(host.includes(src), 'öğretmen sayfası ' + src);
    assert.ok(student.includes(src), 'öğrenci sayfası ' + src);
  }
  assert.ok(host.includes('/js/canli-yarisma-ogretmen.js'));
  assert.ok(student.includes('/js/yarisma-ogrenci.js'));
  assert.ok(/noindex/.test(host) && /noindex/.test(student));
  assert.ok(creator.includes('id="actLive"'));
  const kanal = fs.readFileSync(path.join(root, 'js/yarisma-kanal.js'), 'utf8');
  assert.ok(kanal.includes('/js/vendor/supabase-2.118.0.min.js'));
  assert.ok(fs.existsSync(path.join(root, 'js/vendor/supabase-2.118.0.min.js')));
  assert.ok(!/\.from\(|\.rpc\(/.test(kanal), 'yarışma veritabanına yazmaz');
});
