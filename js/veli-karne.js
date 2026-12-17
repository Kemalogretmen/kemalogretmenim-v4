/* Hesapsız veli karne görünümü: bağlantıdaki anahtar + PIN ile yalnızca izin verilen bilgileri gösterir. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const pct = v => num(v) ? '%' + (Math.round(v * 10) / 10).toString().replace('.', ',') : '-';
  const fmtDate = v => { const d = new Date(v); return v && Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
  const KEY = 'kemal-veli-karne-anahtar';
  const LABELS = { present: 'Geldi', late: 'Geç geldi', absent: 'Gelmedi', excused: 'İzinli', sick: 'Hasta' };

  function readToken() {
    const hash = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
    const fromHash = hash.get('t');
    if (fromHash && /^[a-f0-9]{32,128}$/i.test(fromHash)) {
      try { sessionStorage.setItem(KEY, fromHash); } catch { /* yok say */ }
      // Anahtarı adres çubuğundan ve tarayıcı geçmişinden kaldır.
      try { history.replaceState(null, '', window.location.pathname); } catch { /* yok say */ }
      return fromHash;
    }
    try { return sessionStorage.getItem(KEY) || ''; } catch { return ''; }
  }

  let client = null;
  function getClient() {
    if (client) return client;
    const config = window.kemalSiteStore?.getConfig?.();
    if (!config || !window.supabase?.createClient) throw new Error('Bağlantı kurulamadı. Lütfen daha sonra tekrar deneyin.');
    client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    return client;
  }

  function show(id) { ['vkPin', 'vkReport', 'vkError'].forEach(x => { $(x).hidden = x !== id; }); }
  function fail(message) { $('vkErrorText').textContent = message; show('vkError'); }

  function chart(exams) {
    const list = exams.filter(e => num(e.total?.percent)).slice().reverse();
    if (list.length < 2) return '';
    const w = 560, h = 160, l = 30, r = 12, t = 10, b = 26, iw = w - l - r, ih = h - t - b;
    const x = i => l + (iw * i) / (list.length - 1), y = v => t + ih - (Math.max(0, Math.min(100, v)) / 100) * ih;
    const line = key => list.map((e, i) => num(key(e)) ? `${i && num(key(list[i - 1])) ? 'L' : 'M'}${x(i).toFixed(1)},${y(key(e)).toFixed(1)}` : '').join(' ');
    return `<svg class="vk-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Sınav başarısının zaman içindeki değişimi">
      ${[0, 50, 100].map(v => `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e8ef"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#7a8494">${v}</text>`).join('')}
      <path d="${line(e => e.class_average)}" fill="none" stroke="#b9c2cf" stroke-width="2" stroke-dasharray="5 4"/>
      <path d="${line(e => e.total.percent)}" fill="none" stroke="#6c3ded" stroke-width="3"/>
      ${list.map((e, i) => `<circle cx="${x(i)}" cy="${y(e.total.percent)}" r="4" fill="#6c3ded"><title>${esc(e.name)}: ${pct(e.total.percent)}</title></circle>`).join('')}
    </svg><p class="vk-legend"><span class="me"></span>Öğrencimiz ${list.some(e => num(e.class_average)) ? '<span class="avg"></span>Sınıf ortalaması' : ''}</p>`;
  }

  function examCard(e) {
    const p = e.total?.percent;
    const counts = ['d', 'y', 'b'].every(k => num(e.total?.[k])) ? `<span>${e.total.d} doğru · ${e.total.y} yanlış · ${e.total.b} boş</span>` : '';
    const subjects = e.subjects ? Object.entries(e.subjects).map(([name, v]) => `<li><span>${esc(name)}</span><div class="vk-bar"><i style="width:${Math.max(0, Math.min(100, v.percent || 0))}%"></i></div><b>${pct(v.percent)}</b></li>`).join('') : '';
    return `<article class="vk-exam"><header><div><h3>${esc(e.name)}</h3><p>${esc(fmtDate(e.date))}</p></div><strong>${pct(p)}</strong></header>
      <div class="vk-meta">${counts}${num(e.class_average) ? `<span>Sınıf ortalaması ${pct(e.class_average)}</span>` : ''}${num(e.rank) ? `<span>Sınıf sırası ${e.rank} / ${e.participant_count}</span>` : ''}</div>
      ${subjects ? `<ul class="vk-subjects">${subjects}</ul>` : ''}</article>`;
  }

  function render(result) {
    const d = result.data || {};
    $('vkStudent').textContent = d.student_name || 'Öğrencimiz';
    $('vkSub').textContent = [d.class_name, d.teacher_name].filter(Boolean).join(' · ');
    $('vkExpiry').textContent = `Bu bağlantı ${fmtDate(result.expires_at)} tarihine kadar geçerlidir.`;
    const parts = [];
    if (d.comment) parts.push(`<section class="vk-section vk-comment"><h2>Öğretmenin görüşü</h2><p>${esc(d.comment).replace(/\n/g, '<br>')}</p></section>`);
    if (Array.isArray(d.exams)) {
      parts.push(`<section class="vk-section"><h2>Sınavlar</h2>${d.exams.length ? chart(d.exams) + d.exams.map(examCard).join('') : '<p class="vk-muted">Henüz paylaşılan sınav sonucu yok.</p>'}</section>`);
    }
    if (d.attendance) {
      const a = d.attendance, total = Object.values(a).reduce((s, v) => s + (Number(v) || 0), 0);
      const rate = total ? ((Number(a.present || 0) + Number(a.late || 0)) * 100) / total : null;
      parts.push(`<section class="vk-section"><h2>Devam durumu</h2>${total ? `<p class="vk-big">${pct(rate)} <small>devam oranı · ${total} günlük kayıt</small></p><div class="vk-chips">${Object.entries(LABELS).map(([k, l]) => `<span class="c-${k}">${l} <b>${Number(a[k] || 0)}</b></span>`).join('')}</div>` : '<p class="vk-muted">Henüz yoklama kaydı yok.</p>'}</section>`);
    }
    if (Array.isArray(d.books)) {
      parts.push(`<section class="vk-section"><h2>Kitap değerlendirmeleri</h2>${d.books.length ? `<ul class="vk-books">${d.books.map(b => `<li><span><b>${esc(b.name)}</b><small>${esc(fmtDate(b.date))}</small></span><strong>${pct(b.percent)}</strong></li>`).join('')}</ul>` : '<p class="vk-muted">Henüz kitap değerlendirmesi yok.</p>'}</section>`);
    }
    $('vkSections').innerHTML = parts.join('') || '<p class="vk-muted">Öğretmeniniz henüz paylaşılacak bir bilgi seçmedi.</p>';
    show('vkReport');
  }

  async function submit(event) {
    event.preventDefault();
    const token = readToken();
    const pin = $('vkPinInput').value.replace(/\D/g, '');
    const button = $('vkPinForm').querySelector('button');
    if (pin.length !== 4) { $('vkPinStatus').textContent = 'PIN 4 haneli olmalı.'; return; }
    button.disabled = true; $('vkPinStatus').textContent = 'Kontrol ediliyor…';
    try {
      const { data, error } = await getClient().rpc('agenda_family_access_view', { p_token: token, p_pin: pin });
      if (error) throw error;
      if (data?.ok) { $('vkPinInput').value = ''; render(data); return; }
      if (data?.error === 'pin') { $('vkPinStatus').textContent = `PIN hatalı. Kalan deneme: ${data.remaining}.`; $('vkPinInput').select(); return; }
      fail({ expired: 'Bu bağlantının süresi dolmuş. Yeni bağlantı için öğretmeninizle iletişime geçin.',
        locked: 'Çok sayıda hatalı PIN girildiği için bağlantı güvenlik amacıyla kilitlendi. Öğretmeninizden yeni bağlantı isteyin.' }[data?.error]
        || 'Bağlantı geçersiz veya iptal edilmiş. Öğretmeninizle iletişime geçin.');
    } catch (error) {
      const text = String(error?.message || '');
      $('vkPinStatus').textContent = /does not exist|schema cache|PGRST202/.test(text + error?.code) ? 'Bu özellik henüz kullanıma açılmadı.' : 'Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.';
    } finally { button.disabled = false; }
  }

  function init() {
    const token = readToken();
    if (!token) { fail('Bağlantı eksik. Öğretmeninizin gönderdiği bağlantıyı veya QR kodu kullanın.'); return; }
    show('vkPin');
    $('vkPinForm').addEventListener('submit', submit);
    $('vkPrint').addEventListener('click', () => window.print());
    $('vkLogout').addEventListener('click', () => { try { sessionStorage.removeItem(KEY); } catch { /* yok say */ } $('vkSections').innerHTML = ''; fail('Karne kapatıldı. Tekrar açmak için bağlantıyı yeniden kullanın.'); });
    $('vkPinInput').focus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
