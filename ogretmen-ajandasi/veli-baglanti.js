/* Öğretmen Ajandası: veli için QR davet ve PIN'li özel bağlantı yönetimi.
 * Veritabanı: supabase-ajanda-veli-baglanti-20261217.sql. Anahtarlar yalnızca oluşturulduğu anda görünür. */
(function () {
  'use strict';
  const FIELD_LABELS = [
    ['exams', 'Sınav sonuçları (başarı yüzdesi)', true], ['subjects', 'Ders bazında sonuçlar', true], ['counts', 'Doğru / yanlış / boş ve puan', false],
    ['class_average', 'Sınıf ortalaması (en az 5 öğrenci varsa)', true], ['rank', 'Sınıf sırası', false], ['attendance', 'Devam özeti', true],
    ['books', 'Kitap değerlendirmeleri', true], ['comment', 'Gelişim karnesindeki öğretmen görüşü', true]
  ];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmtDate = value => { const d = new Date(value); return value && Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR') : '-'; };
  const fmtDateTime = value => { const d = new Date(value); return value && Number.isFinite(d.getTime()) ? d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : ''; };
  let dialog = null, created = [], accessList = [], busy = false;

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
  const origin = () => (window.location.origin && window.location.origin !== 'null' ? window.location.origin : 'https://kemalogretmenim.com.tr');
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
      <div class="vb-actions no-print"><button type="button" class="ghost-btn" data-vb-copy="${esc(url)}">Bağlantıyı kopyala</button>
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

  function render() {
    const c = ctx();
    if (!c) { dialog.innerHTML = '<p>Ajanda henüz hazır değil.</p>'; return; }
    const kind = dialog.querySelector('[name=vbKind]:checked')?.value || 'view';
    const selected = new Set(Array.from(dialog.querySelectorAll('[data-vb-student]:checked'), x => x.value));
    const fieldState = Object.fromEntries(FIELD_LABELS.map(([k, , d]) => [k, dialog.querySelector(`[data-vb-field="${k}"]`)?.checked ?? d]));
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
            <p class="vb-note">Veli, ajandanızın buluttaki son kaydını görür. Değişikliklerden sonra “Buluta Kaydet” yeterlidir; bağlantı kendiliğinden güncellenir.</p>` : ''}
        </section>
        <section class="vb-panel"><h4>${kind === 'view' ? '3' : '2'}. Öğrenciler</h4>
          <label class="vb-all"><input type="checkbox" data-vb-all> Tümünü seç <span>${selected.size} / ${c.students.length}</span></label>
          <div class="vb-students">${c.students.map(s => `<label><input type="checkbox" data-vb-student value="${esc(s.id)}" ${selected.has(s.id) ? 'checked' : ''}> ${esc(s.schoolNo ? s.schoolNo + ' · ' : '')}${esc(s.name)}</label>`).join('') || '<p>Bu sınıfta öğrenci yok.</p>'}</div>
          <button type="button" class="primary-btn" data-vb-create ${busy ? 'disabled' : ''}>${kind === 'view' ? 'Bağlantıları oluştur' : 'QR davetleri oluştur'}</button>
          <p class="vb-status" role="status" data-vb-status></p>
        </section>
      </div>
      ${created.length ? `<section class="vb-created"><div class="vb-created-head"><h4>Yeni oluşturulanlar</h4><span>Bu PIN ve bağlantılar yalnızca şimdi görünür. Yazdırın veya veliye gönderin.</span><button type="button" class="primary-btn" data-vb-print>QR kartlarını yazdır</button></div><div class="vb-cards">${created.map(cardHtml).join('')}</div></section>` : ''}
      <section class="vb-existing"><div class="vb-created-head"><h4>Mevcut bağlantılar</h4><button type="button" class="ghost-btn" data-vb-refresh>Yenile</button></div>
        ${accessList.length ? `<table class="vb-table"><thead><tr><th>Öğrenci</th><th>Tür</th><th>Durum</th><th>Açılma</th><th>Geçerlilik</th><th></th></tr></thead><tbody>${accessList.map(row => {
          const [label, tone] = statusOf(row);
          return `<tr><td>${esc(studentName(row.student_id))}</td><td>${row.kind === 'view' ? 'Karne bağlantısı' : 'QR davet'}</td><td><span class="vb-pill ${tone}">${label}</span></td>
            <td>${row.open_count ? `${row.open_count} kez · ${fmtDateTime(row.last_opened_at)}` : 'Açılmadı'}</td><td>${fmtDate(row.expires_at)}</td>
            <td>${!row.revoked ? `<button type="button" class="ghost-btn danger" data-vb-revoke="${esc(row.id)}">İptal et</button>` : ''}</td></tr>`;
        }).join('')}</tbody></table>` : '<p class="vb-note">Bu sınıf için henüz bağlantı oluşturulmadı.</p>'}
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
  function setStatus(text) { const el = dialog.querySelector('[data-vb-status]'); if (el) el.textContent = text; }

  async function createLinks() {
    const c = ctx();
    const ids = Array.from(dialog.querySelectorAll('[data-vb-student]:checked'), x => x.value);
    if (!ids.length) { setStatus('En az bir öğrenci seçin.'); return; }
    const kind = dialog.querySelector('[name=vbKind]:checked')?.value || 'view';
    const fields = Object.fromEntries(FIELD_LABELS.map(([k]) => [k, Boolean(dialog.querySelector(`[data-vb-field="${k}"]`)?.checked)]));
    if (kind === 'view' && !Object.values(fields).some(Boolean)) { setStatus('Velinin görebileceği en az bir alan seçin.'); return; }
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

  function printCards() {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:900px;height:1200px;border:0';
    document.body.appendChild(frame);
    const c = ctx();
    frame.contentDocument.open();
    frame.contentDocument.write(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Veli QR kartları</title><style>
      @page{size:A4;margin:10mm} body{font-family:Nunito,Arial,sans-serif;margin:0;color:#17202c}
      h1{font-size:16px;margin:0 0 8px} .grid{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
      .vb-card{display:flex;gap:4mm;border:1px dashed #9aa6b5;border-radius:3mm;padding:4mm;break-inside:avoid}
      .vb-qr svg{width:36mm;height:36mm} .vb-kicker{font-size:9pt;color:#1f6f8b;font-weight:800;text-transform:uppercase}
      h4{margin:1mm 0;font-size:13pt} p{margin:1mm 0;font-size:10pt} .vb-small{font-size:8.5pt;color:#4a5566} .vb-pin{font-size:15pt;letter-spacing:2px}
      .no-print{display:none}</style></head><body><h1>${esc(c?.className || '')} · Veli bağlantı kartları</h1><div class="grid">${created.map(cardHtml).join('')}</div></body></html>`);
    frame.contentDocument.close();
    setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 2000); }, 300);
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
      });
      dialog.addEventListener('click', async event => {
        const t = event.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-vb-close')) { dialog.close(); created = []; }
        else if (t.hasAttribute('data-vb-create')) createLinks();
        else if (t.hasAttribute('data-vb-print')) printCards();
        else if (t.hasAttribute('data-vb-refresh')) refreshList();
        else if (t.dataset.vbCopy) copy(t.dataset.vbCopy);
        else if (t.dataset.vbMessage) { const item = created.find(x => x.id === t.dataset.vbMessage); if (item) copy(messageFor(item)); }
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
