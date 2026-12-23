/* Hesapsız veli karne görünümü: bağlantıdaki anahtar + PIN ile yalnızca izin verilen bilgileri gösterir. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const fmtDate = v => { const d = new Date(v); return v && Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
  const KEY = 'kemal-veli-karne-anahtar';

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

  /* ---------- Ziyaret sayımı: açılış, cihaz ve okuma süresi (kişisel bilgi yok) ---------- */
  const randomKey = () => {
    try { if (window.crypto?.randomUUID) return window.crypto.randomUUID(); } catch { /* yok say */ }
    const bytes = new Uint8Array(16);
    try { window.crypto.getRandomValues(bytes); } catch { for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256); }
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  };
  function deviceKey() {
    const name = 'kemal-veli-cihaz';
    try {
      let key = localStorage.getItem(name);
      if (!key || !/^[a-f0-9-]{16,64}$/.test(key)) { key = randomKey(); localStorage.setItem(name, key); }
      return key;
    } catch { return null; }
  }
  const visit = { key: randomKey(), token: '', since: 0, timer: 0 };
  function sendTime(final) {
    if (!visit.token || !visit.since) return;
    const now = Date.now();
    const seconds = Math.round((now - visit.since) / 1000);
    visit.since = document.visibilityState === 'visible' && !final ? now : 0;
    if (seconds < 1) return;
    const body = { p_token: visit.token, p_visit: visit.key, p_seconds: Math.min(seconds, 90) };
    try {
      const config = window.kemalSiteStore?.getConfig?.();
      if (final && config?.supabaseUrl && window.fetch) {
        // Sayfa kapanırken de gitsin diye keepalive.
        window.fetch(`${config.supabaseUrl}/rest/v1/rpc/agenda_family_access_ping`, { method: 'POST', keepalive: true,
          headers: { apikey: config.supabaseAnonKey, Authorization: `Bearer ${config.supabaseAnonKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body) }).catch(() => {});
      } else {
        getClient().rpc('agenda_family_access_ping', body).then(() => {}, () => {});
      }
    } catch { /* sayım isteğe bağlı */ }
  }
  function startVisit(token) {
    visit.token = token;
    visit.since = document.visibilityState === 'visible' ? Date.now() : 0;
    clearInterval(visit.timer);
    visit.timer = setInterval(() => { if (document.visibilityState === 'visible') sendTime(false); }, 30000);
  }
  function stopVisit() { sendTime(true); clearInterval(visit.timer); visit.token = ''; }
  document.addEventListener('visibilitychange', () => {
    if (!visit.token) return;
    if (document.visibilityState === 'hidden') sendTime(true);
    else visit.since = Date.now();
  });
  window.addEventListener('pagehide', () => { if (visit.token) sendTime(true); });

  function show(id) { ['vkPin', 'vkReport', 'vkError'].forEach(x => { $(x).hidden = x !== id; }); }
  function fail(message) { $('vkErrorText').textContent = message; show('vkError'); }

  /* ---------- Grafikler (SVG) ---------- */
  const A = () => window.KemalVeliAnaliz;
  const fmt1 = v => num(v) ? String(Math.round(v * 10) / 10).replace('.', ',') : '-';
  const signed = v => num(v) ? (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt1(Math.abs(v)) : '-';
  const shortDate = v => { const d = new Date(v); return v && Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : ''; };
  const levelBadge = l => l ? `<span class="vk-level lv-${l.key}">${l.label}</span>` : '';

  function gauge(value, lvl) {
    const r = 70, cx = 90, cy = 86, pt = p => { const a = Math.PI * (1 - Math.max(0, Math.min(100, p)) / 100); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    const arc = (a, b) => { const [x1, y1] = pt(a), [x2, y2] = pt(b); return `M${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)}`; };
    const bands = [[0, 49.5, 'g-d'], [50, 69.5, 'g-c'], [70, 84.5, 'g-b'], [85, 100, 'g-a']];
    const [nx, ny] = pt(num(value) ? value : 0);
    return `<svg class="vk-gauge" viewBox="0 0 180 108" role="img" aria-label="Genel başarı ortalaması yüzde ${fmt1(value)}, düzey ${lvl?.label || ''}">
      ${bands.map(([a, b, c]) => `<path d="${arc(a, b)}" class="${c}" stroke-width="12" fill="none" stroke-linecap="butt"/>`).join('')}
      ${num(value) ? `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="8" class="g-knob"/>` : ''}
      <text x="${cx}" y="${cy - 2}" text-anchor="middle" class="g-val">%${fmt1(value)}</text>
      <text x="${cx}" y="${cy + 15}" text-anchor="middle" class="g-lbl">${lvl ? lvl.label : ''}</text></svg>`;
  }

  function trendChart(list, slopeValue) {
    if (list.length < 2) return '';
    // Dar ekranda yazılar küçülmesin diye çizim alanını ekran genişliğine göre seç.
    const w = Math.round(Math.max(330, Math.min(640, (window.innerWidth || 640) - 70))), h = w < 500 ? 210 : 230, l = 34, r = 16, t = 18, b = 34, iw = w - l - r, ih = h - t - b;
    const x = i => l + (iw * i) / (list.length - 1), y = v => t + ih - (Math.max(0, Math.min(100, v)) / 100) * ih;
    const path = key => list.map((e, i) => num(key(e)) ? `${i && num(key(list[i - 1])) ? 'L' : 'M'}${x(i).toFixed(1)},${y(key(e)).toFixed(1)}` : '').join(' ');
    const me = path(e => e.total.percent);
    const area = `${me} L${x(list.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
    const hasAvg = list.some(e => num(e.class_average));
    const scores = list.map(e => e.total.percent);
    const m = scores.reduce((a, c) => a + c, 0) / scores.length, mid = (list.length - 1) / 2;
    const reg = num(slopeValue) && list.length >= 3 ? `<path d="M${x(0)},${y(m - slopeValue * mid).toFixed(1)} L${x(list.length - 1)},${y(m + slopeValue * mid).toFixed(1)}" class="c-reg"/>` : '';
    const bestIndex = scores.indexOf(Math.max(...scores));
    const labelled = new Set([list.length - 1, bestIndex]);
    const step = Math.ceil(list.length / 8);
    return `<figure class="vk-fig"><svg class="vk-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Sınav başarısının zaman içindeki değişimi">
      <defs><linearGradient id="vkArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="c-area-top"/><stop offset="1" class="c-area-bottom"/></linearGradient></defs>
      ${[0, 25, 50, 75, 100].map(v => `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" class="c-grid"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end" class="c-axis">${v}</text>`).join('')}
      <path d="${area}" fill="url(#vkArea)"/>
      ${hasAvg ? `<path d="${path(e => e.class_average)}" class="c-avg"/>` : ''}
      ${reg}
      <path d="${me}" class="c-me"/>
      ${list.map((e, i) => `<g class="c-pt"><circle cx="${x(i)}" cy="${y(e.total.percent)}" r="5"/>
        ${labelled.has(i) ? `<text x="${x(i)}" y="${y(e.total.percent) - 11}" text-anchor="middle" class="c-val">%${fmt1(e.total.percent)}</text>` : ''}
        <circle cx="${x(i)}" cy="${y(e.total.percent)}" r="14" class="c-hit"><title>${esc(e.name)} (${esc(shortDate(e.date))}): %${fmt1(e.total.percent)}${num(e.class_average) ? ' · Sınıf ort. %' + fmt1(e.class_average) : ''}</title></circle></g>`).join('')}
      ${list.map((e, i) => (i % step === 0 || i === list.length - 1) ? `<text x="${x(i)}" y="${h - 10}" text-anchor="${i === 0 ? 'start' : i === list.length - 1 ? 'end' : 'middle'}" class="c-axis">${esc(shortDate(e.date))}</text>` : '').join('')}
    </svg><figcaption class="vk-legend"><span><i class="lg-me"></i>Öğrencimiz</span>${hasAvg ? '<span><i class="lg-avg"></i>Sınıf ortalaması</span>' : ''}${reg ? '<span><i class="lg-reg"></i>Eğilim çizgisi</span>' : ''}</figcaption></figure>`;
  }

  function radar(list) {
    if (list.length < 3) return '';
    const items = list.slice(0, 8), n = items.length, cx = 160, cy = 130, R = 92;
    const pt = (i, v) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; const rr = R * Math.max(0, Math.min(100, v)) / 100; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; };
    const poly = key => items.map((s, i) => pt(i, num(key(s)) ? key(s) : 0).map(v => v.toFixed(1)).join(',')).join(' ');
    const hasClass = items.some(s => num(s.classMean));
    return `<figure class="vk-fig vk-radar-fig"><svg class="vk-radar" viewBox="0 0 320 262" role="img" aria-label="Derslere göre başarı profili">
      ${[25, 50, 75, 100].map(v => `<polygon points="${items.map((_, i) => pt(i, v).join(',')).join(' ')}" class="r-grid"/>`).join('')}
      ${items.map((s, i) => { const [x2, y2] = pt(i, 100); const [lx, ly] = pt(i, 122); return `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" class="r-grid"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end'}" class="r-lbl">${esc(s.name.length > 16 ? s.name.slice(0, 15) + '…' : s.name)}</text>`; }).join('')}
      ${hasClass ? `<polygon points="${poly(s => s.classMean)}" class="r-avg"/>` : ''}
      <polygon points="${poly(s => s.mean)}" class="r-me"/>
      ${items.map((s, i) => { const [px, py] = pt(i, s.mean); return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" class="r-dot"><title>${esc(s.name)}: %${fmt1(s.mean)}${num(s.classMean) ? ' · Sınıf ort. %' + fmt1(s.classMean) : ''}</title></circle>`; }).join('')}
    </svg><figcaption class="vk-legend"><span><i class="lg-me"></i>Öğrencimiz</span>${hasClass ? '<span><i class="lg-avg"></i>Sınıf ortalaması</span>' : ''}</figcaption></figure>`;
  }

  function spark(points) {
    if (points.length < 2) return '<span class="vk-spark-empty">—</span>';
    const w = 72, h = 24, x = i => 2 + (w - 4) * i / (points.length - 1), y = v => h - 2 - (h - 4) * Math.max(0, Math.min(100, v)) / 100;
    return `<svg class="vk-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')}"/><circle cx="${x(points.length - 1)}" cy="${y(points.at(-1).value)}" r="2.5"/></svg>`;
  }

  function subjectTable(list) {
    const hasClass = list.some(s => num(s.classMean));
    return `<div class="vk-table-wrap"><table class="vk-table"><thead><tr><th scope="col">Ders</th><th scope="col">Ortalama</th><th scope="col" class="hide-s">Son sınav</th>${hasClass ? '<th scope="col">Sınıfa göre</th>' : ''}<th scope="col" class="hide-s">Gelişim</th><th scope="col">Düzey</th></tr></thead><tbody>
      ${list.map(s => `<tr><th scope="row">${esc(s.name)}</th>
        <td><div class="vk-cellbar"><div class="vk-bar"><i style="width:${Math.max(0, Math.min(100, s.mean))}%"></i>${num(s.classMean) ? `<b class="vk-tick" style="left:${Math.max(0, Math.min(100, s.classMean))}%" title="Sınıf ortalaması %${fmt1(s.classMean)}"></b>` : ''}</div><span>%${fmt1(s.mean)}</span></div></td>
        <td class="hide-s">%${fmt1(s.last)}</td>
        ${hasClass ? `<td class="${num(s.vsClass) ? (s.vsClass >= 0 ? 'pos' : 'neg') : ''}">${num(s.vsClass) ? signed(s.vsClass) + ' puan' : '-'}</td>` : ''}
        <td class="hide-s">${spark(s.points)}</td><td>${levelBadge(s.level)}</td></tr>`).join('')}
    </tbody></table></div>${hasClass ? '<p class="vk-note">Çubuktaki ince çizgi o dersin sınıf ortalamasını gösterir.</p>' : ''}`;
  }

  function answerChart(ans) {
    const rows = ans.exams.slice(-8);
    return `<div class="vk-answers">
      <div class="vk-ans-total"><div class="vk-stack big" role="img" aria-label="Toplam ${ans.d} doğru, ${ans.y} yanlış, ${ans.b} boş">
        <i class="s-d" style="flex:${ans.d}"></i><i class="s-y" style="flex:${ans.y}"></i><i class="s-b" style="flex:${ans.b}"></i></div>
        <div class="vk-ans-kpis"><span><b>%${fmt1(ans.accuracy)}</b> doğruluk<small>cevapladığı sorularda</small></span><span><b>%${fmt1(ans.blankRate)}</b> boş bırakma</span><span><b>${ans.total}</b> soru</span></div></div>
      <ul class="vk-ans-list">${rows.map(r => { const t = r.d + r.y + r.b || 1; return `<li><span>${esc(r.name)}</span><div class="vk-stack" title="${r.d} doğru · ${r.y} yanlış · ${r.b} boş"><i class="s-d" style="width:${r.d / t * 100}%"></i><i class="s-y" style="width:${r.y / t * 100}%"></i><i class="s-b" style="width:${r.b / t * 100}%"></i></div><small>${r.d}D · ${r.y}Y · ${r.b}B</small></li>`; }).join('')}</ul>
      <p class="vk-legend"><span><i class="lg-d"></i>Doğru</span><span><i class="lg-y"></i>Yanlış</span><span><i class="lg-b"></i>Boş</span></p></div>`;
  }

  function donut(att) {
    const parts = [['present', 'Geldi'], ['late', 'Geç geldi'], ['excused', 'İzinli'], ['sick', 'Hasta'], ['absent', 'Gelmedi']].map(([k, l]) => [k, l, att.counts[k]]).filter(p => p[2] > 0);
    const R = 42, C = 2 * Math.PI * R; let off = 0;
    const arcs = parts.map(([k, l, v]) => { const len = (v / att.total) * C; const seg = `<circle r="${R}" cx="60" cy="60" class="d-${k}" stroke-dasharray="${Math.max(0, len - 2).toFixed(2)} ${(C - Math.max(0, len - 2)).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"><title>${l}: ${v} gün</title></circle>`; off += len; return seg; }).join('');
    return `<div class="vk-att"><svg class="vk-donut" viewBox="0 0 120 120" role="img" aria-label="Devam oranı yüzde ${fmt1(att.rate)}"><g transform="rotate(-90 60 60)">${arcs}</g><text x="60" y="58" text-anchor="middle" class="d-val">%${fmt1(att.rate)}</text><text x="60" y="74" text-anchor="middle" class="d-lbl">devam</text></svg>
      <ul class="vk-att-list">${parts.map(([k, l, v]) => `<li><i class="d-${k}"></i>${l}<b>${v} gün</b></li>`).join('')}<li class="tot">Toplam kayıt<b>${att.total} gün</b></li></ul></div>`;
  }

  function examCard(e, open) {
    const p = e.total?.percent;
    const counts = ['d', 'y', 'b'].every(k => num(e.total?.[k])) ? `<span>${e.total.d} doğru · ${e.total.y} yanlış · ${e.total.b} boş</span>` : '';
    const top = num(e.rank) && num(e.participant_count) && e.participant_count ? Math.max(1, Math.round(e.rank / e.participant_count * 100)) : null;
    const subjects = e.subjects ? Object.entries(e.subjects).filter(([, v]) => num(v?.percent)).map(([name, v]) => `<li><span>${esc(name)}</span><div class="vk-bar"><i style="width:${Math.max(0, Math.min(100, v.percent))}%"></i>${num(v.class_average) ? `<b class="vk-tick" style="left:${Math.max(0, Math.min(100, v.class_average))}%" title="Sınıf ortalaması %${fmt1(v.class_average)}"></b>` : ''}</div><b>%${fmt1(v.percent)}</b></li>`).join('') : '';
    const diff = num(e.class_average) && num(p) ? p - e.class_average : null;
    return `<details class="vk-exam"${open ? ' open' : ''}><summary><div><h3>${esc(e.name)}</h3><p>${esc(fmtDate(e.date))}${A().CATEGORY_NAMES[e.category] ? ` · ${esc(A().CATEGORY_NAMES[e.category].replace(/^./, c => c.toLocaleUpperCase('tr')))}` : ''}</p></div>
      <div class="vk-exam-score">${num(diff) ? `<small class="${diff >= 0 ? 'pos' : 'neg'}">sınıf ort. ${signed(diff)}</small>` : ''}<strong>%${fmt1(p)}</strong>${levelBadge(A().level(p))}</div></summary>
      <div class="vk-meta">${counts}${num(e.class_average) ? `<span>Sınıf ortalaması %${fmt1(e.class_average)}</span>` : ''}${num(e.rank) ? `<span>Sınıf sırası ${e.rank} / ${e.participant_count}${top ? ` · ilk %${top}` : ''}</span>` : ''}</div>
      ${subjects ? `<ul class="vk-subjects">${subjects}</ul>` : ''}</details>`;
  }

  function kpi(label, value, sub, extra = '') { return `<div class="vk-kpi"><span>${label}</span><strong>${value}</strong>${sub ? `<small>${sub}</small>` : ''}${extra}</div>`; }

  /* ---------- Kişisel dönüt kartları ---------- */
  const ICON = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.6l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-6.5 8 6.5v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>',
    target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.6"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2L5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z"/></svg>'
  };
  function feedbackSection(F, teacher) {
    if (!F) return '';
    const st = F.student, pa = F.parent;
    const sign = esc(teacher || 'Sınıf öğretmeni');
    return `<section class="vk-section vk-feedback" aria-labelledby="vkFeedbackTitle"><h2 id="vkFeedbackTitle">Kişisel dönüt</h2>
      <p class="vk-muted vk-feedback-lead">Sonuçlara göre öğrenciye ve veliye ayrı ayrı hazırlanan değerlendirme ve öneriler.</p>
      <div class="vk-feedback-grid">
        <article class="vk-fb vk-fb-student lv-edge-${F.level.key}">
          <header><span class="vk-fb-icon">${ICON.star}</span><div><small>Öğrenciye</small><h3>${esc(st.greeting)}</h3></div></header>
          ${st.paragraphs.map(t => `<p>${esc(t)}</p>`).join('')}
          <div class="vk-fb-goal"><span>${ICON.target}</span><p><b>Hedefin:</b> ${esc(st.goal)}</p></div>
          <p class="vk-fb-close">${esc(st.closing)}</p>
          <footer>${sign}</footer>
        </article>
        <article class="vk-fb vk-fb-parent">
          <header><span class="vk-fb-icon">${ICON.home}</span><div><small>Veliye</small><h3>${esc(pa.greeting)}</h3></div></header>
          ${pa.paragraphs.map((t, i) => `<p>${i === 1 ? '<b>Yaklaşım:</b> ' : ''}${esc(t)}</p>`).join('')}
          <h4>Önerilen çalışma düzeni</h4>
          <ul class="vk-fb-plan">${pa.plan.map(t => `<li><span>${ICON.check}</span>${esc(t)}</li>`).join('')}</ul>
          <p class="vk-fb-close">${esc(pa.closing)}</p>
          <footer>Saygılarımla, ${sign}</footer>
        </article>
      </div></section>`;
  }

  // Ajandadaki öğrenci fotoğrafı (yalnızca güvenli resim verisi; kırpma ayarları ajandadaki gibi).
  const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  function renderPhoto(d) {
    const box = $('vkPhoto');
    if (!box) return;
    box.replaceChildren();
    box.hidden = true;
    if (typeof d.photo !== 'string' || !PHOTO_RE.test(d.photo)) return;
    const st = d.photo_style || {};
    const pos = v => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 50; };
    const img = document.createElement('img');
    img.src = d.photo;
    img.alt = d.student_name ? `${d.student_name} fotoğrafı` : 'Öğrenci fotoğrafı';
    img.decoding = 'async';
    img.style.objectFit = ['cover', 'contain', 'fill', 'none', 'scale-down'].includes(st.fit) ? st.fit : 'contain';
    img.style.objectPosition = `${pos(st.x)}% ${pos(st.y)}%`;
    box.appendChild(img);
    box.hidden = false;
  }

  function render(result) {
    const d = result.data || {};
    const R = A().analyse(d);
    const s = R.sum;
    const allExams = A().chrono(d.exams);
    $('vkStudent').textContent = d.student_name || 'Öğrencimiz';
    renderPhoto(d);
    $('vkSub').textContent = [d.class_name, d.teacher_name].filter(Boolean).join(' · ');
    $('vkDate').textContent = `Rapor tarihi: ${fmtDate(d.generated_at || new Date().toISOString())}${allExams.length ? ` · ${allExams.length} sınav (${shortDate(allExams[0].date)} – ${shortDate(allExams.at(-1).date)})` : ''}`;
    $('vkExpiry').textContent = `Bu bağlantı ${fmtDate(result.expires_at)} tarihine kadar geçerlidir.`;
    const parts = [];
    const exams = Array.isArray(d.exams) ? A().chrono(d.exams) : null;

    // 1) Özet panosu
    const kpis = [];
    if (exams && s.count) {
      kpis.push(kpi('Genel ortalama', `%${fmt1(s.mean)}`, R.trendLabel ? `${s.count} ${esc(R.trendLabel)} ortalaması` : `${s.count} sınavın ortalaması`, levelBadge(R.level)));
      kpis.push(kpi('Son sınav', `%${fmt1(s.last)}`, num(s.delta) ? (Math.abs(s.delta) < 0.05 ? 'önceki sınavla aynı' : `<em class="${s.delta > 0 ? 'pos' : 'neg'}">${s.delta > 0 ? '▲' : '▼'} ${fmt1(Math.abs(s.delta))} puan</em> öncekine göre`) : esc(s.lastName)));
      if (num(s.vsClass)) kpis.push(kpi('Sınıf ortalamasına göre', `${signed(s.vsClass)}`, 'puan (sınav ortalaması)'));
      else if (num(s.topPercent)) kpis.push(kpi('Sınıf içindeki yeri', `İlk %${s.topPercent}`, 'son sınava göre'));
    }
    if (R.attendance && R.attendance.total) kpis.push(kpi('Devam oranı', `%${fmt1(R.attendance.rate)}`, `${R.attendance.total} günlük kayıt`));
    if (R.books && R.books.length) kpis.push(kpi('Kitap değerlendirmesi', String(R.books.length), num(R.bookMean) ? `ortalama %${fmt1(R.bookMean)}` : ''));
    if (kpis.length) parts.push(`<section class="vk-kpis" aria-label="Özet">${kpis.join('')}</section>`);

    // 2) Genel değerlendirme: gösterge + öne çıkanlar
    if (exams && s.count) {
      parts.push(`<section class="vk-section vk-overview"><div class="vk-overview-gauge">${gauge(s.mean, R.level)}<p class="vk-note">Düzey ölçeği: Geliştirilmeli (0–49) · Orta (50–69) · İyi (70–84) · Çok iyi (85–100)</p></div>
        <div><h2>Öne çıkanlar</h2>${R.insights.length ? `<ul class="vk-insights">${R.insights.map(i => `<li class="t-${i.tone}"><span aria-hidden="true">${i.tone === 'good' ? '✓' : i.tone === 'warn' ? '!' : 'i'}</span>${esc(i.text)}</li>`).join('')}</ul>` : '<p class="vk-muted">Değerlendirme için daha fazla sınav sonucu gerekiyor.</p>'}</div></section>`);
    }
    if (d.comment) parts.push(`<section class="vk-section vk-comment"><h2>Öğretmenin görüşü</h2><blockquote><p>${esc(d.comment).replace(/\n/g, '<br>')}</p><footer>${esc(d.teacher_name || 'Sınıf öğretmeni')}</footer></blockquote></section>`);

    // 3) Gelişim grafiği
    if (exams) {
      if (!exams.length) parts.push('<section class="vk-section"><h2>Sınav sonuçları</h2><p class="vk-muted">Henüz paylaşılan sınav sonucu yok.</p></section>');
      else {
        const stats = [s.best ? `<span>En yüksek <b>%${fmt1(s.best.total.percent)}</b><small>${esc(s.best.name)}</small></span>` : '', s.worst && s.count > 1 ? `<span>En düşük <b>%${fmt1(s.worst.total.percent)}</b><small>${esc(s.worst.name)}</small></span>` : '',
          s.consistency ? `<span>İstikrar <b>${s.consistency}</b><small>standart sapma ${fmt1(s.stdev)}</small></span>` : '', num(s.slope) && s.count >= 3 ? `<span>Eğilim <b class="${s.slope >= 0 ? 'pos' : 'neg'}">${signed(s.slope)}</b><small>puan / sınav</small></span>` : ''].join('');
        if (R.trendExams.length >= 2) parts.push(`<section class="vk-section"><h2>Başarı gelişimi</h2>${R.trendLabel ? `<p class="vk-muted vk-trend-note">Grafik ve özet yalnızca ${esc(R.trendLabel)} sonuçlarından hazırlandı; farklı türdeki sınavlar aşağıdaki ayrıntılarda ayrıca yer alır.</p>` : ''}${trendChart(R.trendExams, s.slope)}<div class="vk-stats">${stats}</div></section>`);
      }
    }
    // 4) Ders analizi
    if (R.subjects.length) {
      parts.push(`<section class="vk-section"><h2>Derslere göre analiz</h2><div class="vk-subject-grid${R.subjects.length >= 3 ? '' : ' single'}">${radar(R.subjects)}${subjectTable(R.subjects)}</div></section>`);
      if (R.split.strong.length || R.split.growth.length) {
        parts.push(`<section class="vk-section vk-split"><div class="vk-split-col good"><h3>Güçlü yönleri</h3>${R.split.strong.length ? `<ul>${R.split.strong.map(x => `<li><b>${esc(x.name)}</b><span>%${fmt1(x.mean)}${num(x.vsClass) ? ` · sınıfa göre ${signed(x.vsClass)}` : ''}</span></li>`).join('')}</ul>` : '<p class="vk-muted">Dersler arasında belirgin bir fark yok.</p>'}</div>
          <div class="vk-split-col grow"><h3>Desteklenecek alanlar</h3>${R.split.growth.length ? `<ul>${R.split.growth.map(x => `<li><b>${esc(x.name)}</b><span>%${fmt1(x.mean)}${num(x.vsClass) ? ` · sınıfa göre ${signed(x.vsClass)}` : ''}</span></li>`).join('')}</ul>` : '<p class="vk-muted">Belirgin bir eksik alan görünmüyor. Böyle devam!</p>'}</div>
          ${R.tips.length ? `<div class="vk-tips"><h3>Evde nasıl destek olabilirsiniz?</h3><ul>${R.tips.map(t => `<li><b>${esc(t.subject)}:</b> ${esc(t.text)}</li>`).join('')}</ul></div>` : ''}</section>`);
      }
    }
    // 5) Cevap analizi
    if (R.answers) parts.push(`<section class="vk-section"><h2>Cevap analizi</h2>${answerChart(R.answers)}</section>`);
    // 6) Sınav ayrıntıları
    if (exams && exams.length) parts.push(`<section class="vk-section"><h2>Sınav ayrıntıları</h2>${exams.slice().reverse().map((e, i) => examCard(e, i === 0)).join('')}</section>`);
    // 7) Devam
    if (R.attendance) parts.push(`<section class="vk-section"><h2>Devam durumu</h2>${R.attendance.total ? donut(R.attendance) : '<p class="vk-muted">Henüz yoklama kaydı yok.</p>'}</section>`);
    // 8) Kitaplar
    if (R.books) {
      parts.push(`<section class="vk-section"><h2>Kitap değerlendirmeleri</h2>${R.books.length ? `<ul class="vk-books">${R.books.map(b => `<li><span><b>${esc(b.name)}</b><small>${esc(fmtDate(b.date))}</small></span><div class="vk-bar"><i style="width:${Math.max(0, Math.min(100, b.percent || 0))}%"></i></div><strong>%${fmt1(b.percent)}</strong></li>`).join('')}</ul>` : '<p class="vk-muted">Henüz kitap değerlendirmesi yok.</p>'}</section>`);
    }
    // 9) Kişisel dönüt (öğrenciye ve veliye)
    if (exams && s.count) parts.push(feedbackSection(A().feedback(R, d.student_name), d.teacher_name));
    if (parts.length) parts.push(`<details class="vk-section vk-method"><summary>Bu rapor nasıl hazırlandı?</summary><ul>
      <li>Başarı yüzdesi, sınavdaki doğru cevapların toplam soruya oranıdır.</li>
      <li>Sınıf ortalaması ve sıra bilgisi yalnızca en az 5 öğrencinin katıldığı sınavlarda gösterilir; böylece tek tek öğrencilerin sonuçları anlaşılamaz.</li>
      <li>Eğilim, sınav sonuçlarına uydurulan doğrunun eğimidir: sınav başına ortalama puan değişimini gösterir.</li>
      <li>İstikrar, sonuçların standart sapmasına göre belirlenir (6 ve altı çok istikrarlı, 12'ye kadar istikrarlı).</li>
      <li>Kişisel dönüt mesajları; ortalama, eğilim, ders bazında sonuçlar, cevap alışkanlıkları ve devam bilgilerine göre otomatik hazırlanır. Öğretmeninizin kendi görüşü ayrıca yukarıda yer alır.</li>
      <li>Rapor, öğretmeninizin ajandasındaki güncel verilerden her açılışta yeniden hesaplanır.</li></ul></details>`);
    $('vkSections').innerHTML = parts.join('') || '<p class="vk-muted vk-section">Öğretmeniniz henüz paylaşılacak bir bilgi seçmedi.</p>';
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
      const { data, error } = await getClient().rpc('agenda_family_access_view', { p_token: token, p_pin: pin, p_visit: visit.key, p_device: deviceKey() });
      if (error) throw error;
      if (data?.ok) { $('vkPinInput').value = ''; render(data); startVisit(token); return; }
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
    $('vkLogout').addEventListener('click', () => { stopVisit(); try { sessionStorage.removeItem(KEY); } catch { /* yok say */ } $('vkSections').innerHTML = ''; fail('Karne kapatıldı. Tekrar açmak için bağlantıyı yeniden kullanın.'); });
    $('vkPinInput').focus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
