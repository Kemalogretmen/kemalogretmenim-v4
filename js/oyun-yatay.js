/* 3B oyunlar telefonda yatay açılır.
   Tarayıcı yön kilidini yalnızca tam ekranda ve bir dokunuşla verir: Android'de tek dokunuş ekranı çevirir.
   iPhone'da Safari bu kilidi desteklemez; orada telefonu yan çevirme çağrısı gösterilir.
   Mobil uygulamada yönü uygulamanın kendisi kilitler. */
(function (win, doc) {
  'use strict';
  const uygulamada = !!win.ReactNativeWebView;
  const kisaKenar = Math.min(win.screen?.width || win.innerWidth, win.screen?.height || win.innerHeight);
  // Dokunmatik Windows tahtalar telefon sayılmaz; iPad kendini Macintosh olarak tanıtabilir.
  const ua = win.navigator?.userAgent || '';
  const mobilCihaz = /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && win.navigator.maxTouchPoints > 1);
  const elde = mobilCihaz && win.matchMedia('(pointer: coarse)').matches && kisaKenar < 900;
  const kilitlenir = !uygulamada && !!doc.documentElement.requestFullscreen && !!win.screen?.orientation?.lock;
  const dikey = win.matchMedia('(orientation: portrait)');
  let dikeyIstendi = false;
  let pencere = null;
  win.OyunYatay = { elde };
  if (!elde) return;

  function kapat() {
    if (pencere) pencere.remove();
    pencere = null;
  }

  async function yatayaGec() {
    if (!kilitlenir) return false;
    try {
      if (!doc.fullscreenElement) await doc.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await win.screen.orientation.lock('landscape');
      return true;
    } catch (_) {
      if (doc.fullscreenElement && dikey.matches) doc.exitFullscreen?.().catch(() => {});
      return false;
    }
  }

  function goster() {
    if (pencere || dikeyIstendi || !dikey.matches) return;
    pencere = doc.createElement('div');
    pencere.id = 'oyunYatay';
    pencere.className = 'oyun-yatay';
    pencere.setAttribute('role', 'dialog');
    pencere.setAttribute('aria-labelledby', 'oyunYatayBaslik');
    pencere.innerHTML =
      '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="21" y="8" width="22" height="42" rx="4"/><path d="M29 45h6"/></svg>' +
      '<h2 id="oyunYatayBaslik">Bu oyun yatay ekranda oynanır</h2>' +
      '<p>' + (kilitlenir ? 'Ekrana dokun, oyun yatay açılsın.' : 'Telefonunu yan çevir. Ekran dönmüyorsa yön kilidini kapat.') + '</p>' +
      (kilitlenir ? '<button type="button" data-yatay>Yatay aç</button>' : '') +
      '<button type="button" data-dikey>Dikey devam et</button>';
    pencere.addEventListener('click', async (event) => {
      if (event.target.closest('[data-dikey]')) {
        dikeyIstendi = true;
        kapat();
        return;
      }
      if (!kilitlenir || await yatayaGec() || !pencere) return;
      pencere.querySelector('p').textContent = 'Ekran kendiliğinden dönmedi. Telefonunu yan çevir.';
      pencere.querySelector('[data-yatay]')?.remove();
    });
    doc.body.appendChild(pencere);
  }

  dikey.addEventListener?.('change', () => { if (!dikey.matches) kapat(); });

  // Telefon zaten yan tutuluyorsa başlat düğmesi oyunu tam ekrana alır ve yönü sabitler.
  doc.addEventListener('click', (event) => {
    if (!dikeyIstendi && event.target.closest?.('#btnStart, .start-btn, .mode-btn[data-grade]')) yatayaGec();
  }, true);

  function basla() {
    // Ana ekrana eklenmiş sürümde kilit dokunmadan da verilir.
    if (kilitlenir) Promise.resolve().then(() => win.screen.orientation.lock('landscape')).catch(() => {});
    goster();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', basla, { once: true });
  else basla();
})(window, document);
