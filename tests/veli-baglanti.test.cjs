const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sql = fs.readFileSync('supabase-ajanda-veli-baglanti-20261217.sql', 'utf8');

test('veli bağlantı geçişi ek niteliğinde, anahtarları yalnızca sahibi öğretmene gösterir ve yetkileri dar', () => {
  assert.doesNotMatch(sql, /\b(drop|truncate)\b/i, 'mevcut veriye dokunmaz');
  const deletes = sql.match(/delete\s+from\s+[\w.]+/gi) || [];
  assert.deepEqual([...new Set(deletes)], ['delete from public.agenda_family_access'], 'yalnızca öğretmenin kendi bağlantısını silme');
  assert.match(sql, /delete from public\.agenda_family_access x using public\.agenda_family_classes c\s+where x\.id = p_id and c\.id = x\.family_class_id and c\.teacher_id = auth\.uid\(\)/);
  assert.doesNotMatch(sql, /alter\s+table\s+public\.(agenda_family_links|agenda_family_reports|user_profiles|teacher_agenda_states)/i);
  assert.match(sql, /token_hash text not null unique/);
  assert.doesNotMatch(sql, /^\s*token text/m, 'düz anahtar tablo tanımında yok');
  const view = sql.slice(sql.indexOf('function public.agenda_family_access_view'), sql.indexOf('revoke all on function public.agenda_family_access_create'));
  assert.doesNotMatch(view, /token_plain|pin_plain/, 'görüntüleme fonksiyonu anahtar veya PIN döndürmez');
  assert.match(sql, /'token', case when x\.revoked_at is null then x\.token_plain end/, 'iptal edilen bağlantının anahtarı listelenmez');
  assert.match(sql, /set revoked_at = coalesce\(x\.revoked_at, now\(\)\), token_plain = null, pin_plain = null/, 'iptalde açık değerler silinir');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on table public\.agenda_family_access from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.agenda_family_access_view\(text, text\) to anon, authenticated;/);
  const anonGrants = sql.match(/grant execute[^;]*to anon[^;]*;/g) || [];
  assert.equal(anonGrants.length, 1, 'anon yalnızca görüntüleme fonksiyonunu çalıştırabilir');
  assert.match(sql, /failed_attempts \+ 1 >= 5/, '5 hatalı PIN sonrası kilit');
  assert.match(sql, /n >= 5/, 'küçük gruplarda ortalama ve sıra gizli');
  for (const secret of ['healthStatus', 'family', 'notes', 'meetings', 'photo']) {
    assert.doesNotMatch(sql, new RegExp(`'${secret}'`), `${secret} veliye dönmez`);
  }
});

test('veli karne sayfası anahtarı adres çubuğundan siler, dizine eklenmez ve PIN ister', () => {
  const html = fs.readFileSync('veli-karne.html', 'utf8');
  assert.match(html, /noindex/);
  assert.match(html, /name="referrer" content="no-referrer"/);
  const js = fs.readFileSync('js/veli-karne.js', 'utf8');
  assert.match(js, /history\.replaceState/);
  assert.match(js, /agenda_family_access_view/);
  assert.match(js, /persistSession: false/);
});

test('ajanda ve veli paneli yeni modülleri doğru sırayla yükler', () => {
  const agenda = fs.readFileSync('ogretmen-ajandasi/index.html', 'utf8');
  assert.ok(agenda.indexOf('qrcode-generator-1.4.4.js') > agenda.indexOf('src="app.js'));
  assert.ok(agenda.indexOf('veli-baglanti.js') > agenda.indexOf('qrcode-generator-1.4.4.js'));
  const panel = fs.readFileSync('veli-paneli.html', 'utf8');
  assert.ok(panel.indexOf('veli-qr-davet.js') > panel.indexOf('user-auth.js'));
  const redeem = fs.readFileSync('js/veli-qr-davet.js', 'utf8');
  assert.match(redeem, /agenda_family_access_redeem/);
  assert.match(redeem, /history\.replaceState/);
  const ui = fs.readFileSync('ogretmen-ajandasi/veli-baglanti.js', 'utf8');
  assert.match(ui, /veli-karne\.html#t=/, 'anahtar sunucuya gitmeyen # bölümünde taşınır');
  assert.match(ui, /veli-paneli\.html#davet=/);
});
