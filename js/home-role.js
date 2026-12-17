/*
 * Ana sayfa: role göre başlangıç. Ziyaretçi "Öğrenciyim / Öğretmenim / Veliyim"
 * seçer ya da giriş yaptıysa rolü hesabından gelir; seçime göre kısa yollar,
 * öğrenciler için sınıf seçimi ve giriş yapanlar için kişisel bağlantılar görünür.
 */
(function() {
  'use strict';

  var ROLE_KEY = 'kemal-home-role';
  var GRADE_KEY = 'kemal-home-grade';
  var ROLES = ['student', 'teacher', 'parent'];
  var GRADES = ['1', '2', '3', '4'];

  var ROLE_CONTENT = {
    student: {
      title: 'Bugün ne çalışmak istersin?',
      lead: 'Sınıfını seç, sana uygun okuma, sınav ve oyunlara hemen başla.',
      actions: [
        { icon: 'book', tone: 'purple', title: 'Okumaya başla', text: 'Sınıfına uygun metni seç, akıcılığını ölç.', href: '/hizli-okuma/index.html', gradeParam: 'sinif' },
        { icon: 'exam', tone: 'peach', title: 'Sınav çöz', text: 'Öğrendiklerini kısa sınavlarla pekiştir.', href: '/sinav_sitesi/index.html' },
        { icon: 'game', tone: 'yellow', title: 'Oyunla öğren', text: 'Matematik, dikkat ve kelime oyunları.', href: '/oyun/oyunlar.html' },
        { icon: 'document', tone: 'green', title: 'Ders kaynakları', text: 'Çalışma kâğıtları ve konu özetleri.', href: '/sinif-kaynaklari.html', gradeParam: 'sinif' },
      ],
      signedIn: { label: 'Ödevlerim ve karnem', href: '/ogrenci-paneli.html' },
      guest: { label: 'Öğrenci girişi', href: '/giris.html?redirect=%2Fogrenci-paneli.html' },
    },
    teacher: {
      title: 'Dersine hazırlan, sınıfını takip et.',
      lead: 'Ajanda, akıllı tahta ve ödev takibi bir arada.',
      actions: [
        { icon: 'document', tone: 'purple', title: 'Öğretmen Ajandası', text: 'Ders programı, yoklama, deneme ve karneler.', href: '/ogretmen-ajandasi/index.html' },
        { icon: 'teacher', tone: 'blue', title: 'Akıllı Tahta', text: 'Ders modu, araçlar ve hazır şablonlar.', href: '/ogretmen/beyaztahta.html' },
        { icon: 'exam', tone: 'peach', title: 'Ödev ver, sonucu gör', text: 'İçeriği sınıfına ata, puanlar kendiliğinden gelsin.', href: '/ogretmen-paneli.html' },
        { icon: 'game', tone: 'green', title: 'Sınıf Akvaryumu', text: 'Görevler ve ödüllerle sınıf motivasyonu.', href: '/ogretmen/akvaryum.html' },
      ],
      signedIn: { label: 'Öğretmen panelim', href: '/ogretmen-paneli.html' },
      guest: { label: 'Öğretmen olarak giriş yap', href: '/giris.html?redirect=%2Fogretmen-paneli.html' },
    },
    parent: {
      title: 'Çocuğunuzun öğrenme yolculuğuna eşlik edin.',
      lead: 'Gelişimini takip edin, evde birlikte yapabileceğiniz çalışmaları bulun.',
      actions: [
        { icon: 'parent', tone: 'purple', title: 'Veli paneli', text: 'Ödevler, karneler ve öğretmen mesajları.', href: '/veli-paneli.html' },
        { icon: 'book', tone: 'blue', title: 'Evde birlikte okuyun', text: 'Kısa metinler ve e-kitaplarla okuma saati.', href: '/hizli-okuma/e-kitaplar.html' },
        { icon: 'document', tone: 'green', title: 'Birlikte deneyin', text: 'Açıklamalı cevaplı etkinlik rehberleri.', href: '/rehberler/okuma-anlama.html' },
        { icon: 'game', tone: 'yellow', title: 'Eğlenceli tekrar', text: 'Sınıf düzeyine uygun eğitsel oyunlar.', href: '/oyun/oyunlar.html' },
      ],
      signedIn: { label: 'Veli panelim', href: '/veli-paneli.html' },
      guest: { label: 'Veli girişi', href: '/giris.html?redirect=%2Fveli-paneli.html' },
    },
  };

  function read(key) {
    try { return window.localStorage.getItem(key) || ''; } catch (error) { return ''; }
  }

  function write(key, value) {
    try {
      if (value) window.localStorage.setItem(key, value);
      else window.localStorage.removeItem(key);
    } catch (error) {}
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function icon(name) {
    return '<svg class="home-icon" aria-hidden="true"><use href="#hi-' + esc(name) + '"/></svg>';
  }

  function getProfile() {
    var auth = window.kemalUserAuth;
    return auth && typeof auth.getProfile === 'function' ? auth.getProfile() : null;
  }

  function firstName(profile) {
    var name = String((profile && (profile.first_name || profile.full_name)) || '').trim();
    return name.split(/\s+/)[0] || '';
  }

  var state = {
    role: ROLES.indexOf(read(ROLE_KEY)) >= 0 ? read(ROLE_KEY) : '',
    grade: GRADES.indexOf(read(GRADE_KEY)) >= 0 ? read(GRADE_KEY) : '',
    lockedByAccount: false,
  };

  function withGrade(action) {
    if (!action.gradeParam || !state.grade) return action.href;
    return action.href + (action.href.indexOf('?') >= 0 ? '&' : '?') + action.gradeParam + '=' + encodeURIComponent(state.grade);
  }

  function syncLibraryGrade() {
    var select = document.getElementById('homeGradeFilter');
    if (!select || !state.grade || state.role !== 'student') return;
    var option = Array.prototype.find.call(select.options, function(item) { return item.value === state.grade; });
    if (option && select.value !== state.grade && !select.disabled) {
      select.value = state.grade;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function renderSwitch() {
    var buttons = document.querySelectorAll('[data-home-role]');
    Array.prototype.forEach.call(buttons, function(button) {
      var active = button.getAttribute('data-home-role') === state.role;
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderPanel() {
    var panel = document.getElementById('homeRolePanel');
    if (!panel) return;
    var content = ROLE_CONTENT[state.role];
    if (!content) {
      panel.hidden = true;
      panel.innerHTML = '';
      return;
    }
    var profile = getProfile();
    var signedInRole = profile && profile.role === state.role;
    var name = signedInRole ? firstName(profile) : '';
    var account = signedInRole ? content.signedIn : content.guest;
    var gradePicker = state.role === 'student' || state.role === 'parent'
      ? '<div class="home-role-grades" role="group" aria-label="Sınıf seç"><span>' + (state.role === 'parent' ? 'Çocuğunuzun sınıfı' : 'Sınıfın') + '</span>' +
        GRADES.map(function(grade) {
          return '<button type="button" data-home-grade="' + grade + '" aria-pressed="' + (state.grade === grade ? 'true' : 'false') + '">' + grade + '. sınıf</button>';
        }).join('') +
        '</div>'
      : '';
    var gradePage = state.grade && (state.role === 'student' || state.role === 'parent')
      ? '<a class="home-role-grade-link" href="/siniflar/' + state.grade + '-sinif.html">' + state.grade + '. sınıfın tüm içerikleri ' + icon('arrow') + '</a>'
      : '';
    panel.innerHTML =
      '<div class="home-container home-role-inner">' +
        '<div class="home-role-head">' +
          '<div>' +
            '<p class="home-eyebrow">' + (name ? 'MERHABA ' + esc(name.toLocaleUpperCase('tr-TR')) : 'SENİN İÇİN BAŞLANGIÇ') + '</p>' +
            '<h2 id="homeRoleTitle">' + esc(content.title) + '</h2>' +
            '<p class="home-role-lead">' + esc(content.lead) + '</p>' +
          '</div>' +
          '<div class="home-role-account">' +
            '<a class="home-role-account-link" href="' + esc(account.href) + '">' + esc(account.label) + ' ' + icon('arrow') + '</a>' +
            (state.lockedByAccount ? '' : '<button type="button" class="home-role-reset" data-home-role-reset>Seçimi kaldır</button>') +
          '</div>' +
        '</div>' +
        gradePicker +
        '<div class="home-role-grid">' +
          content.actions.map(function(action) {
            return '<a class="home-role-card" href="' + esc(withGrade(action)) + '">' +
              '<span class="home-area-icon home-tone-' + esc(action.tone) + '">' + icon(action.icon) + '</span>' +
              '<span class="home-role-card-copy"><strong>' + esc(action.title) + '</strong><span>' + esc(action.text) + '</span></span>' +
              '<span class="home-role-card-arrow">' + icon('arrow') + '</span>' +
            '</a>';
          }).join('') +
        '</div>' +
        gradePage +
        (state.role === 'student' ? '<div class="home-role-daily" id="homeDailyGoals"></div>' : '') +
      '</div>';
    panel.hidden = false;
    if (state.role === 'student' && window.kemalDailyGoals) {
      window.kemalDailyGoals.renderInto(document.getElementById('homeDailyGoals'), { compact: true });
    }
  }

  function render() {
    renderSwitch();
    renderPanel();
    syncLibraryGrade();
  }

  function setRole(role, options) {
    state.role = ROLES.indexOf(role) >= 0 ? role : '';
    if (!options || options.remember !== false) write(ROLE_KEY, state.role);
    render();
    if (options && options.focus) {
      var title = document.getElementById('homeRoleTitle');
      var panel = document.getElementById('homeRolePanel');
      if (panel && typeof panel.scrollIntoView === 'function') {
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        panel.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
      }
      if (title) {
        title.setAttribute('tabindex', '-1');
        title.focus({ preventScroll: true });
      }
    }
  }

  function applyAccount() {
    var profile = getProfile();
    if (!profile || ROLES.indexOf(profile.role) < 0) {
      if (state.lockedByAccount) {
        state.lockedByAccount = false;
        render();
      }
      return;
    }
    state.lockedByAccount = true;
    var grade = String(profile.grade_level || '');
    if (profile.role === 'student' && GRADES.indexOf(grade) >= 0) {
      state.grade = grade;
    }
    setRole(profile.role, { remember: false });
  }

  function bind() {
    document.addEventListener('click', function(event) {
      var target = event.target && event.target.closest ? event.target : null;
      if (!target) return;
      var roleButton = target.closest('[data-home-role]');
      if (roleButton) {
        var role = roleButton.getAttribute('data-home-role');
        var toggle = roleButton.tagName === 'BUTTON' && state.role === role && !state.lockedByAccount;
        setRole(toggle ? '' : role, { focus: !toggle && state.role !== role });
        return;
      }
      var gradeButton = target.closest('[data-home-grade]');
      if (gradeButton) {
        var grade = gradeButton.getAttribute('data-home-grade');
        state.grade = state.grade === grade ? '' : grade;
        write(GRADE_KEY, state.grade);
        render();
        var again = document.querySelector('[data-home-grade="' + grade + '"]');
        if (again) again.focus();
        return;
      }
      if (target.closest('[data-home-role-reset]')) {
        setRole('', {});
        var first = document.querySelector('[data-home-role]');
        if (first) first.focus();
      }
    });
    var librarySelect = document.getElementById('homeGradeFilter');
    if (librarySelect) {
      // Kütüphane kataloğu geç yüklendiğinde sınıf seçeneği sonradan eklenir.
      new MutationObserver(syncLibraryGrade).observe(librarySelect, { childList: true, attributes: true, attributeFilter: ['disabled'] });
    }
    window.addEventListener('kemal-user-auth-ready', applyAccount);
    window.addEventListener('kemal-user-auth-changed', applyAccount);
  }

  function init() {
    bind();
    render();
    applyAccount();
  }

  window.kemalHomeRole = { setRole: setRole, getState: function() { return Object.assign({}, state); } };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
