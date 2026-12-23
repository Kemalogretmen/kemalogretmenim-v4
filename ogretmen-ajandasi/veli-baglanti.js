/* Öğretmen Ajandası: veli için QR davet ve PIN'li özel bağlantı yönetimi.
 * Veritabanı: supabase-ajanda-veli-baglanti-20261217.sql. Anahtarlar yalnızca oluşturulduğu anda görünür. */
(function () {
  'use strict';
  const FIELD_LABELS = [
    ['exams', 'Sınav sonuçları (başarı yüzdesi)', true], ['subjects', 'Ders bazında sonuçlar', true], ['counts', 'Doğru / yanlış / boş ve puan', false],
    ['class_average', 'Sınıf ortalaması (en az 5 öğrenci varsa)', true], ['rank', 'Sınıf sırası', false], ['attendance', 'Devam özeti', true],
    ['books', 'Kitap değerlendirmeleri', true], ['comment', 'Gelişim karnesindeki öğretmen görüşü', true], ['photo', 'Öğrenci fotoğrafı', true]
  ];
  // Veliye gösterilecek sınav türleri (ajandadaki examCategories ile aynı anahtarlar). Hepsi seçiliyse filtre gönderilmez.
  const CATEGORY_LABELS = [['general', 'Genel denemeler'], ['subject', 'Ders bazlı / kazanım değerlendirmeleri'], ['bilsem', 'BİLSEM denemeleri'], ['individual', 'Bireysel denemeler'], ['other', 'Diğer sınavlar (yazılı vb.)']];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmtDate = value => { const d = new Date(value); return value && Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR') : '-'; };
  // Okuma süresi: "45 sn", "12 dk", "1 sa 05 dk".
  const fmtDuration = seconds => {
    const s = Math.max(0, Math.round(Number(seconds) || 0));
    if (s < 60) return `${s} sn`;
    const m = Math.round(s / 60);
    return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa ${String(m % 60).padStart(2, '0')} dk`;
  };
  // Bir bağlantının açılma özeti (tablo hücresi ve öğrenci listesi için).
  function visitSummary(row) {
    if (row.kind !== 'view') return row.use_count ? `Veli bağlandı (${row.use_count})` : 'Kullanılmadı';
    const opens = Math.max(Number(row.open_count) || 0, Number(row.visit_count) || 0);
    if (!opens) return 'Açılmadı';
    const parts = [`${opens} açılış`];
    if (Number(row.device_count) > 0) parts.push(`${row.device_count} cihaz`);
    if (Number(row.total_seconds) > 0) parts.push(`${fmtDuration(row.total_seconds)} okuma`);
    return parts.join(' · ');
  }
  function studentVisitBadge(studentId) {
    const rows = accessList.filter(row => row.student_id === studentId && !row.revoked);
    if (!rows.length) return '';
    const view = rows.find(row => row.kind === 'view') || rows[0];
    const opened = view.kind === 'view' ? Math.max(Number(view.open_count) || 0, Number(view.visit_count) || 0) > 0 : Number(view.use_count) > 0;
    return `<span class="vb-visit ${opened ? 'ok' : 'off'}" title="${esc(view.last_seen_at || view.last_opened_at ? 'Son açılış: ' + fmtDateTime(view.last_seen_at || view.last_opened_at) : 'Henüz açılmadı')}">${esc(visitSummary(view))}</span>`;
  }
  const fmtDateTime = value => { const d = new Date(value); return value && Number.isFinite(d.getTime()) ? d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : ''; };
  let dialog = null, created = [], accessList = [], busy = false, showAll = false;
  const openCards = new Set();

  function ctx() {
    try {
      /* eslint-disable no-undef */
      return { client: cloudSync.client, userId: cloudSync.userId, classId: state.activeClassId,
        className: (state.classes || []).find(c => c.id === state.activeClassId)?.name || 'Sınıfım',
        students: activeStudents().map(s => ({ id: s.id, name: fullName(s), schoolNo: s.schoolNo })) };
      /* eslint-enable no-undef */
    } catch { return null; }
  }
  function errorText(error) {
    const text = String(error?.message || error || '');
    if (/PGRST202|42883/.test(String(error?.code)) || /does not exist|schema cache/i.test(text)) return 'Veli bağlantı sistemi veritabanında henüz kurulmamış (supabase-ajanda-veli-baglanti-20261217.sql).';
    if (/Ogrenci bu sinifta degil/.test(text)) return 'Seçilen öğrencilerden biri bulut kaydında bu sınıfta görünmüyor. Önce “Buluta Kaydet” ile ajandayı kaydedin.';
    if (/Ajanda sinifi bulunamadi/.test(text)) return 'Bu sınıf bulut kaydında yok. Önce “Buluta Kaydet” ile ajandayı kaydedin.';
    return text || 'İşlem tamamlanamadı.';
  }
  async function rpc(name, args) {
    const c = ctx();
    if (!c?.client || !c.userId) throw new Error('Bu özellik için çevrimiçi öğretmen oturumu gerekir.');
    const result = await c.client.rpc(name, args);
    if (result.error) throw result.error;
    return result.data;
  }
  // Yerel önizlemede (localhost, dosya) oluşturulan bağlantılar da velinin açabileceği canlı adrese gider.
  const SITE_ORIGIN = 'https://kemalogretmenim.com.tr';
  const origin = () => {
    const o = window.location.origin;
    if (!o || o === 'null' || /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\]|[^/]*\.local(:|$))/i.test(o)) return SITE_ORIGIN;
    return o;
  };
  // Yerel önizlemede (site canlıya alınmadan) bağlantıyı denemek için aynı sayfanın yerel adresi.
  const isLocalPreview = () => /^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(window.location.origin || '');
  const localUrlFor = item => item.kind === 'view' ? `${window.location.origin}/veli-karne.html#t=${item.token}` : `${window.location.origin}/veli-paneli.html#davet=${item.token}`;
  const urlFor = item => item.kind === 'view' ? `${origin()}/veli-karne.html#t=${item.token}` : `${origin()}/veli-paneli.html#davet=${item.token}`;
  function qrSvg(text, size) {
    if (typeof window.qrcode !== 'function') return '';
    const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
    const cell = Math.max(2, Math.floor((size || 150) / (qr.getModuleCount() + 8)));
    return qr.createSvgTag({ cellSize: cell, margin: cell * 4, scalable: true });
  }
  function studentName(id) { return ctx()?.students.find(s => s.id === id)?.name || 'Öğrenci'; }

  function cardHtml(item) {
    const url = urlFor(item);
    const view = item.kind === 'view';
    return `<article class="vb-card"><div class="vb-qr">${qrSvg(url, 150)}</div><div class="vb-info">
      <span class="vb-kicker">${view ? 'Özel karne bağlantısı' : 'Veli hesabı daveti'}</span><h4>${esc(studentName(item.student_id))}</h4>
      <p>${view ? `PIN: <b class="vb-pin">${esc(item.pin)}</b>` : 'Tek kullanımlık QR davet'}</p>
      <p class="vb-small">Geçerlilik: ${fmtDate(item.expires_at)}</p>
      <p class="vb-small">${view ? 'Telefonunuzun kamerasıyla okutun, PIN ile açın.' : 'Okutun, veli hesabınızla giriş yapın, çocuğunuza otomatik bağlanın.'}</p>
      <div class="vb-actions no-print">${isLocalPreview() ? `<a class="ghost-btn" href="${esc(localUrlFor(item))}" target="_blank" rel="noopener" title="Site canlıya alınana kadar bağlantıyı bu bilgisayardaki önizlemede deneyin">Bu bilgisayarda dene</a>` : ''}<button type="button" class="ghost-btn" data-vb-copy="${esc(url)}">Bağlantıyı kopyala</button>
      <button type="button" class="ghost-btn" data-vb-message="${esc(item.id)}">Mesajı kopyala</button></div></div></article>`;
  }
  function messageFor(item) {
    const c = ctx(), name = studentName(item.student_id);
    return item.kind === 'view'
      ? `Sayın veli, ${name} için ${c?.className || ''} sınıfı karne bağlantınız: ${urlFor(item)} PIN: ${item.pin} (Geçerlilik: ${fmtDate(item.expires_at)}). Bu bağlantı yalnızca size özeldir, lütfen paylaşmayın.`
      : `Sayın veli, ${name} için Kemal Öğretmenim veli paneline bağlanma davetiniz: ${urlFor(item)} Veli hesabınızla giriş yaptığınızda çocuğunuza otomatik bağlanırsınız. Davet tek kullanımlıktır.`;
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); window.toast?.('Kopyalandı.'); }
    catch { window.prompt('Kopyalamak için seçin:', text); }
  }

  function statusOf(row) {
    if (row.revoked) return ['İptal edildi', 'off'];
    if (row.locked) return ['Kilitlendi (hatalı PIN)', 'warn'];
    if (new Date(row.expires_at) < new Date()) return ['Süresi doldu', 'off'];
    if (row.kind === 'invite' && row.use_count >= (row.max_uses || 1)) return ['Kullanıldı', 'ok'];
    return ['Etkin', 'ok'];
  }
  // Öğretmenin yeniden görebileceği (QR, PIN, bağlantı) ve hâlâ kullanılabilir bağlantılar.
  const usable = row => Boolean(row.token) && statusOf(row)[0] === 'Etkin';
  function classOrder(list) {
    const order = new Map((ctx()?.students || []).map((s, i) => [s.id, i]));
    return list.slice().sort((x, y) => (order.get(x.student_id) ?? 1e9) - (order.get(y.student_id) ?? 1e9) || String(x.kind).localeCompare(String(y.kind)));
  }

  function render() {
    const c = ctx();
    if (!c) { dialog.innerHTML = '<p>Ajanda henüz hazır değil.</p>'; return; }
    const kind = dialog.querySelector('[name=vbKind]:checked')?.value || 'view';
    const selected = new Set(Array.from(dialog.querySelectorAll('[data-vb-student]:checked'), x => x.value));
    const fieldState = Object.fromEntries(FIELD_LABELS.map(([k, , d]) => [k, dialog.querySelector(`[data-vb-field="${k}"]`)?.checked ?? d]));
    const catState = Object.fromEntries(CATEGORY_LABELS.map(([k]) => [k, dialog.querySelector(`[data-vb-cat="${k}"]`)?.checked ?? true]));
    const days = dialog.querySelector('#vbDays')?.value;
    dialog.innerHTML = `
      <header class="vb-head"><div><h3>QR ve özel bağlantı · ${esc(c.className)}</h3><p>Veli yalnızca kendi çocuğunun, sizin izin verdiğiniz bilgilerini görür. Sağlık, aile, iletişim bilgileri ve öğretmen notları hiçbir zaman paylaşılmaz.</p></div>
        <button type="button" class="icon-btn" data-vb-close aria-label="Kapat">✕</button></header>
      <div class="vb-grid">
        <section class="vb-panel"><h4>1. Bağlantı türü</h4>
          <label class="vb-option"><input type="radio" name="vbKind" value="view" ${kind === 'view' ? 'checked' : ''}><span><b>Hesapsız karne bağlantısı</b><small>QR veya bağlantı + 4 haneli PIN. Veli hesap açmadan sadece görüntüler. Öğrenci başına tek etkin bağlantı olur; yenisi eskisini iptal eder.</small></span></label>
          <label class="vb-option"><input type="radio" name="vbKind" value="invite" ${kind === 'invite' ? 'checked' : ''}><span><b>Veli hesabına QR davet</b><small>Tek kullanımlık. Veli hesabıyla giriş yapınca çocuğuna otomatik bağlanır; yayınladığınız karneleri ve e-posta bildirimlerini alır.</small></span></label>
          <label class="field"><span>Geçerlilik süresi</span><select id="vbDays">${(kind === 'view' ? [[30, '30 gün'], [90, '90 gün'], [180, '6 ay'], [365, '1 yıl']] : [[7, '7 gün'], [14, '14 gün'], [30, '30 gün'], [60, '60 gün']]).map(([v, l]) => `<option value="${v}" ${String(v) === days ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          ${kind === 'view' ? `<h4>2. Velinin görebilecekleri</h4><div class="vb-fields">${FIELD_LABELS.map(([k, l]) => `<label><input type="checkbox" data-vb-field="${k}" ${fieldState[k] ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>
            <h4 class="vb-subhead">Gösterilecek sınav türleri</h4><div class="vb-fields vb-cats">${CATEGORY_LABELS.map(([k, l]) => `<label><input type="checkbox" data-vb-cat="${k}" ${catState[k] ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>
            <p class="vb-note">Veli, ajandanızın buluttaki son kaydını görür. Değişikliklerden sonra “Buluta Kaydet” yeterlidir; bağlantı kendiliğinden güncellenir.</p>` : ''}
        </section>
        <section class="vb-panel"><h4>${kind === 'view' ? '3' : '2'}. Öğrenciler</h4>
          <label class="vb-all"><input type="checkbox" data-vb-all> Tümünü seç <span>${selected.size} / ${c.students.length}</span></label>
          <div class="vb-students">${c.students.map(s => `<label><input type="checkbox" data-vb-student value="${esc(s.id)}" ${selected.has(s.id) ? 'checked' : ''}> ${esc(s.schoolNo ? s.schoolNo + ' · ' : '')}${esc(s.name)}${studentVisitBadge(s.id)}</label>`).join('') || '<p>Bu sınıfta öğrenci yok.</p>'}</div>
          <button type="button" class="primary-btn" data-vb-create ${busy ? 'disabled' : ''}>${kind === 'view' ? 'Bağlantıları oluştur' : 'QR davetleri oluştur'}</button>
          <p class="vb-status" role="status" data-vb-status></p>
        </section>
      </div>
      ${created.length ? `<section class="vb-created"><div class="vb-created-head"><h4>Yeni oluşturulanlar</h4><span>Bu bağlantıları, QR kodlarını ve PIN'leri daha sonra aşağıdaki listeden de görüntüleyip yazdırabilirsiniz.</span><button type="button" class="primary-btn" data-vb-print>Veli yazılarını yazdır (A4)</button></div><div class="vb-cards">${created.map(cardHtml).join('')}</div></section>` : ''}
      <section class="vb-existing"><div class="vb-created-head"><h4>Mevcut bağlantılar</h4>
          <label class="vb-showall"><input type="checkbox" data-vb-showall ${showAll ? 'checked' : ''}> İptal edilen ve süresi dolanları da göster</label>
          <button type="button" class="ghost-btn" data-vb-refresh>Yenile</button></div>
        <p class="vb-status" role="status" data-vb-status></p>
        ${(() => {
          const rows = classOrder(accessList.filter(row => showAll || !['İptal edildi', 'Süresi doldu'].includes(statusOf(row)[0])));
          const printable = rows.filter(usable);
          if (!rows.length) return '<p class="vb-note">Bu sınıf için henüz etkin bağlantı yok.</p>';
          return `<div class="vb-bulk"><label><input type="checkbox" data-vb-pickall ${printable.length ? '' : 'disabled'}> Tümünü seç</label>
              <button type="button" class="ghost-btn" data-vb-print-picked>Seçilenleri yazdır</button>
              <button type="button" class="primary-btn" data-vb-print-all ${printable.length ? '' : 'disabled'}>Tüm sınıfı yazdır (${printable.length})</button></div>
            <table class="vb-table"><thead><tr><th class="vb-pick"></th><th>Öğrenci</th><th>Tür</th><th>Durum</th><th>Açılma</th><th>Geçerlilik</th><th>İşlemler</th></tr></thead><tbody>${rows.map(row => {
            const [label, tone] = statusOf(row);
            const can = usable(row);
            const legacy = !row.token && !row.revoked && label === 'Etkin';
            const actions = [
              can ? `<button type="button" class="ghost-btn" data-vb-show="${esc(row.id)}" aria-expanded="${openCards.has(row.id)}">${openCards.has(row.id) ? 'Gizle' : 'QR ve PIN'}</button>` : '',
              can ? `<button type="button" class="ghost-btn" data-vb-print-one="${esc(row.id)}">Yazdır</button>` : '',
              legacy && row.kind === 'view' ? `<button type="button" class="ghost-btn" data-vb-renew="${esc(row.id)}" title="Bu bağlantı eski sürümle oluşturulduğu için PIN'i görüntülenemiyor. Yeniden oluşturunca eskisi iptal edilir.">Yeniden oluştur</button>` : '',
              !row.revoked ? `<button type="button" class="ghost-btn danger" data-vb-revoke="${esc(row.id)}">İptal et</button>` : '',
              `<button type="button" class="ghost-btn danger" data-vb-delete="${esc(row.id)}">Sil</button>`
            ].filter(Boolean).join('');
            return `<tr><td class="vb-pick">${can ? `<input type="checkbox" data-vb-pick value="${esc(row.id)}" aria-label="${esc(studentName(row.student_id))} seç">` : ''}</td>
              <td>${esc(studentName(row.student_id))}</td><td>${row.kind === 'view' ? 'Karne bağlantısı' : 'QR davet'}${Array.isArray(row.fields?.categories) ? `<small class="vb-cats-note">Yalnızca: ${esc(row.fields.categories.map(k => (CATEGORY_LABELS.find(([key]) => key === k) || [k, k])[1].split(' (')[0]).join(', '))}</small>` : ''}</td><td><span class="vb-pill ${tone}">${label}</span>${legacy ? '<small class="vb-legacy">PIN görüntülenemez (eski bağlantı)</small>' : ''}</td>
              <td>${esc(visitSummary(row))}${row.last_seen_at || row.last_opened_at ? `<small class="vb-visit-last">Son: ${esc(fmtDateTime(row.last_seen_at || row.last_opened_at))}</small>` : ''}</td><td>${fmtDate(row.expires_at)}</td>
              <td><div class="vb-row-actions">${actions}</div></td></tr>${can && openCards.has(row.id) ? `<tr class="vb-card-row"><td colspan="7">${cardHtml(row)}</td></tr>` : ''}`;
          }).join('')}</tbody></table>`;
        })()}
      </section>`;
    const all = dialog.querySelector('[data-vb-all]');
    if (all) { all.checked = c.students.length > 0 && selected.size === c.students.length; all.indeterminate = selected.size > 0 && selected.size < c.students.length; }
  }

  async function refreshList() {
    const c = ctx();
    try { accessList = await rpc('agenda_family_access_list', { p_class_id: c.classId }) || []; }
    catch (error) { accessList = []; render(); setStatus(errorText(error)); return; }
    render();
  }
  function setStatus(text) { dialog.querySelectorAll('[data-vb-status]').forEach(el => { el.textContent = text; }); }

  async function createLinks() {
    const c = ctx();
    const ids = Array.from(dialog.querySelectorAll('[data-vb-student]:checked'), x => x.value);
    if (!ids.length) { setStatus('En az bir öğrenci seçin.'); return; }
    const kind = dialog.querySelector('[name=vbKind]:checked')?.value || 'view';
    const fields = Object.fromEntries(FIELD_LABELS.map(([k]) => [k, Boolean(dialog.querySelector(`[data-vb-field="${k}"]`)?.checked)]));
    if (kind === 'view' && !Object.entries(fields).some(([k, v]) => k !== 'photo' && v)) { setStatus('Velinin görebileceği en az bir alan seçin.'); return; }
    const cats = CATEGORY_LABELS.map(([k]) => k).filter(k => dialog.querySelector(`[data-vb-cat="${k}"]`)?.checked);
    if (kind === 'view' && fields.exams && !cats.length) { setStatus('En az bir sınav türü seçin.'); return; }
    if (kind === 'view' && cats.length < CATEGORY_LABELS.length) fields.categories = cats;
    if (kind === 'view' && !confirm(`${ids.length} öğrenci için karne bağlantısı oluşturulacak. Bu öğrencilerin varsa eski bağlantıları iptal edilir. Devam edilsin mi?`)) return;
    busy = true; setStatus('Bulut kaydı kontrol ediliyor…');
    try {
      if (typeof window.saveCloudNow === 'function') await window.saveCloudNow();
      setStatus('Oluşturuluyor…');
      created = await rpc('agenda_family_access_create', { p_class_id: c.classId, p_student_ids: ids, p_kind: kind, p_days: Number(dialog.querySelector('#vbDays').value), p_fields: fields }) || [];
      const order = new Map(c.students.map((s, i) => [s.id, i]));
      created.sort((x, y) => (order.get(x.student_id) ?? 0) - (order.get(y.student_id) ?? 0));
      busy = false;
      await refreshList();
      setStatus(`${created.length} bağlantı oluşturuldu.`);
      dialog.querySelector('.vb-created')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) { busy = false; render(); setStatus(errorText(error)); }
  }

  // Veliye verilecek yazı: A4'e iki adet (A5 yarım sayfa), kesim çizgili, tarayıcı üst/alt bilgisi olmadan.
  function letterHtml(item, info) {
    const url = urlFor(item);
    const view = item.kind === 'view';
    const name = esc(studentName(item.student_id));
    const steps = view
      ? ['Telefonunuzun kamerasını açın ve karekodu okutun.', 'Açılan sayfada yandaki 4 haneli PIN kodunu girin.', 'Çocuğunuzun sınav sonuçlarını ve gelişimini güncel olarak görün.']
      : ['Telefonunuzun kamerasını açın ve karekodu okutun.', 'Veli hesabınızla giriş yapın veya ücretsiz hesap açın.', 'Hesabınız çocuğunuza otomatik bağlanır; karneler panelinize gelir.'];
    return `<section class="letter">
      <header class="lh">
        <img class="logo" src="${esc(info.logo)}" alt="">
        <div class="lh-text"><strong>${esc(info.school || 'Kemal Öğretmenim')}</strong><span>${esc(info.className)} · ${esc(info.teacher)}</span></div>
        <div class="lh-date">${esc(info.today)}</div>
      </header>
      <div class="body">
        <div class="text">
          <p class="kicker">${view ? 'Özel karne bağlantısı' : 'Veli paneli daveti'}</p>
          <h2>${name}</h2>
          <p class="intro">Sayın Veli, ${view ? 'çocuğunuzun okul gelişimini artık telefonunuzdan izleyebilirsiniz. Bu bağlantı yalnızca sizin içindir ve yalnızca öğretmenin paylaşmaya izin verdiği bilgileri gösterir.' : 'çocuğunuzun karnelerini ve duyuruları Kemal Öğretmenim veli panelinden takip edebilirsiniz. Bu davet yalnızca sizin içindir ve tek kullanımlıktır.'}</p>
          <ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol>
        </div>
        <div class="qrbox">
          <div class="qr">${qrSvg(url, 220)}</div>
          ${view ? `<div class="pin"><span>PIN</span><b>${esc(item.pin)}</b></div>` : '<div class="pin invite"><b>Tek kullanımlık davet</b></div>'}
          <div class="exp">Son geçerlilik: <b>${fmtDate(item.expires_at)}</b></div>
        </div>
      </div>
      <footer class="lf">
        <p>Karekod okunmazsa bu adresi yazın: <span class="url">${esc(url)}</span></p>
        <p>Bu bilgileri başkalarıyla paylaşmayın. Kaybederseniz öğretmeninizden yenisini isteyebilirsiniz; eskisi iptal edilir.</p>
      </footer>
    </section>`;
  }
  function printCards(list) {
    const items = classOrder(Array.isArray(list) ? list : created);
    if (!items.length) return;
    const c = ctx();
    let teacher = 'Öğretmen', school = '', logo = new URL('/gorseller/logo.png', window.location.href).href;
    try {
      /* eslint-disable no-undef */
      const cls = (state.classes || []).find(x => x.id === state.activeClassId);
      teacher = cls?.teacherName || state.teacher?.name || teacher;
      school = state.teacher?.schoolName || '';
      if (/^data:image\//.test(state.teacher?.schoolLogo || '')) logo = state.teacher.schoolLogo;
      /* eslint-enable no-undef */
    } catch { /* varsayılanlar */ }
    const info = { teacher, school, logo, className: c?.className || 'Sınıfım', today: new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) };
    const sheets = [];
    for (let i = 0; i < items.length; i += 2) {
      sheets.push(`<div class="sheet">${letterHtml(items[i], info)}${items[i + 1] ? `<div class="cut"><span>✂ Buradan kesin</span></div>${letterHtml(items[i + 1], info)}` : '<section class="letter empty"></section>'}</div>`);
    }
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:210mm;height:297mm;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    doc.open();
    doc.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(info.className)} - Veli bağlantı yazıları</title><style>
      @page{size:A4 portrait;margin:0}
      *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      html,body{margin:0;padding:0;background:#fff}
      body{font-family:-apple-system,"Segoe UI",Nunito,Arial,sans-serif;color:#17202c}
      .sheet{width:210mm;height:297mm;display:flex;flex-direction:column;overflow:hidden;break-after:page;page-break-after:always}
      .sheet:last-child{break-after:auto;page-break-after:auto}
      .letter{flex:1 1 0;min-height:0;padding:11mm 14mm 8mm;display:flex;flex-direction:column}
      .cut{position:relative;height:0;border-top:1px dashed #9aa6b5}
      .cut span{position:absolute;left:50%;top:-2.2mm;transform:translateX(-50%);background:#fff;padding:0 3mm;font-size:7.5pt;color:#7b8798}
      .lh{display:flex;align-items:center;gap:4mm;padding-bottom:3mm;border-bottom:2px solid #1f6f8b}
      .logo{width:12mm;height:12mm;object-fit:contain;border-radius:2mm}
      .lh-text{flex:1;display:flex;flex-direction:column;line-height:1.25}
      .lh-text strong{font-size:12pt}
      .lh-text span{font-size:9pt;color:#4a5566}
      .lh-date{font-size:9pt;color:#4a5566}
      .body{flex:1;display:flex;gap:8mm;align-items:center;padding-top:5mm}
      .text{flex:1;min-width:0}
      .kicker{margin:0;font-size:8.5pt;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#1f6f8b}
      h2{margin:1mm 0 2.5mm;font-size:18pt;line-height:1.15}
      .intro{margin:0 0 3mm;font-size:10pt;line-height:1.45;color:#2b3645}
      ol{margin:0;padding-left:5.5mm;font-size:10pt;line-height:1.5}
      ol li{margin-bottom:1mm}
      .qrbox{width:58mm;flex:none;display:flex;flex-direction:column;align-items:center;gap:2.5mm;padding:4mm;border:1.5px solid #d5dde6;border-radius:4mm;background:#f6f9fb}
      .qr{width:48mm;height:48mm;background:#fff;border-radius:2mm}
      .qr svg{width:100%;height:100%;display:block}
      .pin{display:flex;align-items:baseline;gap:3mm;padding:1.5mm 5mm;border-radius:2.5mm;background:#17202c;color:#fff}
      .pin span{font-size:8pt;font-weight:700;letter-spacing:.1em}
      .pin b{font-size:20pt;letter-spacing:.18em;font-family:"SF Mono",Menlo,Consolas,monospace}
      .pin.invite b{font-size:11pt;letter-spacing:.02em;font-family:inherit;white-space:nowrap}
      .exp{font-size:8.5pt;color:#4a5566}
      .lf{margin-top:auto;padding-top:3mm;border-top:1px solid #e3e8ee}
      .lf p{margin:0 0 1mm;font-size:7.5pt;line-height:1.35;color:#5a6575}
      .url{font-family:"SF Mono",Menlo,Consolas,monospace;word-break:break-all;color:#17202c}
      .letter.empty{visibility:hidden}
      @media screen{body{background:#e9edf2}.sheet{margin:8mm auto;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.12)}}
    </style></head><body>${sheets.join('')}</body></html>`);
    doc.close();
    const imgs = Array.from(doc.images);
    const ready = Promise.all(imgs.map(img => img.complete ? null : new Promise(res => { img.onload = img.onerror = res; })));
    Promise.race([ready, new Promise(res => setTimeout(res, 2500))]).then(() => {
      imgs.forEach(img => { if (!img.naturalWidth) img.remove(); });
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => frame.remove(), 60000);
    });
  }

  function open() {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'family-dialog vb-dialog';
      dialog.setAttribute('aria-label', 'Veli QR ve özel bağlantı');
      document.body.appendChild(dialog);
      dialog.addEventListener('change', event => {
        if (event.target.matches('[name=vbKind]')) { created = []; render(); }
        else if (event.target.matches('[data-vb-all]')) { dialog.querySelectorAll('[data-vb-student]').forEach(x => { x.checked = event.target.checked; }); render(); }
        else if (event.target.matches('[data-vb-student]')) render();
        else if (event.target.matches('[data-vb-showall]')) { showAll = event.target.checked; render(); }
        else if (event.target.matches('[data-vb-pickall]')) dialog.querySelectorAll('[data-vb-pick]').forEach(x => { x.checked = event.target.checked; });
      });
      dialog.addEventListener('click', async event => {
        const t = event.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-vb-close')) { dialog.close(); created = []; }
        else if (t.hasAttribute('data-vb-create')) createLinks();
        else if (t.hasAttribute('data-vb-print')) printCards(created);
        else if (t.hasAttribute('data-vb-print-all')) printCards(accessList.filter(usable));
        else if (t.hasAttribute('data-vb-print-picked')) {
          const ids = new Set(Array.from(dialog.querySelectorAll('[data-vb-pick]:checked'), x => x.value));
          if (!ids.size) { setStatus('Yazdırmak için listeden en az bir bağlantı seçin.'); return; }
          printCards(accessList.filter(row => ids.has(row.id) && usable(row)));
        }
        else if (t.dataset.vbPrintOne) printCards(accessList.filter(row => row.id === t.dataset.vbPrintOne));
        else if (t.dataset.vbShow) { const id = t.dataset.vbShow; if (openCards.has(id)) openCards.delete(id); else openCards.add(id); render(); }
        else if (t.dataset.vbRenew) {
          const row = accessList.find(x => x.id === t.dataset.vbRenew); if (!row) return;
          if (!confirm(`${studentName(row.student_id)} için yeni karne bağlantısı oluşturulacak ve eskisi iptal edilecek. Devam edilsin mi?`)) return;
          try {
            const days = Math.max(30, Math.min(400, Math.ceil((new Date(row.expires_at) - Date.now()) / 86400000) || 90));
            created = await rpc('agenda_family_access_create', { p_class_id: ctx().classId, p_student_ids: [row.student_id], p_kind: 'view', p_days: days, p_fields: row.fields || {} }) || [];
            created.forEach(item => openCards.add(item.id));
            await refreshList(); setStatus('Yeni bağlantı oluşturuldu.');
          } catch (error) { setStatus(errorText(error)); }
        }
        else if (t.dataset.vbDelete) {
          if (!confirm('Bu bağlantı listeden kalıcı olarak silinsin mi? Veli artık bu bağlantıyı kullanamaz ve açılma kayıtları da silinir.')) return;
          try { await rpc('agenda_family_access_delete', { p_id: t.dataset.vbDelete }); openCards.delete(t.dataset.vbDelete); await refreshList(); setStatus('Bağlantı silindi.'); }
          catch (error) { setStatus(errorText(error)); }
        }
        else if (t.hasAttribute('data-vb-refresh')) refreshList();
        else if (t.dataset.vbCopy) copy(t.dataset.vbCopy);
        else if (t.dataset.vbMessage) { const item = created.find(x => x.id === t.dataset.vbMessage) || accessList.find(x => x.id === t.dataset.vbMessage); if (item) copy(messageFor(item)); }
        else if (t.dataset.vbRevoke) {
          if (!confirm('Bu bağlantı iptal edilsin mi? Veli artık bu bağlantıyla karneleri göremez.')) return;
          try { await rpc('agenda_family_access_revoke', { p_id: t.dataset.vbRevoke }); await refreshList(); setStatus('Bağlantı iptal edildi.'); }
          catch (error) { setStatus(errorText(error)); }
        }
      });
      dialog.addEventListener('close', () => { created = []; });
    }
    created = [];
    render();
    dialog.showModal();
    refreshList();
  }

  function mount() {
    const anchor = document.getElementById('familyShareBtn');
    if (!anchor || document.getElementById('familyLinkBtn')) return;
    const button = document.createElement('button');
    button.type = 'button'; button.id = 'familyLinkBtn'; button.className = 'ghost-btn';
    button.textContent = 'QR / Özel Bağlantı';
    button.addEventListener('click', open);
    anchor.insertAdjacentElement('afterend', button);
  }
  window.KemalAgendaFamilyLinks = { open, urlFor, statusOf };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
