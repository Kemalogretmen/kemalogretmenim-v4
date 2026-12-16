// Yönetim paneli sayfalarında oturum kontrolü bitene kadar giriş formunu gizler.
// Böylece zaten giriş yapılmışken her sayfa geçişinde giriş ekranı yanıp sönmez.
(function() {
  'use strict';
  var root = document.documentElement;
  if (!root || window.kemalAdminAuthGate) {
    return;
  }

  var PENDING_CLASS = 'admin-auth-pending';
  var FALLBACK_MS = 10000;
  var released = false;
  var observer = null;

  function release() {
    if (released) {
      return;
    }
    released = true;
    root.classList.remove(PENDING_CLASS);
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  root.classList.add(PENDING_CLASS);

  var style = document.createElement('style');
  style.setAttribute('data-admin-auth-gate', '');
  style.textContent =
    'html.' + PENDING_CLASS + ' #loginScreen{visibility:hidden!important;}' +
    'html.' + PENDING_CLASS + ' body::after{content:"Oturum kontrol ediliyor\\2026";position:fixed;inset:0;' +
    'display:flex;align-items:center;justify-content:center;font:600 15px/1.4 system-ui,-apple-system,sans-serif;' +
    'color:#6B5B95;pointer-events:none;z-index:2147483000;}';
  (document.head || root).appendChild(style);

  // Sayfa kendi oturum kontrolünü bitirip giriş ekranını açtığında ya da
  // kapattığında (style.display değiştiğinde) bekleme durumu kalkar.
  function watchLoginScreen() {
    var loginScreen = document.getElementById('loginScreen');
    if (!loginScreen) {
      release();
      return;
    }
    if (loginScreen.style && loginScreen.style.display) {
      release();
      return;
    }
    if (typeof MutationObserver === 'function') {
      observer = new MutationObserver(function() {
        if (loginScreen.style && loginScreen.style.display) {
          release();
        }
      });
      observer.observe(loginScreen, { attributes: true, attributeFilter: ['style'] });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchLoginScreen);
  } else {
    watchLoginScreen();
  }

  window.setTimeout(release, FALLBACK_MS);

  window.kemalAdminAuthGate = {
    release: release,
    isPending: function() { return !released; },
  };
})();
