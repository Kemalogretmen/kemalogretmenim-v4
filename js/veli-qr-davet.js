/* Veli paneli: öğretmenin verdiği QR davetiyle çocuğa doğrudan bağlanma. */
(function () {
  'use strict';
  const KEY = 'kemal-veli-qr-davet';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function captureToken() {
    const hash = new URLSearchParams(String(window.location.hash || '').replace(/^#/, ''));
    const token = hash.get('davet');
    if (token && /^[a-f0-9]{32,128}$/i.test(token)) {
      try { localStorage.setItem(KEY, JSON.stringify({ token, at: Date.now() })); } catch { /* yok say */ }
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch { /* yok say */ }
    }
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved?.token && Date.now() - saved.at < 14 * 864e5) return saved.token;
      localStorage.removeItem(KEY);
    } catch { /* yok say */ }
    return '';
  }

  function banner(html) {
    let box = document.getElementById('veliQrDavet');
    if (!box) {
      box = document.createElement('section');
      box.id = 'veliQrDavet'; box.className = 'veli-qr-davet'; box.setAttribute('role', 'status');
      const main = document.querySelector('main') || document.body;
      main.prepend(box);
    }
    box.innerHTML = html;
    return box;
  }

  async function init() {
    const token = captureToken();
    if (!token || !window.kemalUserAuth?.ready) return;
    const auth = await window.kemalUserAuth.ready();
    if (!auth?.user) {
      banner('<h2>Öğretmeninizin daveti hazır</h2><p>Çocuğunuza bağlanmak için veli hesabınızla giriş yapın. Hesabınız yoksa veli olarak kayıt olun; e-postanızı doğruladıktan sonra bu sayfaya dönmeniz yeterli.</p><p class="veli-qr-actions"><a class="primary" href="/giris.html">Giriş yap</a><a href="/kayit.html">Veli hesabı oluştur</a></p>');
      return;
    }
    if (auth.profile?.role !== 'parent') {
      banner('<h2>Bu davet veli hesabı içindir</h2><p>Davet bağlantısını veli hesabıyla giriş yaptıktan sonra kullanın.</p>');
      return;
    }
    const box = banner(`<h2>Çocuğunuza bağlanın</h2><p>Öğretmeninizin verdiği tek kullanımlık davetle çocuğunuza doğrudan bağlanabilirsiniz.</p>
      <form class="veli-qr-form"><label>Yakınlığınız <select name="rel" required><option value="">Seçin</option><option value="mother">Anne</option><option value="father">Baba</option><option value="guardian">Vasi</option></select></label>
      <button type="submit" class="primary">Bağlan</button><button type="button" data-cancel>Vazgeç</button></form><p class="veli-qr-status" aria-live="polite"></p>`);
    box.querySelector('[data-cancel]').onclick = () => { try { localStorage.removeItem(KEY); } catch { /* yok say */ } box.remove(); };
    box.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      const rel = event.target.rel.value, status = box.querySelector('.veli-qr-status'), button = event.target.querySelector('button[type=submit]');
      if (!rel) { status.textContent = 'Yakınlık seçin.'; return; }
      button.disabled = true; status.textContent = 'Bağlanıyor…';
      try {
        const { data, error } = await window.kemalUserAuth.getClient().rpc('agenda_family_access_redeem', { p_token: token, p_relationship: rel });
        if (error) throw error;
        try { localStorage.removeItem(KEY); } catch { /* yok say */ }
        banner(`<h2>Bağlantı tamam</h2><p><b>${esc(data?.student_name || 'Çocuğunuz')}</b> hesabınıza bağlandı. Öğretmeninizin paylaştığı karneler “Öğretmen Karneleri” bölümünde görünecek.</p>`);
        document.getElementById('familyParentRefresh')?.click();
        document.querySelector('.parent-tab[data-tab="family"]')?.click();
      } catch (error) {
        const text = String(error?.message || '');
        status.textContent = /E-postasi dogrulanmis/.test(text) ? 'Önce e-posta adresinizi doğrulayın, sonra tekrar deneyin.'
          : /iki veli/.test(text) ? 'Bu öğrenci için iki veli zaten bağlı. Öğretmeninizle iletişime geçin.'
          : /gecersiz|suresi dolmus|kullanilmis/i.test(text) ? 'Davet geçersiz, daha önce kullanılmış veya süresi dolmuş. Öğretmeninizden yeni davet isteyin.'
          : 'Bağlanılamadı. Lütfen daha sonra tekrar deneyin.';
        button.disabled = false;
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
