const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/koleksiyonlar.js');

const rec = (title, href, cols, extra) => Object.assign({ key: href, title, href, type: 'exam', grade: '3', subject: 'Matematik', meta: { saved: true, collections: cols } }, extra || {});

test('klasörler listelenir, ad farkı büyük-küçük harfe duyarsız', () => {
  const records = [rec('A', '/a', ['Kesirler ünitesi']), rec('B', '/b', ['kesirler ÜNİTESİ', 'Okuma']), rec('C', '/c', [])];
  const list = C.listCollections(records);
  assert.deepEqual(list.map(x => [x.name, x.count]), [['Kesirler ünitesi', 2], ['Okuma', 1]]);
  assert.equal(C.inCollection(records[1], 'Kesirler Ünitesi'), true);
  assert.deepEqual(C.toggle(['Okuma'], ' Yeni   klasör ', true), ['Okuma', 'Yeni klasör']);
  assert.deepEqual(C.toggle(['Okuma', 'Yeni'], 'okuma', false), ['Yeni']);
  assert.equal(C.normalizeName('x'.repeat(60)).length, 40);
});

test('paylaşım bağlantısı Türkçe karakterlerle gidip gelir, dış bağlantı ayıklanır', () => {
  const records = [rec('Çarpım testi', '/sinav_sitesi/index.html?examId=5', []), rec('Kötü', 'javascript:alert(1)', []), rec('Dış', 'https://ornek.com/x', []), rec('Tam adres', 'https://kemalogretmenim.com.tr/dokuman.html?id=3', [])];
  const payload = C.buildPayload('Kesirler ünitesi', records, 'Kemal Öğretmen');
  assert.equal(payload.i.length, 2);
  const url = C.shareUrl('https://kemalogretmenim.com.tr/', payload);
  assert.match(url, /^https:\/\/kemalogretmenim\.com\.tr\/koleksiyon\.html#k=[A-Za-z0-9_-]+$/);
  const back = C.decode(url.split('#k=')[1]);
  assert.equal(back.name, 'Kesirler ünitesi');
  assert.equal(back.author, 'Kemal Öğretmen');
  assert.deepEqual(back.items.map(i => i.h), ['/sinav_sitesi/index.html?examId=5', '/dokuman.html?id=3']);
  assert.equal(back.items[0].t, 'Çarpım testi');
});

test('bozuk ya da kurcalanmış veri reddedilir', () => {
  assert.equal(C.decode('bozuk!!'), null);
  const evil = Buffer.from(JSON.stringify({ v: 1, n: '<img>', i: [{ t: '<b>x</b>', h: '//evil.com' }, { t: 'ok', h: '/a' }] })).toString('base64url');
  const d = C.decode(evil);
  assert.deepEqual(d.items.map(i => i.h), ['/a']);
  assert.ok(!d.name.includes('<'));
});
