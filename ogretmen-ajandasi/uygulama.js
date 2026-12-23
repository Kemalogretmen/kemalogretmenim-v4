/* Sanal Optik uygulamasını (ogretmen-ajandasi/uygulama/) ajandanın içinde açar.
   Oturum bu sayfanındır: uygulama her istekte geçerli anahtarı buradan ister. */
(function () {
  'use strict';
  const auth = window.kemalUserAuth;
  const nav = document.querySelector('.sidebar .nav');
  const main = document.querySelector('.main');
  if (!auth || !nav || !main) return;

  const DIRTY_KEY = 'kemalAgendaUygulama.dirty';
  const GROUPS = [
    ['Optik ve sınıf', [
      ['optik', 'Kamerayla Optik', 'camera', 'Optik formları kamerayla okuyun, canlı optik başlatın.'],
      ['sinav', 'Optik Sınavlar', 'chart', 'Kamerayla okunan sınavlar ve sonuçları.'],
      ['yoklama', 'Ders Ders Yoklama', 'check', 'Her ders saati için ayrı yoklama.']
    ]],
    ['Özel ders', [
      ['ozel-ders', 'Özel Ders', 'user', 'Öğrenciler, ders programı ve ödemeler.']
    ]]
  ];

  let view = null;
  let section = '';
  let openInApp = null;
  let leaveApp = null;

  window.kemalAgendaUygulama = {
    async session() {
      const client = auth.getClient();
      const result = await client.auth.getSession();
      if (result.error) throw result.error;
      const session = result.data.session;
      if (!session) return null;
      const profile = auth.getProfile() || {};
      return JSON.stringify({
        userId: session.user.id,
        email: session.user.email || '',
        name: profile.full_name || profile.display_name || '',
        token: session.access_token
      });
    },
    onSection(open) { openInApp = open; if (section) open(section); },
    onSignOut(leave) { leaveApp = leave; },
    roster() {
      const state = JSON.parse(localStorage.getItem('kemalOgretmenAjandasi.v1') || 'null');
      return state && JSON.stringify({ classes: state.classes, students: state.students });
    },
    unsaved(value) {
      if (value) localStorage.setItem(DIRTY_KEY, '1'); else localStorage.removeItem(DIRTY_KEY);
    }
  };

  function show(name, title, subtitle) {
    section = name;
    if (!view) {
      view = document.createElement('section');
      view.id = 'uygulamaView';
      view.className = 'content-view';
      const frame = document.createElement('iframe');
      frame.title = 'Optik, yoklama ve özel ders';
      frame.allow = 'camera; microphone; fullscreen; autoplay; clipboard-write; screen-wake-lock';
      frame.src = 'uygulama/';
      view.appendChild(frame);
      main.appendChild(view);
    } else if (openInApp) openInApp(name);

    document.body.dataset.agendaView = 'uygulamaView';
    document.querySelectorAll('.content-view').forEach(item => item.classList.toggle('active', item === view));
    nav.querySelectorAll('button').forEach(button => {
      const active = button.dataset.view === 'uygulama:' + name;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    document.getElementById('pageTitle').textContent = title;
    document.getElementById('pageSubtitle').textContent = subtitle;
    if (window.matchMedia('(max-width:1020px)').matches) document.getElementById('agendaMenuClose')?.click();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function closeApp() {
    const wasOpen = view?.classList.contains('active');
    view?.remove();
    view = null; openInApp = null; leaveApp = null; section = '';
    if (wasOpen) nav.querySelector('[data-view="dashboardView"]')?.click();
  }

  const backLink = nav.querySelector('.agenda-panel-link');
  GROUPS.forEach(([label, items]) => {
    const heading = document.createElement('p');
    heading.className = 'nav-section-label';
    heading.textContent = label;
    nav.insertBefore(heading, backLink);
    items.forEach(([name, title, icon, subtitle]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.view = 'uygulama:' + name;
      const glyph = document.createElement('span');
      glyph.dataset.uiIcon = icon;
      glyph.setAttribute('aria-hidden', 'true');
      button.append(glyph, title);
      button.addEventListener('click', () => show(name, title, subtitle));
      nav.insertBefore(button, backLink);
    });
  });
  window.KemalPlatformIcons?.hydrate?.(nav);

  auth.registerSignOutGuard(async () => {
    if (!leaveApp) return true;
    try {
      await leaveApp();
      // Cihazdaki kopya silindi. Çıkış yarıda kalırsa bölüm yeniden buluttan açılsın.
      closeApp();
      return true;
    } catch (error) {
      return window.confirm('Optik ve özel ders bölümündeki son değişiklikler buluta kaydedilemedi. Çıkarsanız bu cihazdaki kopyaları silinir. Yine de çıkış yapılsın mı?');
    }
  });

  // Oturum kapandı: uygulama ekranda öğrenci bilgisi göstermeye devam etmesin.
  window.addEventListener('kemal-agenda-session-ending', closeApp);
})();
