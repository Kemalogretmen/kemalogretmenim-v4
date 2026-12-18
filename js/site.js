// Shared device-local rendering fallback, loaded once on all site-shell pages.
(function(){if(!document.querySelector('script[data-site-performance]')){const script=document.createElement('script');script.dataset.sitePerformance='';script.src='/js/site-performance.js?v=20261123-board-input';document.head.append(script);}})();
/* ================================================
   KEMAL OGRETMENIM — SITE.JS v5.0
   Ortak navbar/footer, eski menu yapisi ve rota eslemeleri
   ================================================ */
(function() {
  'use strict';

  // Shared chrome has its own styles so course and tool layouts keep their theme.
  if (!document.querySelector('link[data-platform-shell]')) {
    const shellStyles = document.createElement('link');
    shellStyles.rel = 'stylesheet';
    shellStyles.href = '/css/platform-shell.css?v=20261218-maskot';
    shellStyles.dataset.platformShell = '';
    document.head.appendChild(shellStyles);
  }

  // Supabase'den yüklenen dinamik menü öğeleri
  var dynamicNavItems = [];

  function hasRecoveryRedirectPayload() {
    const path = String(window.location && window.location.pathname ? window.location.pathname : '');
    const isHomePage = path === '/' || path === '/index.html' || path.endsWith('/index.html');
    if (!isHomePage) {
      return false;
    }

    const combined = String(window.location.search || '') + '&' + String(window.location.hash || '').replace(/^#/, '');
    return (
      combined.includes('type=recovery') ||
      combined.includes('access_token=') ||
      combined.includes('refresh_token=') ||
      combined.includes('token_hash=') ||
      combined.includes('code=')
    );
  }

  if (hasRecoveryRedirectPayload()) {
    window.location.replace('/admin/reset-password.html' + String(window.location.search || '') + String(window.location.hash || ''));
    return;
  }

  const CONTENT_SAFETY_WARNING = 'Bu alanda ahlak kurallarına uygun olmayan kelime veya ifade kullanılamaz. Lütfen yazını düzelt.';
  const CONTENT_SAFETY_COMPACT_TERMS = [
    'motherfucker', 'sonofabitch', 'bullshit', 'asshole', 'dickhead', 'shithead',
    'fuckface', 'fuckyou', 'fucker', 'fucking', 'fuck', 'bastard', 'bitch', 'slut',
    'whore', 'pussy', 'dick', 'cock', 'wanker', 'idiot', 'stupid', 'moron',
    'retard', 'retarded', 'loser', 'scumbag',
    'aminakoyim', 'aminakodum', 'aminakoy', 'aminakod', 'amcik', 'amcuk',
    'orospu', 'oruspu', 'siktir', 'sikerim', 'sikeyim', 'sikik', 'sikim',
    'sokuk', 'gotveren', 'gotun', 'yarrak', 'yarak', 'yarraq', 'pezevenk',
    'kahpe', 'kaltak', 'gerizekali', 'gerizekalli', 'salak', 'aptal', 'ibne',
    'pic', 'pich', 'puşt', 'pust', 'haysiyetsiz', 'serefsiz', 'şerefsiz',
    'asagilik', 'aşağılık'
  ];
  const CONTENT_SAFETY_TOKEN_TERMS = [
    'amk', 'aq', 'got', 'bok', 'mal', 'damn', 'crap'
  ];
  const CONTENT_SAFETY_LEET_MAP = {
    '@': 'a',
    '4': 'a',
    '3': 'e',
    '1': 'i',
    '!': 'i',
    '|': 'i',
    '0': 'o',
    '5': 's',
    '$': 's',
    '7': 't'
  };

  function normalizeContentSafetyText(value) {
    const mapped = String(value || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/[ç]/g, 'c')
      .replace(/[ğ]/g, 'g')
      .replace(/[ı]/g, 'i')
      .replace(/[ö]/g, 'o')
      .replace(/[ş]/g, 's')
      .replace(/[ü]/g, 'u')
      .replace(/[âîû]/g, function(match) {
        return { 'â': 'a', 'î': 'i', 'û': 'u' }[match] || match;
      })
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[@431!|05$7]/g, function(match) {
        return CONTENT_SAFETY_LEET_MAP[match] || match;
      })
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
    const tokens = mapped ? mapped.split(/\s+/).filter(Boolean) : [];
    return {
      spaced: mapped,
      tokens: tokens,
      compact: tokens.join(''),
    };
  }

  function findContentSafetyViolation(value) {
    const normalized = normalizeContentSafetyText(value);
    if (!normalized.compact) {
      return null;
    }
    const compactTerms = CONTENT_SAFETY_COMPACT_TERMS
      .map(function(term) { return normalizeContentSafetyText(term).compact; })
      .filter(Boolean)
      .sort(function(a, b) { return b.length - a.length; });
    for (const term of compactTerms) {
      if (normalized.compact.includes(term)) {
        return { term: term, value: value };
      }
    }
    const tokenTerms = CONTENT_SAFETY_TOKEN_TERMS
      .map(function(term) { return normalizeContentSafetyText(term).compact; })
      .filter(Boolean);
    for (const term of tokenTerms) {
      if (normalized.tokens.includes(term)) {
        return { term: term, value: value };
      }
      if (normalized.compact === term) {
        return { term: term, value: value };
      }
    }
    return null;
  }

  function getContentSafetySessionId() {
    const key = 'kemal_content_safety_session';
    try {
      const existing = localStorage.getItem(key);
      if (existing) return existing;
      const next = (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : String(Date.now()) + '-' + Math.random().toString(16).slice(2);
      localStorage.setItem(key, next);
      return next;
    } catch (error) {
      return 'session-unavailable';
    }
  }

  function isContentSafetyTextField(target) {
    if (!target || target.disabled || target.readOnly) return false;
    const tag = String(target.tagName || '').toLowerCase();
    if (tag === 'textarea') return true;
    if (target.isContentEditable) return true;
    if (tag !== 'input') return false;
    const type = String(target.type || 'text').toLowerCase();
    return ['text', 'search', 'tel'].includes(type);
  }

  function buildContentSafetyPayload(field, violation, options) {
    const element = field && field.element ? field.element : null;
    const label = field && field.label ? field.label : '';
    const config = window.kemalSiteStore && typeof window.kemalSiteStore.getConfig === 'function'
      ? window.kemalSiteStore.getConfig()
      : null;
    return {
      session_id: getContentSafetySessionId(),
      surface: options && options.surface ? String(options.surface).slice(0, 80) : 'form',
      field_name: label || (element && (element.name || element.id)) || '',
      matched_key: violation && violation.term ? String(violation.term).slice(0, 80) : '',
      page_path: String(window.location && window.location.pathname ? window.location.pathname : '').slice(0, 500),
      page_url: String(window.location && window.location.href ? window.location.href : '').slice(0, 1000),
      language: String(navigator.language || '').slice(0, 40),
      timezone: (Intl.DateTimeFormat().resolvedOptions().timeZone || '').slice(0, 80),
      user_agent: String(navigator.userAgent || '').slice(0, 500),
      event_payload: {
        elementId: element && element.id ? element.id : '',
        elementName: element && element.name ? element.name : '',
        valueLength: field && field.value ? String(field.value).length : 0,
      },
      supabaseUrl: config ? config.supabaseUrl : '',
      anonKey: config ? config.supabaseAnonKey : '',
    };
  }

  async function getContentSafetyAccessToken() {
    try {
      if (!window.kemalUserAuth || typeof window.kemalUserAuth.getClient !== 'function') {
        return '';
      }
      const client = window.kemalUserAuth.getClient();
      const result = await client.auth.getSession();
      return result && result.data && result.data.session ? result.data.session.access_token : '';
    } catch (error) {
      return '';
    }
  }

  async function logContentSafetyViolation(field, violation, options) {
    const payload = buildContentSafetyPayload(field, violation, options || {});
    if (!payload.supabaseUrl || !payload.anonKey) return;
    const token = await getContentSafetyAccessToken();
    const headers = {
      apikey: payload.anonKey,
      Authorization: 'Bearer ' + (token || payload.anonKey),
      'Content-Type': 'application/json',
    };
    const body = JSON.stringify(payload);
    fetch(payload.supabaseUrl.replace(/\/+$/, '') + '/functions/v1/report-content-safety', {
      method: 'POST',
      headers: headers,
      body: body,
      keepalive: true,
    }).catch(function() {
      fetch(payload.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/content_safety_events', {
        method: 'POST',
        headers: Object.assign({}, headers, { Prefer: 'resolution=ignore-duplicates' }),
        body: JSON.stringify({
          session_id: payload.session_id,
          surface: payload.surface,
          field_name: payload.field_name,
          matched_key: payload.matched_key,
          page_path: payload.page_path,
          page_url: payload.page_url,
          language: payload.language,
          timezone: payload.timezone,
          user_agent: payload.user_agent,
          event_payload: payload.event_payload,
        }),
        keepalive: true,
      }).catch(function() {});
    });
  }

  function showContentSafetyWarning(message) {
    let toast = document.getElementById('contentSafetyToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'contentSafetyToast';
      toast.setAttribute('role', 'status');
      toast.style.cssText = 'position:fixed;left:50%;bottom:22px;z-index:2147483647;max-width:min(560px,calc(100vw - 28px));transform:translate(-50%,16px);opacity:0;pointer-events:none;background:#C0392B;color:white;border-radius:14px;padding:13px 16px;box-shadow:0 18px 42px rgba(15,23,42,.22);font:800 14px/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;transition:opacity .2s,transform .2s;';
      document.body.appendChild(toast);
    }
    toast.textContent = message || CONTENT_SAFETY_WARNING;
    toast.style.opacity = '1';
    toast.style.transform = 'translate(-50%,0)';
    window.clearTimeout(showContentSafetyWarning.timer);
    showContentSafetyWarning.timer = window.setTimeout(function() {
      toast.style.opacity = '0';
      toast.style.transform = 'translate(-50%,16px)';
    }, 4200);
  }

  function validateContentSafetyFields(fields, options) {
    const list = Array.isArray(fields) ? fields : [];
    for (const field of list) {
      const value = field && Object.prototype.hasOwnProperty.call(field, 'value')
        ? field.value
        : (field && field.element ? field.element.value : '');
      const violation = findContentSafetyViolation(value);
      if (violation) {
        const element = field && field.element ? field.element : null;
        if (element && typeof element.setCustomValidity === 'function') {
          element.setCustomValidity(CONTENT_SAFETY_WARNING);
          if (typeof element.reportValidity === 'function') element.reportValidity();
          window.setTimeout(function() { element.setCustomValidity(''); }, 1200);
          if (typeof element.focus === 'function') element.focus();
        }
        showContentSafetyWarning(CONTENT_SAFETY_WARNING);
        logContentSafetyViolation(field || {}, violation, options || {});
        return {
          ok: false,
          message: CONTENT_SAFETY_WARNING,
          field: field || {},
          violation: violation,
        };
      }
    }
    return { ok: true };
  }

  function initContentSafety() {
    document.addEventListener('input', function(event) {
      const target = event.target;
      if (!isContentSafetyTextField(target)) return;
      if (!findContentSafetyViolation(target.value || target.textContent || '')) {
        if (typeof target.setCustomValidity === 'function') target.setCustomValidity('');
        return;
      }
      if (typeof target.setCustomValidity === 'function') {
        target.setCustomValidity(CONTENT_SAFETY_WARNING);
      }
    }, true);

    document.addEventListener('submit', function(event) {
      const form = event.target;
      if (!form || typeof form.querySelectorAll !== 'function') return;
      const fields = Array.prototype.slice.call(form.querySelectorAll('input, textarea, [contenteditable="true"]'))
        .filter(isContentSafetyTextField)
        .map(function(element) {
          return {
            element: element,
            label: element.name || element.id || 'metin_alani',
            value: element.isContentEditable ? element.textContent : element.value,
          };
        });
      const result = validateContentSafetyFields(fields, { surface: form.id || form.getAttribute('name') || 'form_submit' });
      if (!result.ok) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
  }

  window.kemalContentSafety = {
    warning: CONTENT_SAFETY_WARNING,
    normalize: normalizeContentSafetyText,
    findViolation: findContentSafetyViolation,
    validateFields: validateContentSafetyFields,
    assertCleanFields: function(fields, options) {
      const result = validateContentSafetyFields(fields, options || {});
      if (!result.ok) {
        throw new Error(result.message);
      }
      return result;
    },
    logViolation: logContentSafetyViolation,
    showWarning: showContentSafetyWarning,
  };

  const GRADE_META = {
    '1': {
      label: '1. Sınıf',
      panelHref: '/siniflar/1-sinif.html',
      panelLabel: '1. Sınıf Paneli',
      color: '#FF7A59',
      theme: '1',
      ribbon: 'İlk adımlar',
    },
    '2': {
      label: '2. Sınıf',
      panelHref: '/siniflar/2-sinif.html',
      panelLabel: '2. Sınıf Paneli',
      color: '#FF9F43',
      theme: '2',
      ribbon: 'Temel beceriler',
    },
    '3': {
      label: '3. Sınıf',
      panelHref: '/siniflar/3-sinif.html',
      panelLabel: '3. Sınıf Paneli',
      color: '#00B894',
      theme: '3',
      ribbon: 'Keşfetme zamanı',
    },
    '4': {
      label: '4. Sınıf',
      panelHref: '/siniflar/4-sinif.html',
      panelLabel: '4. Sınıf Paneli',
      color: '#3B82F6',
      theme: '4',
      ribbon: 'Yeni ufuklar',
    },
    '5': {
      label: '5. Sınıf',
      panelHref: '/siniflar/ortaokul.html',
      panelLabel: 'Ortaokul Paneli',
      color: '#6C3DED',
      theme: 'orta',
      ribbon: 'Ortaokul rotası',
    },
    '6': {
      label: '6. Sınıf',
      panelHref: '/siniflar/ortaokul.html',
      panelLabel: 'Ortaokul Paneli',
      color: '#6C3DED',
      theme: 'orta',
      ribbon: 'Ortaokul rotası',
    },
    '7': {
      label: '7. Sınıf',
      panelHref: '/siniflar/ortaokul.html',
      panelLabel: 'Ortaokul Paneli',
      color: '#6C3DED',
      theme: 'orta',
      ribbon: 'Ortaokul rotası',
    },
    '8': {
      label: '8. Sınıf',
      panelHref: '/siniflar/ortaokul.html',
      panelLabel: 'Ortaokul Paneli',
      color: '#6C3DED',
      theme: 'orta',
      ribbon: 'Ortaokul rotası',
    },
  };

  const SUBJECT_META = {
    'okuma-anlama': {
      label: 'Okuma Anlama',
      icon: '📖',
      color: '#7C4DFF',
      description: 'Akıcı okuma, dikkat ve anlama becerilerini destekleyen metin odaklı çalışmalar.',
      focus: 'Kısa metinler, anlama soruları ve ritimli okuma akışı',
      features: [
        'Metin okuma ve anlama odaklı çalışma akışı',
        'Yaşa uygun soru yapılarıyla pekiştirme',
        'Akıcılığı destekleyen düzenli tekrar önerileri',
      ],
    },
    turkce: {
      label: 'Türkçe',
      icon: '📝',
      color: '#FF7A59',
      description: 'Okuma, yazma, kelime bilgisi ve anlam kurma becerilerini güçlendiren Türkçe merkezi.',
      focus: 'Okuma anlama, yazma ve dil becerilerinin dengeli gelişimi',
      features: [
        'Metin üzerinden okuma ve anlama etkinlikleri',
        'Kelime, cümle ve anlatım çalışmalarına uygun rota',
        'Dersi oyun ve tekrar ile pekiştirecek bağlantılar',
      ],
    },
    matematik: {
      label: 'Matematik',
      icon: '🔢',
      color: '#3B82F6',
      description: 'Sayılar, işlemler, problemler ve görsel pekiştirmelerle ilerleyen matematik merkezi.',
      focus: 'Kademeli konu akışı, problem çözme ve tekrar',
      features: [
        'Konu takibi için net sınıf geçişleri',
        'İşlem becerilerini destekleyen pratik akışı',
        'Oyunlaştırılmış tekrar ve pekiştirme önerileri',
      ],
    },
    'hayat-bilgisi': {
      label: 'Hayat Bilgisi',
      icon: '🌱',
      color: '#10B981',
      description: 'Günlük yaşam, değerler ve çevre bilinci temelli içerik akışı için hazırlanan hayat bilgisi merkezi.',
      focus: 'Yakın çevre, değerler eğitimi ve günlük yaşam becerileri',
      features: [
        'Sınıf düzeyine uygun yaşam becerisi başlıkları',
        'Merak uyandıran mini görev ve konu bağlantıları',
        'Aile ve okul yaşamını destekleyen yönlendirmeler',
      ],
    },
    'fen-bilimleri': {
      label: 'Fen Bilimleri',
      icon: '🔬',
      color: '#14B8A6',
      description: 'Gözlem, deney ve bilimsel düşünmeyi merkeze alan fen bilimleri sayfası.',
      focus: 'Gözlem, deney ve keşif temelli ilerleyen konu başlıkları',
      features: [
        'Konu başlıklarını sade bir merkezde toplar',
        'Bilimsel merakı besleyen yönlendirmeler sunar',
        'Sınav ve tekrar araçlarına hızlı erişim sağlar',
      ],
    },
    'sosyal-bilgiler': {
      label: 'Sosyal Bilgiler',
      icon: '🌍',
      color: '#F59E0B',
      description: 'Tarih, coğrafya ve vatandaşlık kazanımlarını düzenli bir akışta bir araya getiren merkez.',
      focus: 'Tarihsel bakış, çevre bilinci ve toplumsal yaşam',
      features: [
        'Konu takibi için sınıf seviyesine uygun girişler',
        'Görsel ve metin odaklı çalışma akışı',
        'Yeni içerikler geldikçe tek merkezden erişim kolaylığı',
      ],
    },
  };

  const SUBJECT_ALIASES = {
    hayat_bilgisi: 'hayat-bilgisi',
    'hayat-bilgisi': 'hayat-bilgisi',
    fen_bilimleri: 'fen-bilimleri',
    'fen-bilimleri': 'fen-bilimleri',
    sosyal_bilgiler: 'sosyal-bilgiler',
    'sosyal-bilgiler': 'sosyal-bilgiler',
    okuma_anlama: 'okuma-anlama',
    'okuma-anlama': 'okuma-anlama',
  };

  const SITE_ORIGIN = 'https://kemalogretmenim.com.tr';
  const SITE_NAME = 'Kemal Öğretmenim';
  const DEFAULT_OG_IMAGE = SITE_ORIGIN + '/gorseller/paylasim/genel.jpg';
  // Bölüme özel 1200x630 paylaşım görselleri (WhatsApp, Facebook, X önizlemeleri).
  const SHARE_IMAGES = [
    [/^\/(hizli-okuma|e-kitaplik)/, 'okuma'],
    [/^\/(sinav_sitesi|sinav\.html)/, 'sinav'],
    [/^\/bilsem/, 'bilsem'],
    [/^\/(oyun\/|oyunlar\.html)/, 'oyun'],
    [/^\/ogretmen\/akvaryum/, 'akvaryum'],
    [/^\/(ogretmen\/|ogretmen-araclari|ogretmen-ajandasi|akilli-tahtam|sinif-tahtasi)/, 'ogretmen'],
  ];
  function shareImageFor(path) {
    for (const rule of SHARE_IMAGES) {
      if (rule[0].test(path || '')) return SITE_ORIGIN + '/gorseller/paylasim/' + rule[1] + '.jpg';
    }
    return DEFAULT_OG_IMAGE;
  }
  const TRACKING_PARAM_KEYS = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'gclid',
    'fbclid',
    'msclkid',
  ];
  const PRODUCTION_HOSTS = {
    'www.kemalogretmenim.com.tr': true,
    'kemalogretmenim.com.tr': true,
  };
  const SEO_DESCRIPTION_MAP = {
    '/': '1-7. sınıf öğrencileri için interaktif eğitim, okuma anlama, matematik, fen bilimleri, sınav ve eğitim oyunları içerikleri.',
    '/index.html': '1-7. sınıf öğrencileri için interaktif eğitim, okuma anlama, matematik, fen bilimleri, sınav ve eğitim oyunları içerikleri.',
    '/hakkimda.html': 'Kemal Öğretmen hakkında bilgiler, eğitim yaklaşımı ve yıllara dayanan öğretmenlik deneyimi.',
    '/iletisim.html': 'Kemal Öğretmen ile iletişime geçin, soru ve önerilerinizi paylaşın.',
    '/yeni.html': 'Kemal Öğretmenim sitesine eklenen en yeni ders içerikleri, dokümanlar ve güncellemeler.',
    '/ogretmen-ajandasi/index.html': 'Öğretmenler için öğrenci takibi, sınav analizi, karne, ders programı ve akademik takvim içeren öğretmen ajandası.',
    '/ogretmen/beyaztahta.html': 'Akıllı Tahta ile çizim, yazı, kum havuzu ve ders araçlarını açın.',
    '/sinif-kaynaklari.html': 'Sınıf düzeyine göre yayınlanmış dokümanlar, videolar ve etkileşimli çalışma kağıtları.',
    '/ogretmen-araclari.html': 'Akıllı tahta ve tablet uyumlu öğretmen araçları merkezi: tahta, kronometre, çark, matematik, okuma, belge ve kaynak araçları.',
    '/hizli-okuma/index.html': 'Sınıfa özel metinlerle hızlı okuma, anlama ve sonuç takibi için hazırlanan merkez.',
    '/oyun/oyunlar.html': 'Eğitimi destekleyen öğretici oyunlar, tekrar çalışmaları ve eğlenceli etkinlikler.',
    '/sinav_sitesi/index.html': 'Sınıf düzeyine uygun online sınavlar, denemeler ve konu pekiştirme merkezi.',
    '/siniflar/1-sinif.html': '1. sınıf için okuma, matematik ve hayat bilgisi içeriklerini tek yerden keşfedin.',
    '/siniflar/2-sinif.html': '2. sınıf için Türkçe, matematik ve hayat bilgisi içeriklerini tek yerden keşfedin.',
    '/siniflar/3-sinif.html': '3. sınıf için Türkçe, matematik, hayat bilgisi ve fen bilimleri içeriklerini keşfedin.',
    '/siniflar/4-sinif.html': '4. sınıf için Türkçe, matematik, sosyal bilgiler ve fen bilimleri içeriklerini keşfedin.',
    '/siniflar/ortaokul.html': '5, 6 ve 7. sınıf ortaokul ders içerikleri, sınavlar ve konu destek sayfaları.',
    '/ders.html': 'Sınıf ve derse göre yönlendirilmiş içerikler, PDF dokümanlar ve destek araçları.',
    '/dokuman.html': 'Ders bazlı PDF dokümanları görüntüleyin, inceleyin ve çalışma akışını destekleyin.',
    '/calisma-kagidi.html': 'Etkileşimli çalışma kağıtlarını çözün, sonuçlarınızı görün ve öğrenmeyi pekiştirin.',
    '/404.html': 'Aradığınız sayfa bulunamadı. Kemal Öğretmenim ana sayfasına veya iletişim sayfasına dönebilirsiniz.',
  };
  const analyticsState = {
    initialized: false,
    sessionId: '',
    viewId: '',
    pageStartedAt: 0,
    visibleStartedAt: 0,
    visibleMs: 0,
    finishSent: false,
    heartbeatTimer: 0,
  };
  const siteSearchState = {
    bound: false,
    loading: false,
    items: null,
    query: '',
    filters: { grade: '', type: '' },
  };
  const SEARCH_QUERY_SRC = '/js/site-search-query.js?v=20261218';
  const SEARCH_GRADE_CHIPS = [['', 'Tüm sınıflar'], ['1', '1. sınıf'], ['2', '2. sınıf'], ['3', '3. sınıf'], ['4', '4. sınıf'], ['orta', 'Ortaokul']];
  const SEARCH_TYPE_CHIPS = [['', 'Tüm türler'], ['game', 'Oyun'], ['exam', 'Sınav ve test'], ['reading', 'Okuma'], ['document', 'Doküman'], ['video', 'Video']];
  let siteSearchReturnFocus = null;
  let homeDockState = 'hidden';
  let contentFeedScriptPromise = null;
  let contentReactionsScriptPromise = null;
  let contentSavesScriptPromise = null;
  let userAuthScriptPromise = null;

  function safeTrim(value) {
    return String(value || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function escHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escAttr(value) {
    return escHtml(value).replace(/'/g, '&#39;');
  }

  function clampText(value, maxLength) {
    const text = safeTrim(value);
    if (!maxLength || text.length <= maxLength) {
      return text;
    }
    return text.slice(0, Math.max(0, maxLength - 1)).trim() + '…';
  }

  function ensureHead() {
    return document.head || document.getElementsByTagName('head')[0] || null;
  }

  function ensureMeta(attrName, attrValue) {
    const head = ensureHead();
    if (!head) {
      return null;
    }

    let selector = 'meta[' + attrName + '="' + attrValue.replace(/"/g, '\\"') + '"]';
    let tag = head.querySelector(selector);
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute(attrName, attrValue);
      head.appendChild(tag);
    }
    return tag;
  }

  function ensureLink(relValue) {
    const head = ensureHead();
    if (!head) {
      return null;
    }

    let link = head.querySelector('link[rel="' + relValue + '"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', relValue);
      head.appendChild(link);
    }
    return link;
  }

  function readMetaContent(attrName, attrValue) {
    const head = ensureHead();
    if (!head) {
      return '';
    }
    const tag = head.querySelector('meta[' + attrName + '="' + attrValue.replace(/"/g, '\\"') + '"]');
    return tag && tag.content ? safeTrim(tag.content) : '';
  }

  function createUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(char) {
      const random = Math.random() * 16 | 0;
      const value = char === 'x' ? random : (random & 0x3 | 0x8);
      return value.toString(16);
    });
  }

  function sanitizeUrl(inputUrl) {
    let parsed;

    try {
      parsed = new URL(inputUrl || window.location.href, SITE_ORIGIN);
    } catch (error) {
      parsed = new URL(window.location.pathname || '/', SITE_ORIGIN);
    }

    const clean = new URL(parsed.pathname + parsed.search, SITE_ORIGIN);
    TRACKING_PARAM_KEYS.forEach(function(key) {
      clean.searchParams.delete(key);
    });

    if (clean.pathname === '/index.html') {
      clean.pathname = '/';
    }

    clean.hash = '';
    return clean;
  }

  function getCanonicalPath() {
    const clean = sanitizeUrl(window.location.href);
    return clean.pathname + clean.search;
  }

  function guessSeoDescription(pathname) {
    const existing = readMetaContent('name', 'description');
    if (existing) {
      return existing;
    }

    if (SEO_DESCRIPTION_MAP[pathname]) {
      return SEO_DESCRIPTION_MAP[pathname];
    }

    const lead =
      document.querySelector('.hero p') ||
      document.querySelector('.subject-lead') ||
      document.querySelector('.sec-sub') ||
      document.querySelector('main p') ||
      document.querySelector('p');

    if (lead && lead.textContent) {
      return clampText(lead.textContent, 170);
    }

    return SEO_DESCRIPTION_MAP['/'];
  }

  function setMetaContent(attrName, attrValue, content) {
    const tag = ensureMeta(attrName, attrValue);
    if (tag) {
      tag.setAttribute('content', content);
    }
  }

  function updateSeo(options) {
    const cleanUrl = sanitizeUrl(options && options.url ? options.url : window.location.href);
    const path = cleanUrl.pathname;
    const title = safeTrim(options && options.title ? options.title : document.title || SITE_NAME) || SITE_NAME;
    const description = clampText(
      options && options.description ? options.description : guessSeoDescription(path),
      170
    );
    const robots = options && options.robots
      ? options.robots
      : (readMetaContent('name', 'robots') || (path === '/404.html' ? 'noindex,follow' : 'index,follow,max-image-preview:large'));

    setMetaContent('name', 'description', description);
    setMetaContent('name', 'robots', robots);
    setMetaContent('property', 'og:locale', 'tr_TR');
    setMetaContent('property', 'og:type', 'website');
    setMetaContent('property', 'og:title', title);
    setMetaContent('property', 'og:description', description);
    setMetaContent('property', 'og:url', cleanUrl.toString());
    setMetaContent('property', 'og:site_name', SITE_NAME);
    const shareImage = shareImageFor(path);
    setMetaContent('property', 'og:image', shareImage);
    setMetaContent('property', 'og:image:width', '1200');
    setMetaContent('property', 'og:image:height', '630');
    setMetaContent('name', 'twitter:card', 'summary_large_image');
    setMetaContent('name', 'twitter:title', title);
    setMetaContent('name', 'twitter:description', description);
    setMetaContent('name', 'twitter:image', shareImage);
    // Ana ekrana ekleme (PWA) için uygulama bildirimi ve iPhone/iPad simgesi.
    const manifest = ensureLink('manifest');
    if (manifest && !manifest.getAttribute('href')) manifest.setAttribute('href', '/manifest.webmanifest');
    const touchIcon = ensureLink('apple-touch-icon');
    if (touchIcon && !touchIcon.getAttribute('href')) touchIcon.setAttribute('href', '/gorseller/uygulama/apple-touch-icon.png');
    const appearance = window.kemalTheme ? window.kemalTheme.getResolvedTheme() : 'light';
    setMetaContent('name', 'theme-color', appearance === 'dark' ? '#151a27' : '#fafaf7');
    setMetaContent('name', 'color-scheme', appearance);

    const canonical = ensureLink('canonical');
    if (canonical) {
      canonical.setAttribute('href', cleanUrl.toString());
    }

    return {
      title: title,
      description: description,
      url: cleanUrl.toString(),
      path: path,
    };
  }

  function injectHomeSchema() {
    const cleanUrl = sanitizeUrl(window.location.href);
    if (cleanUrl.pathname !== '/') {
      return;
    }

    const head = ensureHead();
    if (!head) {
      return;
    }

    const payload = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Organization',
          '@id': SITE_ORIGIN + '/#organization',
          name: SITE_NAME,
          url: SITE_ORIGIN,
          logo: DEFAULT_OG_IMAGE,
          sameAs: [
            'https://instagram.com/kemalkogretmenim',
            'https://youtube.com/@kemalkogretmenim',
            'https://twitter.com/kemalkogretmen',
          ],
        },
        {
          '@type': 'WebSite',
          '@id': SITE_ORIGIN + '/#website',
          url: SITE_ORIGIN,
          name: SITE_NAME,
          inLanguage: 'tr-TR',
          publisher: {
            '@id': SITE_ORIGIN + '/#organization',
          },
        },
      ],
    };

    let schemaTag = document.getElementById('kemal-home-schema');
    if (!schemaTag) {
      schemaTag = document.createElement('script');
      schemaTag.type = 'application/ld+json';
      schemaTag.id = 'kemal-home-schema';
      head.appendChild(schemaTag);
    }

    schemaTag.textContent = JSON.stringify(payload);
  }

  function initSeo() {
    const state = updateSeo();
    injectHomeSchema();
    return state;
  }

  function readStoredJson(key) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function writeStoredJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* no-op */
    }
  }

  function isTrackingEnabled() {
    const protocol = String(window.location.protocol || '').toLowerCase();
    const host = String(window.location.hostname || '').toLowerCase();

    if (isLocalActivity() || document.body?.dataset.kemalAnalytics === 'off' || !/^https?:$/.test(protocol)) {
      return false;
    }

    return !!PRODUCTION_HOSTS[host];
  }

  function getAnalyticsSessionId() {
    const storageKey = 'kemal_site_analytics_session';
    const ttlMs = 30 * 60 * 1000;
    const now = Date.now();
    const existing = readStoredJson(storageKey);

    if (existing && existing.id && existing.lastSeenAt && (now - Number(existing.lastSeenAt)) < ttlMs) {
      writeStoredJson(storageKey, {
        id: existing.id,
        lastSeenAt: now,
      });
      return existing.id;
    }

    const nextId = createUuid();
    writeStoredJson(storageKey, {
      id: nextId,
      lastSeenAt: now,
    });
    return nextId;
  }

  function touchAnalyticsSession() {
    const storageKey = 'kemal_site_analytics_session';
    if (!analyticsState.sessionId) {
      return;
    }
    writeStoredJson(storageKey, {
      id: analyticsState.sessionId,
      lastSeenAt: Date.now(),
    });
  }

  function parseReferrer() {
    const raw = String(document.referrer || '');
    if (!raw) {
      return {
        referrer: '',
        referrerHost: '',
      };
    }

    try {
      const parsed = new URL(raw);
      const referrerHost = parsed.hostname && PRODUCTION_HOSTS[parsed.hostname]
        ? 'site-ici'
        : parsed.hostname;
      return {
        referrer: parsed.origin + parsed.pathname,
        referrerHost: referrerHost || '',
      };
    } catch (error) {
      return {
        referrer: '',
        referrerHost: '',
      };
    }
  }

  function getActiveSeconds() {
    const currentVisibleMs = analyticsState.visibleStartedAt
      ? (Date.now() - analyticsState.visibleStartedAt)
      : 0;
    const totalMs = analyticsState.visibleMs + currentVisibleMs;
    return Math.min(21600, Math.max(0, totalMs / 1000));
  }

  function getOpenSeconds() {
    return Math.min(21600, Math.max(0, (Date.now() - analyticsState.pageStartedAt) / 1000));
  }

  function buildAnalyticsPayload(eventType, extra) {
    const cleanUrl = sanitizeUrl(extra && extra.url ? extra.url : window.location.href);
    const referrer = parseReferrer();
    const liveUrl = new URL(window.location.href);

    return {
      view_id: analyticsState.viewId,
      session_id: analyticsState.sessionId,
      event_type: eventType,
      page_url: cleanUrl.toString(),
      page_path: cleanUrl.pathname + cleanUrl.search,
      page_title: clampText(extra && extra.title ? extra.title : document.title, 200),
      referrer: referrer.referrer,
      referrer_host: referrer.referrerHost,
      utm_source: liveUrl.searchParams.get('utm_source') || '',
      utm_medium: liveUrl.searchParams.get('utm_medium') || '',
      utm_campaign: liveUrl.searchParams.get('utm_campaign') || '',
      screen_width: window.screen && window.screen.width ? Number(window.screen.width) : null,
      screen_height: window.screen && window.screen.height ? Number(window.screen.height) : null,
      language: navigator.language || 'tr-TR',
      timezone: (Intl.DateTimeFormat().resolvedOptions().timeZone || ''),
      active_seconds: typeof (extra && extra.activeSeconds) === 'number'
        ? Number(extra.activeSeconds.toFixed(2))
        : null,
      event_payload: Object.assign({
        open_seconds: Number(getOpenSeconds().toFixed(2)),
      }, extra && extra.payload ? extra.payload : {}),
    };
  }

  function sendAnalyticsEvent(eventType, extra, keepalive) {
    if (!analyticsState.sessionId || !analyticsState.viewId) {
      return Promise.resolve();
    }

    touchAnalyticsSession();

    return fetch('https://mwxcvlyrkptxrwgkmqum.supabase.co/rest/v1/site_analytics_events', {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      keepalive: !!keepalive,
      headers: {
        apikey: 'sb_publishable__nk391uzfRC4bg3HQFHjlA_tH5kzmDY',
        Authorization: 'Bearer sb_publishable__nk391uzfRC4bg3HQFHjlA_tH5kzmDY',
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(buildAnalyticsPayload(eventType, extra)),
    }).catch(function() {
      /* no-op */
    });
  }

  function trackGameEvent(eventType, options) {
    const allowedEvents = ['game_start', 'game_complete'];
    if (!allowedEvents.includes(eventType) || !options || !options.url) {
      return Promise.resolve();
    }

    let gameUrl;
    try {
      gameUrl = new URL(options.url, window.location.origin);
    } catch (error) {
      return Promise.resolve();
    }
    if (gameUrl.origin !== window.location.origin || gameUrl.pathname.indexOf('/oyun/') !== 0) {
      return Promise.resolve();
    }
    if (/^\/oyun\/(roket-arena-3d|ritmik-yilan-3d)(?:\.html)?$/.test(gameUrl.pathname)) {
      return Promise.resolve();
    }

    return sendAnalyticsEvent(eventType, {
      url: gameUrl.toString(),
      title: options.title || 'Eğitim Oyunu',
      payload: {
        game_id: safeTrim(options.gameId || gameUrl.pathname.replace(/^\/oyun\//, '').replace(/\.html$/, '')),
        source: safeTrim(options.source || 'game_page'),
      },
    }, true);
  }

  function getPopularGames(options) {
    const days = Math.max(7, Math.min(Number(options && options.days) || 30, 90));
    const limit = Math.max(1, Math.min(Number(options && options.limit) || 3, 12));
    return fetch('https://mwxcvlyrkptxrwgkmqum.supabase.co/rest/v1/rpc/get_popular_games', {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      headers: {
        apikey: 'sb_publishable__nk391uzfRC4bg3HQFHjlA_tH5kzmDY',
        Authorization: 'Bearer sb_publishable__nk391uzfRC4bg3HQFHjlA_tH5kzmDY',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ days: days, limit_count: limit }),
    }).then(function(response) {
      if (!response.ok) {
        throw new Error('Popular games request failed');
      }
      return response.json();
    }).then(function(rows) {
      return Array.isArray(rows) ? rows : [];
    });
  }

  function syncVisibilityState() {
    if (document.visibilityState === 'hidden') {
      if (analyticsState.visibleStartedAt) {
        analyticsState.visibleMs += (Date.now() - analyticsState.visibleStartedAt);
        analyticsState.visibleStartedAt = 0;
      }
      touchAnalyticsSession();
      return;
    }

    if (!analyticsState.visibleStartedAt) {
      analyticsState.visibleStartedAt = Date.now();
    }
    touchAnalyticsSession();
  }

  function sendPageLeaveOnce(reason) {
    if (!analyticsState.initialized || analyticsState.finishSent) {
      return;
    }

    analyticsState.finishSent = true;
    syncVisibilityState();
    sendAnalyticsEvent('page_leave', {
      activeSeconds: getActiveSeconds(),
      payload: {
        reason: reason || 'pagehide',
      },
    }, true);
  }

  function initAnalytics() {
    if (analyticsState.initialized || !isTrackingEnabled()) {
      return;
    }

    analyticsState.initialized = true;
    analyticsState.sessionId = getAnalyticsSessionId();
    analyticsState.viewId = createUuid();
    analyticsState.pageStartedAt = Date.now();
    analyticsState.visibleMs = 0;
    analyticsState.finishSent = false;
    analyticsState.visibleStartedAt = document.visibilityState === 'hidden' ? 0 : Date.now();

    window.setTimeout(function() {
      if (!analyticsState.finishSent) {
        sendAnalyticsEvent('page_view');
      }
    }, 300);

    document.addEventListener('visibilitychange', syncVisibilityState, { passive: true });
    window.addEventListener('pagehide', function() {
      sendPageLeaveOnce('pagehide');
    });
    window.addEventListener('beforeunload', function() {
      sendPageLeaveOnce('beforeunload');
    });

    analyticsState.heartbeatTimer = window.setInterval(function() {
      touchAnalyticsSession();
    }, 60000);
  }

  function initGameProgressTracking() {
    if (isLocalActivity()) return;
    const path = String(window.location.pathname || '').toLowerCase();
    if (path.indexOf('/oyun/') !== 0 || path === '/oyun/oyunlar.html' || path === '/oyun/iframe-oyun.html') {
      return;
    }

    let startTracked = false;
    let completionTracked = false;
    const gameOptions = {
      url: window.location.href,
      title: document.title,
      gameId: path.replace(/^\/oyun\//, '').replace(/\.html$/, ''),
    };
    function trackStart(source) {
      if (startTracked) return;
      startTracked = true;
      trackGameEvent('game_start', Object.assign({}, gameOptions, { source: source || 'game_interaction' }));
    }

    document.addEventListener('pointerdown', function(event) {
      if (event.target && typeof event.target.closest === 'function' && event.target.closest('main, [role="main"], canvas, .game-container, .oyun-alani')) {
        trackStart('game_interaction');
      }
    }, { capture: true, passive: true });
    document.addEventListener('keydown', function(event) {
      if (!event.metaKey && !event.ctrlKey && !event.altKey) trackStart('game_keyboard');
    }, { capture: true });
    window.addEventListener('kemal-game-complete', function(event) {
      if (completionTracked) return;
      completionTracked = true;
      const detail = event && event.detail ? event.detail : {};
      trackStart('game_complete');
      trackGameEvent('game_complete', Object.assign({}, gameOptions, {
        source: detail.source || 'game_complete',
      }));
    });
  }

  function fallbackDefaults() {
    return {
      menuBadges: {},
      duyurular: [],
      onecikarlar: [],
      yeniIcerikler: [],
      hizliErisim: [],
      hakkimda: {
        isim: 'Kemal Öğretmen',
        unvan: '',
        metin: '',
        istatistikler: [],
      },
      ekMenuler: [],
    };
  }

  function getSyncData() {
    if (!window.kemalSiteStore) {
      return fallbackDefaults();
    }
    return window.kemalSiteStore.getCurrentDataSync();
  }

  function normalizeGradeKey(value) {
    const key = String(value || '').trim();
    if (GRADE_META[key]) {
      return key;
    }
    if (key === 'ortaokul') {
      return '5';
    }
    return '';
  }

  function normalizeSubjectKey(value) {
    const raw = String(value || '').trim().toLowerCase();
    return SUBJECT_ALIASES[raw] || raw;
  }

  function buildSubjectUrl(grade, subject) {
    const safeGrade = normalizeGradeKey(grade);
    const safeSubject = normalizeSubjectKey(subject);

    if (!safeGrade || !safeSubject) {
      return '#';
    }

    return '/ders.html?sinif=' + encodeURIComponent(safeGrade) + '&ders=' + encodeURIComponent(safeSubject);
  }

  function findDynamicSubject(grade, subject) {
    const safeGrade = normalizeGradeKey(grade);
    const safeSubject = normalizeSubjectKey(subject);
    return dynamicNavItems.find(function(item) {
      return normalizeGradeKey(item.sinif) === safeGrade && normalizeSubjectKey(item.ders_key) === safeSubject;
    }) || dynamicNavItems.find(function(item) {
      return normalizeSubjectKey(item.ders_key) === safeSubject;
    }) || null;
  }

  function stripGradePrefix(label, gradeLabel) {
    const cleanLabel = String(label || '').trim();
    const cleanGrade = String(gradeLabel || '').trim();
    if (cleanGrade && cleanLabel.toLowerCase().indexOf(cleanGrade.toLowerCase()) === 0) {
      return cleanLabel.slice(cleanGrade.length).replace(/^[-\s.]+/, '').trim() || cleanLabel;
    }
    return cleanLabel;
  }

  function getSubjectPageData(grade, subject) {
    const safeGrade = normalizeGradeKey(grade);
    const safeSubject = normalizeSubjectKey(subject);
    const gradeMeta = GRADE_META[safeGrade];
    const dynamicSubject = findDynamicSubject(safeGrade, safeSubject);
    const subjectMeta = SUBJECT_META[safeSubject] || (dynamicSubject ? {
      label: stripGradePrefix(dynamicSubject.label, gradeMeta ? gradeMeta.label : ''),
      icon: dynamicSubject.icon || '📄',
      color: gradeMeta ? gradeMeta.color : '#6C3DED',
      description: dynamicSubject.label + ' için eklenen dokümanlar, bağlantılar ve sınıf içeriği bu sayfada toplanır.',
      focus: 'Bu ders için eklenen PDF dokümanlar ve güncel içerikler',
      features: [
        'Üst menüden doğrudan erişilebilir ders sayfası',
        'Doküman yönetiminden eklenen PDF içeriklerle otomatik beslenir',
        'Sınıf paneli ve ana site akışıyla birlikte çalışır',
      ],
    } : null);

    if (!gradeMeta || !subjectMeta) {
      return null;
    }

    const title = gradeMeta.label + ' ' + subjectMeta.label;
    const tertiaryHref = Number(safeGrade) >= 5 ? '/sinav_sitesi/index.html' : '/yeni.html';
    const tertiaryLabel = Number(safeGrade) >= 5 ? 'Sınav Merkezi' : 'Yeni İçerikler';
    const tertiaryIcon = Number(safeGrade) >= 5 ? '📝' : '🌟';

    return {
      grade: safeGrade,
      subject: safeSubject,
      title,
      icon: subjectMeta.icon,
      color: subjectMeta.color || gradeMeta.color,
      ribbon: gradeMeta.ribbon,
      description: subjectMeta.description,
      focus: subjectMeta.focus,
      features: subjectMeta.features || [],
      panelHref: gradeMeta.panelHref,
      panelLabel: gradeMeta.panelLabel,
      gradeLabel: gradeMeta.label,
      actions: [
        {
          label: gradeMeta.panelLabel,
          href: gradeMeta.panelHref,
          emoji: '🏠',
          tone: 'purple',
          description: 'Sınıfın tüm içerik akışına geri dön.',
        },
        {
          label: 'Hızlı Okuma Merkezi',
          href: '/hizli-okuma/index.html',
          emoji: '📖',
          tone: 'coral',
          description: 'Akıcılık ve dikkat çalışmalarıyla destekle.',
        },
        {
          label: 'Eğitim Oyunları',
          href: '/oyun/oyunlar.html',
          emoji: '🎮',
          tone: 'teal',
          description: 'Dersi oyunlaştırılmış etkinliklerle pekiştir.',
        },
        {
          label: tertiaryLabel,
          href: tertiaryHref,
          emoji: tertiaryIcon,
          tone: 'yellow',
          description: 'Güncel eklenen içerik ve araçlara hızlı ulaş.',
        },
      ],
      support: [
        'Bu ders için eski kırık bağlantılar yeni bir merkezde toplandı.',
        'Yeni içerikler eklendikçe aynı rota üzerinden erişilebilir olacak.',
        'Sınıf paneli, hızlı okuma ve oyunlar arasında tek tıkla geçiş yapabilirsin.',
      ],
    };
  }

  function getGradeMenuSections() {
    function getItemGrade(item) {
      if (item && item.grade) {
        return normalizeGradeKey(item.grade);
      }
      try {
        const query = String(item && item.href ? item.href : '').split('?')[1] || '';
        return normalizeGradeKey(new URLSearchParams(query).get('sinif'));
      } catch (error) {
        return '';
      }
    }

    function insertDynamicItem(section, item) {
      const grade = normalizeGradeKey(item.sinif);
      const href = buildSubjectUrl(grade, item.ders_key);
      if (href === '#') return;
      const exists = section.items.some(function(existing) { return existing.href === href; });
      if (exists) return;

      const menuItem = { href: href, label: item.label, icon: item.icon || '📄', grade: grade };
      if (section.navKey !== 'ortaokul') {
        section.items.push(menuItem);
        return;
      }

      let insertAfterIndex = -1;
      section.items.forEach(function(existing, index) {
        if (getItemGrade(existing) === grade) {
          insertAfterIndex = index;
        }
      });

      if (insertAfterIndex >= 0) {
        section.items.splice(insertAfterIndex + 1, 0, menuItem);
      } else {
        section.items.push(menuItem);
      }
    }

    const sections = [
      {
        navKey: '1',
        gradeKey: '1',
        label: '1. Sınıf',
        badgeKey: '1sinif',
        items: [
          { href: GRADE_META['1'].panelHref, label: GRADE_META['1'].panelLabel, icon: '🏠', panel: true },
          { href: buildSubjectUrl('1', 'turkce'), label: 'Türkçe', icon: '📝' },
          { href: buildSubjectUrl('1', 'matematik'), label: 'Matematik', icon: '🔢' },
          { href: buildSubjectUrl('1', 'hayat-bilgisi'), label: 'Hayat Bilgisi', icon: '🌱' },
        ],
      },
      {
        navKey: '2',
        gradeKey: '2',
        label: '2. Sınıf',
        badgeKey: '2sinif',
        items: [
          { href: GRADE_META['2'].panelHref, label: GRADE_META['2'].panelLabel, icon: '🏠', panel: true },
          { href: buildSubjectUrl('2', 'turkce'), label: 'Türkçe', icon: '📝' },
          { href: buildSubjectUrl('2', 'matematik'), label: 'Matematik', icon: '🔢' },
          { href: buildSubjectUrl('2', 'hayat-bilgisi'), label: 'Hayat Bilgisi', icon: '🌱' },
        ],
      },
      {
        navKey: '3',
        gradeKey: '3',
        label: '3. Sınıf',
        badgeKey: '3sinif',
        items: [
          { href: GRADE_META['3'].panelHref, label: GRADE_META['3'].panelLabel, icon: '🏠', panel: true },
          { href: buildSubjectUrl('3', 'turkce'), label: 'Türkçe', icon: '📝' },
          { href: buildSubjectUrl('3', 'matematik'), label: 'Matematik', icon: '🔢' },
          { href: buildSubjectUrl('3', 'hayat-bilgisi'), label: 'Hayat Bilgisi', icon: '🌱' },
          { href: buildSubjectUrl('3', 'fen-bilimleri'), label: 'Fen Bilimleri', icon: '🔬' },
        ],
      },
      {
        navKey: '4',
        gradeKey: '4',
        label: '4. Sınıf',
        badgeKey: '4sinif',
        items: [
          { href: GRADE_META['4'].panelHref, label: GRADE_META['4'].panelLabel, icon: '🏠', panel: true },
          { href: buildSubjectUrl('4', 'turkce'), label: 'Türkçe', icon: '📝' },
          { href: buildSubjectUrl('4', 'matematik'), label: 'Matematik', icon: '🔢' },
          { href: buildSubjectUrl('4', 'sosyal-bilgiler'), label: 'Sosyal Bilgiler', icon: '🌍' },
          { href: buildSubjectUrl('4', 'fen-bilimleri'), label: 'Fen Bilimleri', icon: '🔬' },
        ],
      },
      {
        navKey: 'ortaokul',
        gradeKey: 'orta',
        label: 'Ortaokul',
        badgeKey: 'ortaokul',
        items: [
          { href: '/siniflar/ortaokul.html', label: 'Ortaokul Paneli', icon: '🏠', panel: true },
          { href: buildSubjectUrl('5', 'matematik'), label: '5. Sınıf Matematik', icon: '🔢' },
          { href: buildSubjectUrl('5', 'fen-bilimleri'), label: '5. Sınıf Fen', icon: '🔬' },
          { href: buildSubjectUrl('6', 'matematik'), label: '6. Sınıf Matematik', icon: '🔢' },
          { href: buildSubjectUrl('6', 'fen-bilimleri'), label: '6. Sınıf Fen', icon: '🔬' },
          { href: buildSubjectUrl('7', 'matematik'), label: '7. Sınıf Matematik', icon: '🔢' },
          { href: buildSubjectUrl('7', 'fen-bilimleri'), label: '7. Sınıf Fen', icon: '🔬' },
        ],
      },
    ];

    // Dinamik öğeleri statik sectionlara ekle
    if (dynamicNavItems.length) {
      dynamicNavItems.forEach(function(extra) {
        var section = sections.find(function(s) { return s.navKey === extra.nav_key; });
        if (!section) return;
        insertDynamicItem(section, extra);
      });
    }

    return sections;
  }

  function buildLegacyRouteMap() {
    const map = {
      '/sinav.html': '/sinav_sitesi/index.html',
      '/oyunlar.html': '/oyun/oyunlar.html',
      '/3_sinif/fen/fen.html': buildSubjectUrl('3', 'fen-bilimleri'),
      '/4_sinif/sosyal/sosyal.html': buildSubjectUrl('4', 'sosyal-bilgiler'),
      '/7_sinif/fen_bilimleri/matematik.html': buildSubjectUrl('7', 'matematik'),
      '/ortaokul/mat/matematik.html': buildSubjectUrl('5', 'matematik'),
    };

    [
      ['1', 'turkce', '/1_sinif/turkce/turkce.html'],
      ['1', 'matematik', '/1_sinif/matematik/matematik.html'],
      ['1', 'hayat-bilgisi', '/1_sinif/hayat_bilgisi/hayat_bilgisi.html'],
      ['2', 'okuma-anlama', '/2_sinif/okuma_anlama/okuma_anlama.html'],
      ['2', 'turkce', '/2_sinif/turkce/turkce.html'],
      ['2', 'matematik', '/2_sinif/matematik/matematik.html'],
      ['2', 'hayat-bilgisi', '/2_sinif/hayat_bilgisi/hayat_bilgisi.html'],
      ['3', 'okuma-anlama', '/3_sinif/okuma_anlama/okuma_anlama.html'],
      ['3', 'turkce', '/3_sinif/turkce/turkce.html'],
      ['3', 'matematik', '/3_sinif/matematik/matematik.html'],
      ['3', 'hayat-bilgisi', '/3_sinif/hayat_bilgisi/hayat_bilgisi.html'],
      ['3', 'fen-bilimleri', '/3_sinif/fen_bilimleri/fen_bilimleri.html'],
      ['4', 'okuma-anlama', '/4_sinif/okuma_anlama/okuma_anlama.html'],
      ['4', 'turkce', '/4_sinif/turkce/turkce.html'],
      ['4', 'matematik', '/4_sinif/matematik/matematik.html'],
      ['4', 'sosyal-bilgiler', '/4_sinif/sosyal_bilgiler/sosyal_bilgiler.html'],
      ['4', 'fen-bilimleri', '/4_sinif/fen_bilimleri/fen_bilimleri.html'],
      ['5', 'matematik', '/5_sinif/matematik/matematik.html'],
      ['5', 'fen-bilimleri', '/5_sinif/fen_bilimleri/fen_bilimleri.html'],
      ['6', 'matematik', '/6_sinif/matematik/matematik.html'],
      ['6', 'fen-bilimleri', '/6_sinif/fen_bilimleri/fen_bilimleri.html'],
      ['7', 'matematik', '/7_sinif/matematik/matematik.html'],
      ['7', 'fen-bilimleri', '/7_sinif/fen_bilimleri/fen_bilimleri.html'],
    ].forEach(function(entry) {
      map[entry[2]] = buildSubjectUrl(entry[0], entry[1]);
    });

    [
      '/1_sinif/oyun/oyunlar.html',
      '/2_sinif/oyun/oyunlar.html',
      '/3_sinif/oyun/oyunlar.html',
      '/4_sinif/oyun/oyunlar.html',
    ].forEach(function(pathname) {
      map[pathname] = '/oyun/oyunlar.html';
    });

    return map;
  }

  const LEGACY_ROUTE_MAP = buildLegacyRouteMap();

  function normalizePathname(pathname) {
    if (!pathname) {
      return '';
    }
    const cleaned = pathname.replace(/\/{2,}/g, '/');
    if (cleaned.length > 1 && cleaned.endsWith('/')) {
      return cleaned.slice(0, -1);
    }
    return cleaned;
  }

  function getLegacyRedirectPath(pathname) {
    const normalized = normalizePathname(pathname);
    return LEGACY_ROUTE_MAP[normalized] || '';
  }

  function repairLegacyLinks(scope) {
    const root = scope || document;

    root.querySelectorAll('a[href]').forEach(function(link) {
      const rawHref = link.getAttribute('href');
      if (!rawHref) {
        return;
      }

      if (
        rawHref.startsWith('#') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('tel:') ||
        rawHref.startsWith('javascript:') ||
        rawHref.startsWith('http://') ||
        rawHref.startsWith('https://')
      ) {
        return;
      }

      try {
        const parsed = new URL(rawHref, window.location.origin);
        if (parsed.origin !== window.location.origin) {
          return;
        }
        const redirect = getLegacyRedirectPath(parsed.pathname);
        if (!redirect) {
          return;
        }
        const target = new URL(redirect, window.location.origin);
        if (parsed.hash && !target.hash) {
          target.hash = parsed.hash;
        }
        link.setAttribute('href', target.pathname + target.search + target.hash);
      } catch (error) {
        /* no-op */
      }
    });
  }

  function ensureScript(src, globalName) {
    if (globalName && window[globalName]) {
      return Promise.resolve(window[globalName]);
    }

    function waitForExistingScript() {
      const existing = document.querySelector('script[src="' + src + '"]');
      if (!existing) {
        return null;
      }
      return new Promise(function(resolve, reject) {
        if (!globalName || window[globalName]) {
          resolve(globalName ? window[globalName] : true);
          return;
        }
        existing.addEventListener('load', function() {
          resolve(globalName ? window[globalName] : true);
        }, { once: true });
        existing.addEventListener('error', reject, { once: true });
      });
    }

    const pendingExisting = waitForExistingScript();
    if (pendingExisting) {
      return pendingExisting;
    }

    if (document.readyState === 'loading') {
      return new Promise(function(resolve, reject) {
        document.addEventListener('DOMContentLoaded', function() {
          const lateExisting = waitForExistingScript();
          if (lateExisting) {
            lateExisting.then(resolve, reject);
            return;
          }
          ensureScript(src, globalName).then(resolve, reject);
        }, { once: true });
      });
    }

    const existing = document.querySelector('script[src="' + src + '"]');
    if (existing) {
      return new Promise(function(resolve, reject) {
        if (!globalName || window[globalName]) {
          resolve(globalName ? window[globalName] : true);
          return;
        }
        existing.addEventListener('load', function() {
          resolve(globalName ? window[globalName] : true);
        }, { once: true });
        existing.addEventListener('error', reject, { once: true });
      });
    }

    return new Promise(function(resolve, reject) {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = function() {
        resolve(globalName ? window[globalName] : true);
      };
      script.onerror = reject;
      document.body.appendChild(script);
    });
  }

  function ensureContentFeed() {
    if (window.kemalContentFeed) {
      return Promise.resolve(window.kemalContentFeed);
    }
    if (!contentFeedScriptPromise) {
      contentFeedScriptPromise = ensureScript('/js/content-feed.js', 'kemalContentFeed');
    }
    return contentFeedScriptPromise;
  }

  function ensureContentReactions() {
    if (window.kemalContentReactions) {
      return Promise.resolve(window.kemalContentReactions);
    }
    if (!contentReactionsScriptPromise) {
      contentReactionsScriptPromise = ensureScript('/js/content-reactions.js', 'kemalContentReactions')
        .catch(function() {
          return null;
        });
    }
    return contentReactionsScriptPromise;
  }

  function ensureContentSaves() {
    if (window.kemalContentSaves) {
      return Promise.resolve(window.kemalContentSaves);
    }
    if (!contentSavesScriptPromise) {
      contentSavesScriptPromise = ensureScript('/js/content-saves.js', 'kemalContentSaves')
        .catch(function() {
          return null;
        });
    }
    return contentSavesScriptPromise;
  }

  function scanContentControls(root) {
    if (isLocalActivity()) return;
    ensureContentReactions().then(function(api) {
      if (api && typeof api.scheduleScan === 'function') api.scheduleScan(root || document);
    });
    ensureContentSaves().then(function(api) {
      if (api && typeof api.scheduleScan === 'function') api.scheduleScan(root || document);
    });
  }

  function ensureUserAuth() {
    if (window.kemalUserAuth) {
      return Promise.resolve(window.kemalUserAuth);
    }
    if (!userAuthScriptPromise) {
      userAuthScriptPromise = ensureScript('/js/user-auth.js?v=20261218-ata', 'kemalUserAuth')
        .catch(function() {
          return null;
        });
    }
    return userAuthScriptPromise;
  }

  function getStaticSearchItems() {
    return [
      { uid: 'static:home', title: 'Ana Sayfa', href: '/index.html', icon: '🏠', gradeLabel: 'Genel', subjectLabel: 'Başlangıç', contentTypeLabel: 'Sayfa' },
      { uid: 'static:latest', title: 'Yeni İçerikler', href: '/yeni.html', icon: '🌟', gradeLabel: 'Genel', subjectLabel: 'Güncel', contentTypeLabel: 'Liste' },
      { uid: 'static:reading', title: 'Hızlı Okuma Merkezi', href: '/hizli-okuma/index.html', icon: '📖', gradeLabel: '1-8. Sınıf', subjectLabel: 'Okuma Anlama', contentTypeLabel: 'Merkez' },
      { uid: 'static:reading-academy', title: 'Okuma ve Anlama Akademisi', href: '/hizli-okuma/akademi.html', icon: '📚', gradeLabel: '1-8. Sınıf', subjectLabel: 'Akıcı Okuma, Dikkat, Anlama', contentTypeLabel: 'Alıştırma' },
      { uid: 'static:games', title: 'Eğitim Oyunları', href: '/oyun/oyunlar.html', icon: '🎮', gradeLabel: 'Genel', subjectLabel: 'Oyunlar', contentTypeLabel: 'Merkez' },
      { uid: 'static:exams', title: 'Sınav Merkezi', href: '/sinav_sitesi/index.html', icon: '📝', gradeLabel: '1-8. Sınıf', subjectLabel: 'Deneme ve Test', contentTypeLabel: 'Merkez' },
      { uid: 'static:bilsem', title: 'BİLSEM Denemeleri', href: '/bilsem/index.html', icon: '🧩', gradeLabel: '1-3. Sınıf', subjectLabel: 'BİLSEM Hazırlık', contentTypeLabel: 'Merkez' },
      { uid: 'static:reading-fluency', title: 'Sesli Okuma Ölçümü', href: '/ogretmen/sesli-okuma.html', icon: '🗣️', gradeLabel: 'Öğretmen', subjectLabel: 'Okuma akıcılığı, doğru kelime/dakika', contentTypeLabel: 'Araç' },
      { uid: 'static:activity-builder', title: 'Etkinlik Oluşturucu', href: '/ogretmen/etkinlik-olusturucu.html', icon: '🧩', gradeLabel: 'Öğretmen', subjectLabel: 'Eşleştirme, hafıza kartı, test, çark', contentTypeLabel: 'Araç' },
      { uid: 'static:special-days', title: 'Belirli Gün ve Haftalar', href: '/belirli-gunler.html', icon: '📅', gradeLabel: 'Genel', subjectLabel: 'Okul takvimi, 23 Nisan, 18 Mart, Atatürk Haftası', contentTypeLabel: 'Takvim' },
      { uid: 'static:class-resources', title: 'Sınıf Kaynakları', href: '/sinif-kaynaklari.html', icon: '📚', gradeLabel: '1-8. Sınıf', subjectLabel: 'Doküman ve Çalışma', contentTypeLabel: 'Merkez' },
      { uid: 'static:smart-board', title: 'Akıllı Tahta', href: '/ogretmen/beyaztahta.html', icon: '🖊️', gradeLabel: 'Öğretmen', subjectLabel: 'Akıllı Tahta', contentTypeLabel: 'Araç' },
      { uid: 'static:tools', title: 'Öğretmen Araçları', href: '/ogretmen-araclari.html', icon: '⏱️', gradeLabel: 'Öğretmen', subjectLabel: 'Araçlar', contentTypeLabel: 'Sayfa' },
      { uid: 'static:science-lab', title: 'Fen Laboratuvarı', href: '/ogretmen/fen-laboratuvari.html', icon: '🧪', gradeLabel: 'Genel', subjectLabel: 'Fen Bilimleri', contentTypeLabel: 'Merkez' },
      { uid: 'static:digestion', title: 'Sindirim Sistemi Simülasyonu', href: '/ogretmen/sindirim-sistemi-3d.html', icon: '🧬', grades: ['7'], gradeLabel: '7. Sınıf', subjectLabel: 'Fen Bilimleri, İnsan Vücudu', contentTypeLabel: 'Simülasyon' },
      { uid: 'static:focus-strip', title: 'Odak Şeridi', href: '/ogretmen/odak-seridi.html', icon: '🎯', gradeLabel: 'Öğretmen', subjectLabel: 'Okuma Takibi', contentTypeLabel: 'Araç' },
      { uid: 'static:word-search', title: 'Kelime Avı Atölyesi', href: '/ogretmen/kelime-avi.html', icon: '🔎', gradeLabel: 'Öğretmen', subjectLabel: 'Bulmaca', contentTypeLabel: 'Araç' },
      { uid: 'static:poster-printer', title: 'Poster Yazıcı', href: '/ogretmen/poster-yazici.html', icon: '🖨️', gradeLabel: 'Öğretmen', subjectLabel: 'PDF ve Baskı', contentTypeLabel: 'Araç' },
      { uid: 'static:rocket-arena', title: 'Roket Arena 3D', href: '/oyun/roket-arena-3d.html', icon: '🚗', grades: ['2', '3', '4'], gradeLabel: '2–4. Sınıf', subjectLabel: 'Yuvarlama', contentTypeLabel: 'Oyun' },
      { uid: 'static:rhythmic-snake', title: 'Ritmik Yılan 3D', href: '/oyun/ritmik-yilan-3d.html', icon: '🐍', grades: ['1', '2', '3', '4'], gradeLabel: 'İlkokul', subjectLabel: 'Ritmik Sayma', contentTypeLabel: 'Oyun' },
      { uid: 'static:number-writing', title: 'Sayı Yazma Atölyesi', href: '/ogretmen/sayi-yazma-atolyesi.html', icon: '✏️', gradeLabel: '1. Sınıf', subjectLabel: 'Sayı Yazma', contentTypeLabel: 'Araç' },
      { uid: 'static:certificate-studio', title: 'Belge ve Sertifika Stüdyosu', href: '/ogretmen/belge-studyo.html', icon: '🏅', gradeLabel: 'Öğretmen', subjectLabel: 'Belge Tasarımı', contentTypeLabel: 'Araç' },
      { uid: 'static:agenda', title: 'Öğretmen Ajandası', href: '/ogretmen-ajandasi/index.html', icon: '📒', gradeLabel: 'Öğretmen', subjectLabel: 'Ajanda ve Takip', contentTypeLabel: 'Araç' },
      { uid: 'static:about', title: 'Hakkımda', href: '/hakkimda.html', icon: '👨‍🏫', gradeLabel: 'Genel', subjectLabel: 'Kemal Öğretmen', contentTypeLabel: 'Sayfa' },
      { uid: 'static:contact', title: 'İletişim', href: '/iletisim.html', icon: '✉️', gradeLabel: 'Genel', subjectLabel: 'Destek', contentTypeLabel: 'Sayfa' },
      { uid: 'static:grade1', title: '1. Sınıf Paneli', href: '/siniflar/1-sinif.html', icon: '📕', gradeLabel: '1. Sınıf', subjectLabel: 'Panel', contentTypeLabel: 'Sınıf' },
      { uid: 'static:grade2', title: '2. Sınıf Paneli', href: '/siniflar/2-sinif.html', icon: '📗', gradeLabel: '2. Sınıf', subjectLabel: 'Panel', contentTypeLabel: 'Sınıf' },
      { uid: 'static:grade3', title: '3. Sınıf Paneli', href: '/siniflar/3-sinif.html', icon: '📘', gradeLabel: '3. Sınıf', subjectLabel: 'Panel', contentTypeLabel: 'Sınıf' },
      { uid: 'static:grade4', title: '4. Sınıf Paneli', href: '/siniflar/4-sinif.html', icon: '📙', gradeLabel: '4. Sınıf', subjectLabel: 'Panel', contentTypeLabel: 'Sınıf' },
      { uid: 'static:middle', title: 'Ortaokul Paneli', href: '/siniflar/ortaokul.html', icon: '🎒', gradeLabel: '5-8. Sınıf', subjectLabel: 'Panel', contentTypeLabel: 'Sınıf' },
    ];
  }

  function normalizeSearchText(value) {
    return safeTrim(value)
      .toLocaleLowerCase('tr-TR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function itemSearchBlob(item) {
    return normalizeSearchText([
      item.title,
      item.gradeLabel,
      item.subjectLabel,
      item.contentTypeLabel,
      item.sourceLabel,
      item.href,
    ].join(' '));
  }

  function getLockedStudentGrade() {
    return window.kemalUserAuth && typeof window.kemalUserAuth.getStudentGradeLevel === 'function'
      ? window.kemalUserAuth.getStudentGradeLevel()
      : null;
  }

  function itemMatchesLockedGrade(item, lockedGrade) {
    if (!lockedGrade || !item) return true;
    if (window.kemalContentFeed && typeof window.kemalContentFeed.isPublicItem === 'function' && window.kemalContentFeed.isPublicItem(item)) {
      return true;
    }
    const grades = Array.isArray(item.grades) ? item.grades : (item.grade ? [item.grade] : []);
    if (!grades.length && !item.gradeLabel) return true;
    return grades.some(function(grade) {
      return String(grade) === String(lockedGrade);
    }) || String(item.gradeLabel || '').indexOf(String(lockedGrade) + '.') === 0;
  }

  async function loadSiteSearchItems() {
    if (siteSearchState.items) {
      return siteSearchState.items;
    }
    siteSearchState.loading = true;
    renderSiteSearch();

    let dynamicItems = [];
    if (!isLocalActivity()) {
      try {
        const feed = await ensureContentFeed();
        dynamicItems = await feed.getAllItems({ forceRefresh: false });
      } catch (error) {
        dynamicItems = [];
      }
    }

    const lockedGrade = getLockedStudentGrade();
    const seen = {};
    siteSearchState.items = getStaticSearchItems().concat(dynamicItems || []).filter(function(item) {
      const key = (item.href || '') + '|' + (item.title || '');
      if (!item || !item.title || seen[key]) {
        return false;
      }
      if (!itemMatchesLockedGrade(item, lockedGrade)) {
        return false;
      }
      seen[key] = true;
      return true;
    });
    siteSearchState.loading = false;
    renderSiteSearch();
    return siteSearchState.items;
  }

  function buildSearchShell() {
    return '' +
      '<div class="site-search-overlay" id="siteSearchOverlay" aria-hidden="true">' +
        '<div class="site-search-panel" role="dialog" aria-modal="true" aria-labelledby="siteSearchTitle">' +
          '<div class="site-search-head">' +
            '<div>' +
              '<div class="site-search-kicker">Site içi arama</div>' +
              '<h2 id="siteSearchTitle">İçerik bul</h2>' +
            '</div>' +
            '<button class="site-search-close" type="button" id="siteSearchClose" aria-label="Aramayı kapat">×</button>' +
          '</div>' +
          '<label class="site-search-box" for="siteSearchInput">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4.2-4.2"></path></svg>' +
            '<input id="siteSearchInput" type="search" autocomplete="off" placeholder="Örn. kesirler 3. sınıf oyun">' +
          '</label>' +
          '<div class="site-search-filters" id="siteSearchFilters"></div>' +
          '<div class="site-search-status" id="siteSearchStatus" aria-live="polite">Aramak için en az 2 harf yaz.</div>' +
          '<div class="site-search-results" id="siteSearchResults"></div>' +
        '</div>' +
      '</div>';
  }

  function getSearchResultIconHtml(item) {
    var type = String(item && (item.type || item.contentType) || '').trim().toLocaleLowerCase('tr-TR');
    var href = String(item && item.href || '').toLocaleLowerCase('tr-TR');
    if (type === 'exam' || href.indexOf('/sinav_sitesi/') !== -1) {
      return '<img src="/assets/content-icons/exam-check.svg" alt="" aria-hidden="true">';
    }
    return escHtml(item && item.icon || '📄');
  }

  function getSearchFilterArgs(parsed) {
    const f = siteSearchState.filters;
    const args = {};
    if (f.grade && f.grade !== 'orta') args.grade = Number(f.grade);
    if (f.type) args.type = f.type;
    if (f.grade === 'orta') parsed.level = 'ortaokul';
    return args;
  }

  function renderSiteSearchFilters(parsed) {
    const box = document.getElementById('siteSearchFilters');
    if (!box) return;
    if (!window.kemalSearchQuery) {
      box.innerHTML = '';
      return;
    }
    const f = siteSearchState.filters;
    const grade = f.grade || (parsed && parsed.grade ? String(parsed.grade) : (parsed && parsed.level === 'ortaokul' ? 'orta' : ''));
    const type = f.type || (parsed && parsed.type ? parsed.type : '');
    function chips(list, current, attr, label) {
      return '<div class="site-search-chiprow" role="group" aria-label="' + escAttr(label) + '">' + list.map(function(entry) {
        return '<button type="button" class="site-search-chip" ' + attr + '="' + escAttr(entry[0]) + '" aria-pressed="' + (current === entry[0]) + '">' + escHtml(entry[1]) + '</button>';
      }).join('') + '</div>';
    }
    box.innerHTML = chips(SEARCH_GRADE_CHIPS, grade, 'data-search-grade', 'Sınıf') + chips(SEARCH_TYPE_CHIPS, type, 'data-search-type', 'İçerik türü');
  }

  function renderSearchResultItems(items) {
    return items.map(function(item) {
      return '' +
        '<a class="site-search-result" href="' + escAttr(item.href || '#') + '" data-access-scope="' + escAttr(item.accessScope || 'public') + '">' +
          '<span class="site-search-result-icon">' + getSearchResultIconHtml(item) + '</span>' +
          '<span class="site-search-result-copy">' +
            '<strong>' + escHtml(item.title || 'İçerik') + '</strong>' +
            '<small>' + escHtml([item.gradeLabel, item.subjectLabel, item.contentTypeLabel || item.sourceLabel].filter(Boolean).join(' · ')) + '</small>' +
          '</span>' +
        '</a>';
    }).join('');
  }

  function renderSiteSearch() {
    const status = document.getElementById('siteSearchStatus');
    const results = document.getElementById('siteSearchResults');
    const input = document.getElementById('siteSearchInput');
    if (!status || !results || !input) {
      return;
    }

    const query = normalizeSearchText(input.value);
    siteSearchState.query = query;
    const engine = window.kemalSearchQuery;
    const parsed = engine ? engine.parse(input.value) : null;
    renderSiteSearchFilters(parsed);
    const hasFilter = Boolean(siteSearchState.filters.grade || siteSearchState.filters.type);
    if (siteSearchState.loading) {
      status.textContent = 'İçerikler taranıyor...';
      results.innerHTML = '';
      return;
    }
    if (query.length < 2 && !(engine && hasFilter)) {
      status.textContent = 'Aramak için en az 2 harf yaz ya da bir sınıf veya tür seç.';
      results.innerHTML = '';
      return;
    }

    let items;
    let total;
    if (engine) {
      const found = engine.search(siteSearchState.items || [], parsed, getSearchFilterArgs(parsed), 36);
      items = found.items;
      total = found.total;
    } else {
      items = (siteSearchState.items || []).filter(function(item) {
        return itemSearchBlob(item).indexOf(query) !== -1;
      });
      total = items.length;
      items = items.slice(0, 36);
    }

    status.textContent = items.length
      ? (total > items.length ? total + ' sonuçtan en uygun ' + items.length + ' tanesi' : total + ' sonuç bulundu')
      : 'Sonuç bulunamadı';

    results.innerHTML = items.length
      ? renderSearchResultItems(items)
      : '<div class="site-search-empty"><img src="/assets/akvaryum/canlilar/web-v1/palyaco-baligi.webp" width="96" height="64" alt="" loading="lazy">Bu aramayla eşleşen içerik bulunamadı. Daha kısa bir kelime deneyin ya da sınıf ve tür seçimini kaldırın.</div>';
  }

  function stripSearchGrade(value) {
    return String(value || '').replace(/(^|\s)[1-8]\s*\.?\s*s[ıi]n[ıi]f\S*/i, ' ').replace(/(^|\s)(ilkokul|ortaokul)(?=\s|$)/i, ' ').replace(/\s+/g, ' ').trim();
  }

  function stripSearchWord(value, normalizedWord) {
    const engine = window.kemalSearchQuery;
    if (!engine) return value;
    const target = normalizedWord.split(' ');
    const words = String(value || '').split(/\s+/);
    for (let i = 0; i <= words.length - target.length; i += 1) {
      const slice = words.slice(i, i + target.length).map(engine.norm).join(' ');
      if (slice === normalizedWord) {
        words.splice(i, target.length);
        break;
      }
    }
    return words.join(' ').trim();
  }

  function openSiteSearch(query, options) {
    const overlay = document.getElementById('siteSearchOverlay');
    const input = document.getElementById('siteSearchInput');
    if (!overlay || !input) {
      return Promise.resolve([]);
    }
    if (!overlay.classList.contains('open') && !(options && options.preserveFocus)) siteSearchReturnFocus = document.activeElement;
    if (typeof query === 'string') input.value = query.slice(0, 200);
    const menu = document.getElementById('navLinks');
    const hamburger = document.getElementById('hamBtn');
    if (menu) {
      menu.classList.remove('open');
      menu.querySelectorAll('.nav-item.open').forEach(function(item) {
        item.classList.remove('open');
        const button = item.querySelector('.nav-btn:not(a)');
        if (button) button.setAttribute('aria-expanded', 'false');
      });
    }
    if (hamburger) {
      hamburger.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
    }
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (!(options && options.preserveFocus)) window.setTimeout(function() {
      if (!input.isConnected || !overlay.classList.contains('open')) return;
      input.focus();
      input.select();
    }, 40);
    renderSiteSearch();
    ensureScript(SEARCH_QUERY_SRC, 'kemalSearchQuery').then(renderSiteSearch).catch(function() {});
    return loadSiteSearchItems().then(function(items) {
      renderSiteSearch();
      return items;
    });
  }

  function closeSiteSearch() {
    const overlay = document.getElementById('siteSearchOverlay');
    if (!overlay) {
      return;
    }
    const wasOpen = overlay.classList.contains('open');
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    const trigger = siteSearchReturnFocus && siteSearchReturnFocus.isConnected
      ? siteSearchReturnFocus : document.getElementById('siteSearchOpen');
    if (wasOpen && trigger) trigger.focus();
  }

  function initSiteSearch() {
    const trigger = document.getElementById('siteSearchOpen');
    const overlay = document.getElementById('siteSearchOverlay');
    const close = document.getElementById('siteSearchClose');
    const input = document.getElementById('siteSearchInput');
    if (!trigger || !overlay || !close || !input || trigger.dataset.bound === '1') {
      return;
    }

    trigger.dataset.bound = '1';
    trigger.addEventListener('click', function(event) {
      event.preventDefault();
      openSiteSearch();
    });
    close.addEventListener('click', closeSiteSearch);
    overlay.addEventListener('click', function(event) {
      if (event.target === overlay) {
        closeSiteSearch();
      }
    });
    overlay.addEventListener('keydown', function(event) {
      if (event.key !== 'Tab') return;
      const focusable = Array.from(overlay.querySelectorAll('button, input, a[href]')).filter(function(element) {
        return !element.disabled && !element.hidden;
      });
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        if (last) last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        if (first) first.focus();
      }
    });
    input.addEventListener('input', function() {
      loadSiteSearchItems().then(renderSiteSearch);
    });
    overlay.addEventListener('click', function(event) {
      const chip = event.target.closest('[data-search-grade], [data-search-type]');
      if (!chip) return;
      const parsed = window.kemalSearchQuery ? window.kemalSearchQuery.parse(input.value) : {};
      if (chip.hasAttribute('data-search-grade')) {
        const value = chip.getAttribute('data-search-grade');
        const fromQuery = parsed.grade ? String(parsed.grade) : (parsed.level === 'ortaokul' ? 'orta' : '');
        const effective = siteSearchState.filters.grade || fromQuery;
        if (fromQuery && value !== fromQuery) input.value = stripSearchGrade(input.value);
        if (value === effective) {
          siteSearchState.filters.grade = '';
          if (fromQuery) input.value = stripSearchGrade(input.value);
        } else {
          siteSearchState.filters.grade = value;
        }
      } else {
        const value = chip.getAttribute('data-search-type');
        const fromQuery = parsed.type || '';
        const effective = siteSearchState.filters.type || fromQuery;
        const stripType = function() { if (parsed.typeWord) input.value = stripSearchWord(input.value, parsed.typeWord); };
        if (fromQuery && value !== fromQuery) stripType();
        if (value === effective) {
          siteSearchState.filters.type = '';
          if (fromQuery) stripType();
        } else {
          siteSearchState.filters.type = value;
        }
      }
      loadSiteSearchItems().then(renderSiteSearch);
    });

    if (!document.body.dataset.kemalSearchKeyBound) {
      document.body.dataset.kemalSearchKeyBound = '1';
      document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
          closeSiteSearch();
        }
        if (
          (event.key === '/' || (event.key && event.key.toLocaleLowerCase('tr-TR') === 'k' && (event.metaKey || event.ctrlKey))) &&
          !event.target.closest('input, textarea, select, [contenteditable="true"]')
        ) {
          event.preventDefault();
          openSiteSearch();
        }
      });
    }
  }

  function buildExtraMenuItems(data) {
    const extraMenus = Array.isArray(data.ekMenuler)
      ? data.ekMenuler.filter(function(item) {
        if (!item || !item.ad || !item.url) return false;
        const url = String(item.url || '').toLowerCase();
        return !(
          url.indexOf('/admin') === 0 ||
          url.indexOf('/sinav_sitesi/admin') === 0 ||
          url.indexOf('/giris.html') === 0 ||
          url.indexOf('/kayit.html') === 0 ||
          url.indexOf('/ogretmen-paneli.html') === 0 ||
          url.indexOf('/ogrenci-paneli.html') === 0 ||
          url.indexOf('/veli-paneli.html') === 0
        );
      })
      : [];

    return extraMenus.map(function(item) {
      return '<a href="' + escAttr(item.url) + '" class="dd-item">' + escHtml(item.ad) + '</a>';
    }).join('');
  }

  function buildAccountBar() {
    return '<div class="site-account-bar" id="siteAccountBar">' +
      '<div class="site-account-inner">' +
        '<span id="siteAccountSummary">Hesap bilgisi kontrol ediliyor…</span>' +
        '<span class="site-account-sep" id="siteAccountSep">•</span>' +
        '<a class="site-account-link strong" id="siteAccountPrimary" href="/giris.html">Giriş Yap</a>' +
        '<a class="site-account-link" id="siteAccountSecondary" href="/kayit.html">Kayıt Ol</a>' +
        '<button class="site-account-link site-account-button" id="siteAccountLogout" type="button" hidden>Çıkış</button>' +
      '</div>' +
    '</div>';
  }

  function getAccountPanelHref(profile) {
    if (window.kemalUserAuth && typeof window.kemalUserAuth.getPanelHref === 'function') {
      return window.kemalUserAuth.getPanelHref(profile);
    }
    if (profile && profile.role === 'teacher') return '/ogretmen-paneli.html';
    if (profile && profile.role === 'student') return '/ogrenci-paneli.html';
    if (profile && profile.role === 'parent') return '/veli-paneli.html';
    return '/giris.html';
  }

  function renderAccountBar(authState) {
    const summary = document.getElementById('siteAccountSummary');
    const primary = document.getElementById('siteAccountPrimary');
    const secondary = document.getElementById('siteAccountSecondary');
    const logout = document.getElementById('siteAccountLogout');
    const sep = document.getElementById('siteAccountSep');
    if (!summary || !primary || !secondary || !logout) {
      return;
    }

    const state = authState || (window.kemalUserAuth && window.kemalUserAuth.getState ? window.kemalUserAuth.getState() : {});
    const user = state && state.user;
    const profile = state && state.profile;

    if (user) {
      const displayName = window.kemalUserAuth && window.kemalUserAuth.getDisplayName
        ? window.kemalUserAuth.getDisplayName()
        : ((profile && profile.full_name) || user.email || 'Hesabım');
      summary.textContent = 'Merhaba, ' + displayName;
      primary.textContent = 'Hesabım';
      primary.href = getAccountPanelHref(profile);
      secondary.textContent = profile && profile.role === 'teacher'
        ? 'Öğretmen Paneli'
        : (profile && profile.role === 'parent' ? 'Veli Paneli' : 'Öğrenci Paneli');
      secondary.href = getAccountPanelHref(profile);
      logout.hidden = false;
      if (sep) sep.hidden = false;
      return;
    }

    const currentPath = window.location.pathname || '';
    const isTeacherArea =
      currentPath === '/ogretmen-araclari.html' ||
      currentPath === '/sinif-tahtasi.html' ||
      currentPath === '/akilli-tahtam.html' ||
      currentPath.indexOf('/ogretmen/') === 0 ||
      currentPath.indexOf('/ogretmen-ajandasi/') === 0 ||
      currentPath.indexOf('/admin/') === 0;
    summary.textContent = isTeacherArea
      ? 'Öğretmen araçlarını ve favorilerini saklamak için giriş yap.'
      : 'İlerlemeni saklamak için giriş yap.';
    primary.textContent = 'Giriş Yap';
    primary.href = '/giris.html';
    secondary.textContent = 'Kayıt Ol';
    secondary.href = '/kayit.html';
    logout.hidden = true;
    if (sep) sep.hidden = false;
  }

  function initSiteAccount() {
    if (isLocalActivity()) {
      document.getElementById('siteAccountBar')?.setAttribute('hidden', '');
      return;
    }
    const logout = document.getElementById('siteAccountLogout');
    if (document.body && document.body.dataset.kemalAccountBound !== '1') {
      document.body.dataset.kemalAccountBound = '1';
      window.addEventListener('kemal-user-auth-changed', function(event) {
        renderAccountBar(event.detail || {});
      });
    }
    if (logout && logout.dataset.bound !== '1') {
      logout.dataset.bound = '1';
      logout.addEventListener('click', function() {
        ensureUserAuth().then(function(api) {
          if (api && typeof api.signOut === 'function') {
            api.signOut().then(function() {
              renderAccountBar();
              if (/\/(ogrenci-paneli|ogretmen-paneli)\.html$/.test(window.location.pathname)) {
                window.location.href = '/giris.html';
              }
            }).catch(function(error) { window.alert(error.message || 'Çıkış tamamlanamadı. Yeniden deneyin.'); });
          }
        });
      });
    }

    ensureUserAuth().then(function(api) {
      if (!api) {
        renderAccountBar({ user: null, profile: null });
        return;
      }
      return api.ready().then(renderAccountBar);
    });
  }

  function buildNavbar(data) {
    const menuSections = getGradeMenuSections();
    const extraMenuItems = buildExtraMenuItems(data);
    const chevron = '<svg class="nav-chevron" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 4l4 4 4-4"/></svg>';
    const courses = menuSections.map(function(section) {
      return '<div class="platform-nav-group"><h3>' + escHtml(section.label) + '</h3>' +
        section.items.map(function(item) {
          return '<a href="' + escAttr(item.href) + '" class="dd-item' + (item.panel ? ' dd-panel-link' : '') + '">' + escHtml(item.label) + '</a>';
        }).join('') + '</div>';
    }).join('');
    const tools = [
      ['/ogretmen-araclari.html', 'Tüm öğretmen araçları'],
      ['/ogretmen/fen-laboratuvari.html', 'Fen Laboratuvarı'],
      ['/ogretmen/akvaryum.html', 'Sınıf Akvaryumu'],
      ['/ogretmen/beyaztahta.html', 'Akıllı Tahta'],
      ['/ogretmen/matematik.html', 'Matematik Araçları'],
      ['/ogretmen/kronometre.html', 'Kronometre'],
      ['/ogretmen/birim-kup-uygulamasi.html', 'Birim Küpler'],
      ['/ogretmen/3d-yapi-atolyesi.html', '3D Yapı Atölyesi'],
      ['/ogretmen/geometrik-cisimler-acilimlar.html', 'Cisim Açılımları'],
      ['/ogretmen-ajandasi/index.html', 'Öğretmen Ajandası'],
      ['/ogretmen/belge-studyo.html', 'Belge ve Sertifika Stüdyosu'],
    ].map(function(item) {
      return '<a href="' + item[0] + '" class="dd-item">' + item[1] + '</a>';
    }).join('');
    const reading = [
      ['/hizli-okuma/index.html', 'Hızlı Okuma'],
      ['/hizli-okuma/akademi.html', 'Okuma ve Anlama Akademisi'],
      ['/hizli-okuma/e-kitaplar.html', 'E-Kitaplık'],
      ['/hizli-okuma/hece-akisi.html', 'Hece Akışı'],
      ['/hizli-okuma/karne.html', 'Okuma Karnem'],
    ].map(function(item) {
      return '<a href="' + item[0] + '" class="dd-item">' + item[1] + '</a>';
    }).join('');

    return '<nav class="navbar platform-navbar" id="mainNav" aria-label="Ana menü">' +
      '<a href="/index.html" class="nav-logo" aria-label="Kemal Öğretmenim ana sayfa" title="Kemal Öğretmenim">' +
        '<img src="/gorseller/logo.png" alt="" width="44" height="44" onerror="this.style.display=\'none\'">' +
        '<span class="platform-brand-copy"><strong>Kemal Öğretmenim</strong><small>Eğitim Platformu</small></span>' +
      '</a>' +
      '<button class="site-search-trigger" id="siteSearchOpen" type="button" aria-label="Site içinde ara">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4.2-4.2"></path></svg>' +
        '<span>Ara</span>' +
      '</button>' +
      '<div class="platform-theme-slot" data-theme-control-slot></div>' +
      '<button class="hamburger" id="hamBtn" type="button" aria-label="Menüyü aç veya kapat" aria-expanded="false" aria-controls="navLinks">' +
        '<span></span><span></span><span></span>' +
      '</button>' +
      '<ul class="nav-links" id="navLinks">' +
        '<li class="nav-item platform-courses" data-nav-key="dersler">' +
          '<button class="nav-btn" type="button" aria-expanded="false" aria-controls="platformCourseMenu">Dersler' + chevron + '</button>' +
          '<div class="dropdown-panel platform-course-menu" id="platformCourseMenu">' + courses +
            '<div class="platform-nav-group platform-nav-resources"><h3>Kaynaklar</h3>' +
              '<a class="dd-item" href="/index.html#grade-title">Sınıflar ve dersler</a>' +
              '<a class="dd-item" href="/sinif-kaynaklari.html">Dokümanlar</a>' +
              '<a class="dd-item" href="/sinif-kaynaklari.html">Sınıf Kaynakları</a>' +
              '<a class="dd-item" href="/yeni.html">Son Eklenenler</a>' + extraMenuItems +
            '</div>' +
          '</div>' +
        '</li>' +
        '<li class="nav-item" data-grade="hizli" data-nav-key="hizliokuma">' +
          '<button class="nav-btn" type="button" aria-expanded="false" aria-controls="platformReadingMenu">Okuma' + chevron + '</button>' +
          '<div class="dropdown-panel platform-reading-menu" id="platformReadingMenu">' + reading + '</div>' +
        '</li>' +
        '<li class="nav-item" data-grade="sinav" data-nav-key="sinavlar"><a href="/sinav_sitesi/index.html" class="nav-btn">Sınavlar</a></li>' +
        '<li class="nav-item" data-nav-key="bilsem"><a href="/bilsem/index.html" class="nav-btn">BİLSEM</a></li>' +
        '<li class="nav-item" data-grade="oyunlar" data-nav-key="oyunlar"><a href="/oyun/oyunlar.html" class="nav-btn">Oyunlar</a></li>' +
        '<li class="nav-item" data-grade="ogretmen" data-nav-key="ogretmen">' +
          '<button class="nav-btn" type="button" aria-expanded="false" aria-controls="platformToolMenu">Öğretmen Araçları' + chevron + '</button>' +
          '<div class="dropdown-panel platform-tool-menu" id="platformToolMenu">' + tools + '</div>' +
        '</li>' +
      '</ul>' +
    '</nav>';
  }

  function buildFooter() {
    return '<footer class="site-footer platform-footer" id="kemalFooter">' +
      '<div class="footer-grid">' +
        '<div class="footer-brand">' +
          '<a href="/index.html" class="platform-footer-brand"><img src="/gorseller/logo.png" alt="" width="42" height="42"><span>Kemal Öğretmenim<small>Eğitim Platformu</small></span></a>' +
          '<p>Öğrenciler, öğretmenler ve veliler için ders kaynakları, okuma çalışmaları ve etkileşimli öğrenme araçları.</p>' +
          '<div class="platform-social-links" aria-label="Sosyal medya">' +
            '<a href="https://instagram.com/kemalkogretmenim" target="_blank" rel="noopener">Instagram</a>' +
            '<a href="https://youtube.com/@kemalkogretmenim" target="_blank" rel="noopener">YouTube</a>' +
            '<a href="https://twitter.com/kemalkogretmen" target="_blank" rel="noopener">X</a>' +
          '</div>' +
        '</div>' +
        '<div class="footer-col"><h3>Öğrenmeye başla</h3><ul class="footer-links">' +
          '<li><a href="/index.html#grade-title">Sınıflar ve Dersler</a></li>' +
          '<li><a href="/hizli-okuma/index.html">Okuma Merkezi</a></li>' +
          '<li><a href="/hizli-okuma/e-kitaplar.html">E-Kitaplık</a></li>' +
          '<li><a href="/hizli-okuma/akademi.html">Okuma ve Anlama Akademisi</a></li>' +
          '<li><a href="/sinav_sitesi/index.html">Sınavlar</a></li>' +
          '<li><a href="/bilsem/index.html">BİLSEM Denemeleri</a></li>' +
          '<li><a href="/sinif-kaynaklari.html">Dokümanlar</a></li>' +
          '<li><a href="/oyun/oyunlar.html">Eğitsel Oyunlar</a></li>' +
        '</ul></div>' +
        '<div class="footer-col"><h3>Sınıfında kullan</h3><ul class="footer-links">' +
          '<li><a href="/ogretmen-araclari.html">Öğretmen Araçları</a></li>' +
          '<li><a href="/ogretmen/akvaryum.html">Sınıf Akvaryumu</a></li>' +
          '<li><a href="/ogretmen/beyaztahta.html">Akıllı Tahta</a></li>' +
          '<li><a href="/ogretmen-ajandasi/index.html">Öğretmen Ajandası</a></li>' +
          '<li><a href="/sinif-kaynaklari.html">Sınıf Kaynakları</a></li>' +
        '</ul></div>' +
        '<div class="footer-col"><h3>Platform</h3><ul class="footer-links">' +
          '<li><a href="/rehberler/index.html">Etkinlik Rehberleri</a></li>' +
          '<li><a href="/gizlilik-politikasi.html">Gizlilik</a></li>' +
          '<li><a href="/cerez-politikasi.html#tercihler">Çerez ve Reklam Tercihleri</a></li>' +
          '<li><a href="/hakkimda.html">Hakkında</a></li>' +
          '<li><a href="/iletisim.html">İletişim</a></li>' +
          '<li><a href="/yeni.html">Son Eklenenler</a></li>' +
          '<li><a href="/giris.html">Giriş Yap</a></li>' +
          '<li><a href="/kayit.html">Hesap Oluştur</a></li>' +
        '</ul></div>' +
      '</div>' +
      '<div class="footer-bottom"><span>© ' + new Date().getFullYear() + ' Kemal Öğretmenim</span><span>Eğitim sevgi ile başlar.</span></div>' +
    '</footer>';
  }

  function isShortcutDockAllowed() {
    const path = String(window.location.pathname || '').toLowerCase();
    if (path.startsWith('/rehberler/') || /^\/(gizlilik-politikasi|cerez-politikasi)(\.html)?\/?$/.test(path)) return false;
    if (document.body?.dataset.kemalShortcutDock === 'reading-hub' && path.startsWith('/hizli-okuma/')) return true;
    return !(
      path.indexOf('/hizli-okuma/') === 0 ||
      path.indexOf('/sinav_sitesi/') === 0 ||
      path.indexOf('/bilsem/') === 0 ||
      path === '/sinav.html' ||
      path.indexOf('/admin/') === 0
    );
  }

  function isShortcutDockOnly() {
    return !!(document.body && document.body.dataset.kemalShortcutDock === 'only');
  }

  function buildShortcutDock(data) {
    if (!isShortcutDockAllowed()) return '';
    function dockGlyph(content) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + content + '</svg>';
    }
    const gripGlyph = dockGlyph('<circle cx="9" cy="6" r=".9" fill="currentColor"/><circle cx="15" cy="6" r=".9" fill="currentColor"/><circle cx="9" cy="12" r=".9" fill="currentColor"/><circle cx="15" cy="12" r=".9" fill="currentColor"/><circle cx="9" cy="18" r=".9" fill="currentColor"/><circle cx="15" cy="18" r=".9" fill="currentColor"/>');
    const dockIconPaths = {"home": "<path d=\"m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z\"/>", "fish": "<path d=\"M19 12c-3-7-10-8-16 0 6 8 13 7 16 0Zm0 0 3-5v10ZM8 12h.01M11 6l1-3 4 4\"/>", "board": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"m7 13 4-4 3 2 3-5M12 17v4m-5 0h10\"/>", "timer": "<circle cx=\"12\" cy=\"14\" r=\"8\"/><path d=\"M9 2h6m-3 0v4m0 3v5l3 2m3-11 2-2\"/>", "math": "<path d=\"M4 5h6M7 2v6m5 7 6 6m0-6-6 6M4 17h5m8-14 4 4m0-4-4 4\"/>", "cube": "<path d=\"m12 3 9 5v8l-9 5-9-5V8Zm0 10 9-5m-9 5L3 8m9 5v8M7.5 5.5l9 5\"/>", "layers": "<path d=\"m12 2 10 6-10 6L2 8Zm-9 11 9 5 9-5M3 18l9 5 9-5\"/>", "net": "<path d=\"M8 2h8v7h7v7h-7v7H8v-7H1V9h7Zm0 7h8v7H8Zm0 7v7m8-7v7\"/>", "calendar": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M7 2v6m10-6v6M3 11h18M7 15h3m4 0h3m-10 3h3\"/>", "grid": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>"};
    // El çizimi (Kareli Defter): html.defter varken kısayol ikonları kalemle çizilmiş gibi görünür.
    const dockElCizimi = {"home":"<path d=\"M2.26 9.63 C4.31 7.55, 7.56 6.86, 11.28 2.99 M11.28 2.75 C16.03 5.29, 18.61 8.45, 20.88 9.54 M20.86 9.31 C21.4 12.31, 20.7 13.88, 20.92 20.3 M21 20 C21.29 19.86, 21.03 20.65, 19.66 20.3 M19.39 21.54 C18.57 21.08, 16.29 21.49, 15.27 21.31 M14.19 21.73 C14.96 19.98, 15.49 16.93, 14.99 13.27 M14.71 14.01 C12.49 14.09, 10.77 13.85, 9.04 14.19 M9.11 13.14 C8.86 17.22, 8.83 19.65, 8.93 20.68 M9.18 21.56 C7.36 20.53, 5.74 20.67, 3.83 21.32 M4 21 C2.8 20.94, 2.47 20.94, 3.45 20.27 M2.19 19.29 C2.94 18, 3.25 15.88, 3.62 9.49\"/>","fish":"<path d=\"M19 12 C15.71 5.35, 9.04 4.86, 2.15 11.38 M3 12 C9.05 20.16, 16.56 19.3, 19.44 11.25 M19 12 C19 12, 19 12, 19 12 M18.54 11.39 C20.15 10.64, 20.79 8.85, 22.18 6.49 M22.7 6.6 C22.61 11.45, 22.65 15.12, 22.27 17.67 M22.63 16.52 C21.78 15.07, 20.5 14.99, 19.33 12.12 M8 12 C8 12, 8.01 12, 8.01 12 M10.65 6.02 C11.44 4.86, 11.54 3.73, 12.14 2.95 M11.92 3.32 C13.83 4.76, 14.31 6.16, 15.41 6.93\"/>","board":"<path d=\"M4.6 2.58 C8.17 2.49, 11.75 3.43, 19.53 3.1 M19 3 C20.65 3.21, 21.05 3.65, 20.26 4.23 M21.85 5.22 C20.43 8.47, 20.5 12.46, 20.66 14.96 M21 15 C20.76 16.11, 20.63 17.23, 18.84 17.04 M18.34 16.99 C16.36 16.9, 12.41 16.46, 4.25 16.55 M5 17 C4.65 16.96, 2.83 16.46, 2.22 15.82 M2.41 14.78 C2.73 11.59, 2.39 10.12, 3.12 4.85 M3 5 C2.81 3.46, 4.52 2.38, 4.9 3.53 M5 3 C5 3, 5 3, 5 3\"/><path d=\"M6.97 13.61 C8.64 11.23, 10.51 9.84, 11.68 9.34 M10.87 9.24 C11.71 10.07, 13.34 10.1, 13.83 10.63 M14.36 11.01 C15.6 8.83, 15.54 8.27, 17.17 6.14 M11.85 16.97 C11.88 18.5, 11.75 19.97, 11.87 20.9 M6.84 20.65 C11.48 20.32, 13.97 20.65, 17.51 21.85\"/>","timer":"<path d=\"M4 14 C3.58 19.82, 10.38 23.92, 15.9 20.94 M16 20.93 C18.78 18.66, 20.18 17.44, 20.76 13.67 M20 14 C20.77 8.68, 13.28 3.48, 7.63 7.18 M8 7.07 C6.31 9.16, 3.39 10.35, 4.17 13.38 M4 14 C4 14, 4 14, 4 14\"/><path d=\"M9.03 1.51 C10.9 1.98, 11.7 2.41, 15.63 1.59 M11.97 2.23 C12.12 3.31, 11.97 5.13, 12.29 6.34 M11.56 8.67 C11.49 10.46, 12.43 12.45, 11.94 13.89 M11.95 14.22 C13.24 14.6, 13.94 14.79, 15.42 16.18 M18.14 5.17 C18.87 4.17, 19.3 3.21, 20.31 2.81\"/>","math":"<path d=\"M3.68 4.52 C6.46 5.78, 8.3 5.77, 10.33 4.73 M6.7 1.95 C6.44 2.86, 6.48 4.94, 6.45 7.88 M12.16 15.69 C12.93 16.61, 16.06 18.65, 17.5 20.56 M17.4 15.11 C15.96 16.96, 13.15 18.73, 12.48 21.72 M4.58 16.47 C4.84 17.22, 7.3 17.2, 8.57 17.28 M16.45 2.34 C17.71 4.03, 19.41 4.96, 21 7.49 M20.55 3.5 C20.32 4.3, 18.59 4.79, 17.17 6.97\"/>","cube":"<path d=\"M11.22 2.88 C15.36 5.64, 19.6 6.74, 21.46 8.28 M21.64 8.27 C21 10.93, 20.88 13.5, 20.29 16.74 M21.49 16.09 C18.31 17.32, 17.19 19.13, 12.35 20.39 M11.36 20.97 C8.47 19.62, 4.57 17.43, 3.82 15.8 M2.82 16.5 C3.35 12.63, 3.61 11.67, 3.27 7.98 M2.18 7.79 C6.06 5.51, 9.35 4.95, 11.58 3.29 M12.76 13.5 C15.71 11.58, 17.86 10.18, 21.72 8.79 M11.87 13.51 C9.93 11.72, 7.46 11.42, 3.87 8.54 M12.42 12.25 C11.31 14.96, 12.75 15.68, 11.3 20.81 M7.91 4.73 C11.09 7.73, 13.88 9.44, 17.32 11.02\"/>","layers":"<path d=\"M11.79 2.54 C15.58 3.68, 18.23 6.2, 21.6 8.12 M21.93 7.5 C19.95 9.32, 18.2 10.99, 12.7 13.65 M11.3 13.31 C10.63 13.6, 7.49 11.59, 2.75 8.82 M2.1 8.32 C5.26 5.03, 9.55 2.82, 11.47 2.61 M2.45 13.14 C5.25 13.8, 9.3 16.13, 11.63 18.75 M11.21 17.15 C14.5 17.48, 15.73 14.89, 20.34 12.16 M3.28 17.91 C4.65 19.54, 7.66 20.84, 11.89 22.65 M11.64 23.68 C15.02 20.73, 16.4 19.8, 21.8 18.22\"/>","net":"<path d=\"M7.16 1.96 C9.4 1.75, 11.33 1.35, 16.59 2.43 M16.2 1.93 C16.09 4.53, 15.52 6.14, 16.79 9.1 M16.79 9.59 C18.49 9.63, 19.66 8.18, 23.1 8.97 M23.37 9.32 C23.67 10.95, 23.15 11.46, 23.29 16.17 M23.5 15.67 C20.31 15.43, 18.73 16.29, 16.68 16.86 M15.76 15.7 C16.43 18.19, 15.45 21.21, 15.87 23.3 M15.85 23.01 C13.45 22.85, 10.08 22.25, 8.64 22.31 M7.47 22.39 C8.63 20.62, 8.23 19.21, 7.23 15.72 M7.47 16.19 C5.92 15.5, 3.88 15.18, 0.9 15.2 M0.63 16.5 C1.24 14.65, 1.88 11.95, 0.35 8.97 M0.62 8.7 C4.62 9.68, 6.35 9.58, 7.69 9.62 M8.09 8.23 C7.4 5.83, 7.66 3.78, 8.58 1.39 M7.92 8.7 C10.7 9.08, 14.98 9.47, 15.64 8.7 M16.32 9.6 C16.02 10.96, 15.69 13.51, 15.89 16.63 M15.9 15.37 C13.93 15.78, 12.16 15.17, 7.21 15.86 M8.11 15.75 C8.4 13.36, 7.21 10.88, 7.51 8.91 M8.45 16.13 C8.06 17.84, 7.62 18.48, 8 22.41 M15.48 15.16 C15.62 18.64, 16.32 21.12, 16.62 22.84\"/>","calendar":"<path d=\"M5.26 4.87 C8.56 5.42, 13.55 5.87, 19.15 5.24 M19 5 C20.71 4.78, 20.27 5.49, 21.23 6.78 M20.16 6.28 C20.13 11.62, 20.73 14.19, 20.46 18.42 M21 19 C21.48 20.29, 19.52 20.86, 19.48 21.63 M18.3 20.13 C15.31 21.5, 9.32 20.95, 4.46 21.69 M5 21 C3.68 21.07, 2.4 20.95, 3.23 18.36 M3.41 18.79 C3.27 15.46, 2.33 9.47, 3.06 6.53 M3 7 C3.36 5.77, 3.41 5.06, 5 4.51 M5 5 C5 5, 5 5, 5 5\"/><path d=\"M6.68 1.52 C7.13 4.19, 7.32 4.89, 6.45 8.59 M16.33 1.59 C16.86 4.6, 16.54 5.79, 17.35 7.33 M2.94 11.81 C9.55 10.9, 18.01 11.16, 20.42 10.39 M7.02 14.95 C8.1 15.31, 9.26 14.64, 9.99 14.89 M13.81 15.19 C14.83 15.36, 15.84 15.31, 17.1 15.13 M6.86 18.27 C8.35 18.02, 9.42 18.27, 10.03 18.16\"/>","grid":"<path d=\"M4.62 3.38 C4.47 3.1, 5.89 2.8, 9.44 2.67 M9 3 C9.92 2.69, 9.33 3.79, 10.27 3.43 M10.53 3.57 C9.63 5.8, 10.17 7.7, 10.61 8.71 M10 9 C9.58 8.73, 8.81 9.2, 8.61 9.51 M8.69 9.53 C7.37 10.06, 5.37 10.04, 3.65 9.58 M4 10 C3.37 10.78, 2.66 10.39, 2.28 9.69 M2.58 9.58 C3.37 6.89, 3.06 5.32, 3.16 3.43 M3 4 C2.27 2.7, 2.74 2.29, 3.16 2.33 M4 3 C4 3, 4 3, 4 3\"/><path d=\"M15.01 2.81 C16.57 3.45, 18.8 2.79, 19.72 3.43 M20 3 C20.99 3.38, 20.89 3.4, 21.64 4.16 M21.01 3.65 C20.5 5.96, 21.45 7.66, 21.27 9.19 M21 9 C21.16 9.41, 19.83 9.74, 20.38 10.69 M20.48 9.44 C18.65 9.5, 16.24 10.49, 14.41 9.58 M15 10 C13.73 10.36, 14.72 8.85, 13.45 8.75 M14.05 9.14 C13.46 6.87, 14.04 5.86, 13.9 3.38 M14 4 C13.68 3.51, 14.19 2.28, 15.45 3.12 M15 3 C15 3, 15 3, 15 3\"/><path d=\"M4.04 13.95 C5.66 14.11, 7.83 14.45, 9.37 14.17 M9 14 C10.12 13.94, 9.35 14.64, 10.29 15.52 M9.9 14.88 C9.63 16.43, 10.61 18.21, 10.45 19.92 M10 20 C10.63 20.89, 9.96 21.82, 9.37 20.42 M8.86 20.76 C7.81 20.9, 5.38 21.51, 4.03 21.13 M4 21 C3.22 20.53, 3.5 21.28, 3.13 19.28 M3.05 20.15 C2.65 18.95, 2.74 17.65, 3.07 14.63 M3 15 C2.43 14.02, 3.45 14.1, 4.4 14.58 M4 14 C4 14, 4 14, 4 14\"/><path d=\"M14.54 13.9 C16.05 13.89, 16.85 14.62, 20.02 13.38 M20 14 C21.2 13.76, 20.38 13.65, 21.6 14.68 M21.12 15.42 C20.7 15.61, 21.17 17.11, 21.43 20.57 M21 20 C20.46 21.4, 20.46 20.17, 20.33 21.23 M19.69 21.01 C19.35 20.92, 17.36 21.23, 15.5 20.41 M15 21 C14.08 20.17, 13.57 20.53, 13.72 19.2 M14.56 19.81 C14.61 18.44, 14.51 18.06, 13.92 15.03 M14 15 C13.81 15.15, 14.65 14.17, 15.48 14.59 M15 14 C15 14, 15 14, 15 14\"/>"};
    if (document.documentElement.classList.contains('defter')) Object.keys(dockElCizimi).forEach(function(k) { dockIconPaths[k] = dockElCizimi[k]; });
    function dockIconFor(item) {
      const route = String(item.link || '').split(/[?#]/)[0].replace(/\.html$/, '').replace(/\/$/, '');
      const names = { '': 'home', '/index': 'home', '/ogretmen/akvaryum': 'fish', '/ogretmen/beyaztahta': 'board', '/ogretmen/kronometre': 'timer', '/ogretmen/matematik': 'math', '/ogretmen/birim-kup-uygulamasi': 'cube', '/ogretmen/3d-yapi-atolyesi': 'layers', '/ogretmen/geometrik-cisimler-acilimlar': 'net', '/ogretmen-ajandasi/index': 'calendar', '/ogretmen-ajandasi': 'calendar' };
      const name = names[route];
      if (name) return dockGlyph(dockIconPaths[name]);
      return item.iconUrl ? '<img src="' + escAttr(item.iconUrl) + '" alt="" onerror="this.hidden=true">' : dockGlyph(dockIconPaths.grid);
    }
    const launcherGlyph = dockGlyph('<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>');
    const defaultDockItems = [
      { baslik: 'Sınıf Akvaryumu', link: '/ogretmen/akvaryum.html', emoji: '🐠', iconUrl: '/assets/dock-icons/akvaryum.svg', aktif: true },
      { baslik: 'Akıllı Tahta', link: '/ogretmen/beyaztahta.html', emoji: '🖊️', iconUrl: '/assets/dock-icons/beyaz-tahta.svg', aktif: true },
      { baslik: 'Kronometre', link: '/ogretmen/kronometre.html', emoji: '⏱️', iconUrl: '/assets/dock-icons/kronometre.svg', aktif: true },
      { baslik: 'Matematik Araçları', link: '/ogretmen/matematik.html', emoji: '➗', iconUrl: '/assets/dock-icons/matematik.svg', aktif: true },
      { baslik: 'Birim Küpler', link: '/ogretmen/birim-kup-uygulamasi.html', emoji: '🧊', iconUrl: '/assets/dock-icons/birim-kupler.svg', aktif: true },
      { baslik: '3D Yapı Atölyesi', link: '/ogretmen/3d-yapi-atolyesi.html', emoji: '🏗️', aktif: true },
      { baslik: 'Cisim Açılımları', link: '/ogretmen/geometrik-cisimler-acilimlar.html', emoji: '🔷', iconUrl: '/assets/dock-icons/cisim-acilimlari.svg', aktif: true },
      { baslik: 'Öğretmen Ajandası', link: '/ogretmen-ajandasi/index.html', emoji: '📒', iconUrl: '/assets/dock-icons/ogretmen-ajandasi.svg', aktif: true },
    ];
    const configuredItems = Array.isArray(data && data.kisayolDock) && data.kisayolDock.length
      ? data.kisayolDock
      : defaultDockItems;
    const items = configuredItems.filter(function(item) {
      return item && item.aktif !== false && item.baslik && item.link;
    });
    if (!items.length) return '';
    const normalizeDockPath = value => String(value || '').split(/[?#]/)[0].replace(/\/index(?:\.html)?$/, '/').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    const path = normalizeDockPath(window.location.pathname);
    const visibleItems = [{ baslik: 'Ana Sayfa', link: '/index.html', emoji: '🏠', iconUrl: '/gorseller/logo.png', aktif: true }].concat(items.filter(function(item) {
      const itemPath = normalizeDockPath(item.link);
      return itemPath !== '/' && itemPath !== '/index.html';
    }));
    return '<aside class="shortcut-dock" id="shortcutDock" aria-label="Hızlı araç kısayolları">' +
      '<div class="shortcut-dock-bar" id="shortcutDockBar" role="navigation" aria-label="Öğretmen araçları">' +
        '<button class="shortcut-dock-control shortcut-dock-handle" id="shortcutDockHandle" type="button" aria-label="Kısayol çubuğunu hizala veya sürükle" title="Hizalamak için dokun; taşımak için sürükle">' + gripGlyph + '</button>' +
        '<button class="shortcut-dock-control shortcut-dock-size" id="shortcutDockSmaller" type="button" aria-label="Kısayol çubuğunu küçült" title="Küçült">' + dockGlyph('<path d="M6 12h12"/>') + '</button>' +
        '<div class="shortcut-dock-scroller">' + visibleItems.map(function(item) {
          const icon = dockIconFor(item);
          const itemPath = normalizeDockPath(item.link);
          const isCurrent = itemPath === path || (path === '/' && itemPath === '/index.html');
          return '<a class="shortcut-dock-item" href="' + escHtml(item.link) + '" aria-label="' + escAttr(item.baslik) + '" title="' + escHtml(item.baslik) + '"' + (isCurrent ? ' aria-current="page"' : '') + '>' +
            '<span class="shortcut-dock-icon">' + icon + '</span><span class="shortcut-dock-label">' + escHtml(item.baslik) + '</span></a>';
        }).join('') + '</div>' +
        '<button class="shortcut-dock-control shortcut-dock-size" id="shortcutDockLarger" type="button" aria-label="Kısayol çubuğunu büyüt" title="Büyüt">' + dockGlyph('<path d="M6 12h12M12 6v12"/>') + '</button>' +
        '<button class="shortcut-dock-control shortcut-dock-reset" id="shortcutDockReset" type="button" aria-label="Kısayol çubuğu konumunu ortaya al" title="Konumu ortaya al">' + dockGlyph('<path d="M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4"/><circle cx="12" cy="12" r="3"/>') + '</button>' +
        '<button class="shortcut-dock-control shortcut-dock-close" id="shortcutDockClose" type="button" aria-label="Kısayol çubuğunu gizle" title="Kısayolları gizle">' + dockGlyph('<path d="m7 7 10 10M17 7 7 17"/>') + '</button>' +
      '</div>' +
      '<button class="shortcut-dock-reopen" id="shortcutDockReopen" type="button" aria-label="Araç kısayollarını göster" aria-controls="shortcutDockBar" aria-expanded="false">' + launcherGlyph + '<span>Araçlar</span>' + dockGlyph('<path d="m8 14 4-4 4 4"/>') + '</button>' +
    '<span class="sr-only" id="shortcutDockSizeStatus" role="status" aria-live="polite"></span></aside>';
  }

  function initShortcutDock() {
    const dock = document.getElementById('shortcutDock');
    if (!dock || dock.dataset.bound === '1') return;
    let dockStyles = document.querySelector('link[data-shortcut-dock-theme], link[href*="shortcut-dock.css"]');
    if (!dockStyles) {
      dockStyles = document.createElement('link');
      dockStyles.rel = 'stylesheet';
      document.head.appendChild(dockStyles);
    }
    dockStyles.href = '/css/shortcut-dock.css?v=20261030-glass';
    dockStyles.dataset.shortcutDockTheme = '';
    dock.dataset.bound = '1';
    const storageKey = 'kemal_shortcut_dock_state';
    let preferences = { state: 'normal', size: 'normal', position: 'center' };
    let hasSavedDockState = false;
    try {
      const saved = localStorage.getItem(storageKey);
      hasSavedDockState = !!saved;
      preferences = saved && saved.charAt(0) === '{'
        ? Object.assign(preferences, JSON.parse(saved))
        : Object.assign(preferences, { state: saved || 'normal' });
    } catch (error) {
      /* Bozuk eski tercih varsa varsayılan konumu kullan. */
    }
    const globalDockState = preferences.state === 'large' ? 'normal' : preferences.state;
    const isPlatformHome = document.body.classList.contains('home-platform');
    // Tercih kaydedilmemişse araç çubuğu içeriğin üstünü kapatmasın; küçük "Araçlar" düğmesiyle açılır.
    if (!isPlatformHome && !hasSavedDockState) preferences.state = 'hidden';
    if (isPlatformHome && initShortcutDock.homePreferences) {
      preferences = Object.assign(preferences, initShortcutDock.homePreferences);
    }
    const dockSizes = ['mini', 'compact', 'small', 'normal', 'large'];
    if (!dockSizes.includes(preferences.size)) preferences.size = 'normal';
    function savePreferences(appearanceChanged) {
      if (isPlatformHome) {
        initShortcutDock.homePreferences = Object.assign({}, preferences);
        if (!appearanceChanged) return;
      }
      const savedPreferences = Object.assign({}, preferences, { state: isPlatformHome ? globalDockState : preferences.state });
      try { localStorage.setItem(storageKey, JSON.stringify(savedPreferences)); } catch (error) { /* Device storage may be unavailable. */ }
    }
    if (preferences.state === 'large') {
      preferences.size = 'large';
      preferences.state = 'normal';
    }
    function applyPreferences() {
      const visibleState = isPlatformHome ? homeDockState : preferences.state;
      dock.classList.toggle('is-hidden', visibleState === 'hidden');
      dock.querySelector('#shortcutDockBar').setAttribute('aria-hidden', String(visibleState === 'hidden'));
      dock.querySelector('#shortcutDockReopen').setAttribute('aria-expanded', String(visibleState !== 'hidden'));
      dock.classList.toggle('is-mini', preferences.size === 'mini');
      dock.classList.toggle('is-compact', preferences.size === 'compact');
      dock.dataset.size = preferences.size;
      dock.classList.toggle('is-small', preferences.size === 'small');
      dock.classList.toggle('is-large', preferences.size === 'large');
      dock.dataset.position = ['left', 'center', 'right'].includes(preferences.position) ? preferences.position : 'center';
      dock.querySelector('#shortcutDockSmaller').disabled = preferences.size === 'mini';
      dock.querySelector('#shortcutDockLarger').disabled = preferences.size === 'large';
    }
    function setState(value) {
      if (isPlatformHome) {
        homeDockState = value;
        preferences.state = value;
        savePreferences();
      } else {
        preferences.state = value;
        savePreferences();
      }
      applyPreferences();
    }
    function changeSize(direction) {
      const current = dockSizes.indexOf(preferences.size);
      preferences.size = dockSizes[Math.max(0, Math.min(dockSizes.length - 1, current + direction))];
      savePreferences(true);
      applyPreferences();
      const status = document.getElementById('shortcutDockSizeStatus');
      if (status) status.textContent = 'Araç çubuğu: ' + ({ mini: 'En küçük', compact: 'Kompakt', small: 'Küçük', normal: 'Normal', large: 'Büyük' })[preferences.size];
    }
    function setPosition(position) {
      preferences.position = position;
      savePreferences(true);
      applyPreferences();
    }
    applyPreferences();
    dock.querySelector('#shortcutDockClose').addEventListener('click', function() { setState('hidden'); dock.querySelector('#shortcutDockReopen').focus(); });
    dock.querySelector('#shortcutDockReopen').addEventListener('click', function() { setState('normal'); dock.querySelector('#shortcutDockHandle').focus(); });
    dock.querySelector('#shortcutDockSmaller').addEventListener('click', function() { changeSize(-1); });
    dock.querySelector('#shortcutDockLarger').addEventListener('click', function() { changeSize(1); });
    dock.querySelector('#shortcutDockReset').addEventListener('click', function() { setPosition('center'); });

    const handle = dock.querySelector('#shortcutDockHandle');
    let dragStartX = null;
    function finishDrag(event) {
      if (dragStartX === null) return;
      const moved = Math.abs(event.clientX - dragStartX);
      if (moved > 8) {
        const third = window.innerWidth / 3;
        setPosition(event.clientX < third ? 'left' : (event.clientX > third * 2 ? 'right' : 'center'));
        handle.dataset.dragged = 'true';
      }
      dragStartX = null;
      dock.classList.remove('is-dragging');
    }
    handle.addEventListener('pointerdown', function(event) {
      dragStartX = event.clientX;
      dock.classList.add('is-dragging');
      handle.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    handle.addEventListener('pointerup', finishDrag);
    handle.addEventListener('pointercancel', finishDrag);
    handle.addEventListener('click', function() {
      if (handle.dataset.dragged === 'true') {
        delete handle.dataset.dragged;
        return;
      }
      setPosition(preferences.position === 'left' ? 'center' : (preferences.position === 'center' ? 'right' : 'left'));
    });
    handle.addEventListener('keydown', function(event) {
      if (event.key === 'ArrowLeft') { event.preventDefault(); setPosition('left'); }
      if (event.key === 'ArrowRight') { event.preventDefault(); setPosition('right'); }
      if (event.key === 'Home') { event.preventDefault(); setPosition('center'); }
    });
  }

  function renderShortcutDock(data) {
    const existingDock = document.getElementById('shortcutDock');
    if (existingDock) existingDock.remove();
    document.body.insertAdjacentHTML('beforeend', buildShortcutDock(data));
    const fullScreenWorkspace = document.querySelector('.builder-shell, .cube-tool-shell, .geo-tool-shell');
    document.body.classList.toggle('has-shortcut-dock', !!document.getElementById('shortcutDock') && !fullScreenWorkspace);
  }

  function buildAnnounce(data) {
    const activeAnnouncements = (data.duyurular || []).filter(function(item) {
      return item && item.aktif && item.metin;
    });

    if (!activeAnnouncements.length) {
      return '';
    }

    const lane = activeAnnouncements.map(function(item, index) {
      const separator = index === activeAnnouncements.length - 1 ? '' : '<span class="announce-sep">•</span>';
      return '<span class="announce-item">' + item.metin + '</span>' + separator;
    }).join('');

    return '<div class="announce-bar" id="announceBar"><div class="announce-track">' + lane + '</div></div>';
  }

  function renderChrome(data) {
    const previousSearch = document.getElementById('siteSearchOverlay');
    const searchWasOpen = previousSearch && previousSearch.classList.contains('open');
    const previousMenu = document.getElementById('navLinks');
    const menuWasOpen = previousMenu && previousMenu.classList.contains('open');
    const previousInput = document.getElementById('siteSearchInput');
    const previousQuery = previousInput ? previousInput.value : '';
    const themeFocus = document.activeElement && document.activeElement.hasAttribute('data-theme-switch')
      ? '[data-theme-switch]' : (document.activeElement && document.activeElement.hasAttribute('data-theme-system') ? '[data-theme-system]' : null);
    const focused = searchWasOpen && previousSearch.contains(document.activeElement) ? document.activeElement : null;
    const focusId = focused && focused.id;
    const focusHref = focused && focused.classList.contains('site-search-result') ? focused.getAttribute('href') : null;
    const selectionStart = previousInput && previousInput.selectionStart;
    const selectionEnd = previousInput && previousInput.selectionEnd;
    const announceTargetId = 'kemalAnnounceMount';
    const navTargetId = 'kemalNavMount';
    const footerTargetId = 'kemalFooterMount';

    let announceTarget = document.getElementById(announceTargetId);
    if (!announceTarget) {
      announceTarget = document.createElement('div');
      announceTarget.id = announceTargetId;
      document.body.insertAdjacentElement('afterbegin', announceTarget);
    }

    let navTarget = document.getElementById(navTargetId);
    if (!navTarget) {
      navTarget = document.createElement('div');
      navTarget.id = navTargetId;
      announceTarget.insertAdjacentElement('afterend', navTarget);
    }

    let footerTarget = document.getElementById(footerTargetId);
    if (!footerTarget) {
      footerTarget = document.createElement('div');
      footerTarget.id = footerTargetId;
      document.body.insertAdjacentElement('beforeend', footerTarget);
    }

    announceTarget.innerHTML = buildAnnounce(data);
    navTarget.classList.add('platform-chrome');
    footerTarget.classList.add('platform-chrome');
    navTarget.innerHTML = buildAccountBar() + buildNavbar(data) + buildSearchShell();
    footerTarget.innerHTML = buildFooter();
    if (window.kemalTheme) window.kemalTheme.mountControls();
    if (themeFocus) {
      const restoredThemeControl = navTarget.querySelector(themeFocus);
      if (restoredThemeControl) restoredThemeControl.focus({ preventScroll: true });
    }
    renderShortcutDock(data);
    initAccessibilityLandmarks();
    if (searchWasOpen) {
      // Remote site data can arrive while a visitor is already searching.
      // Keep the query and dialog instead of leaving a closed overlay with a locked body.
      const input = document.getElementById('siteSearchInput');
      const restoredFocus = focusId ? document.getElementById(focusId) : input;
      const loadingSearch = openSiteSearch(previousQuery, { preserveFocus: true });
      if (restoredFocus) restoredFocus.focus();
      if (focusId === 'siteSearchInput' && typeof selectionStart === 'number' && typeof input.setSelectionRange === 'function') {
        input.setSelectionRange(selectionStart, selectionEnd);
      }
      if (focusHref) loadingSearch.then(function() {
        const overlay = document.getElementById('siteSearchOverlay');
        if (!overlay || !overlay.classList.contains('open') || document.activeElement !== input) return;
        const match = Array.from(overlay.querySelectorAll('.site-search-result')).find(function(link) {
          return link.getAttribute('href') === focusHref;
        });
        if (match) match.focus();
      });
    } else if (menuWasOpen) {
      // A rebuilt closed menu must not leave the previous menu's scroll lock behind.
      document.body.style.overflow = '';
    }
  }

  function initAccessibilityLandmarks() {
    const body = document.body;
    if (!body) return;

    // Older content pages do not all contain a <main>. Give the first meaningful
    // content block a stable landmark target without changing their layouts.
    const mainContent = body.querySelector('main, [role="main"]') ||
      Array.from(body.children).find(function(element) {
        return element.matches('header, section, .teacher-tools, .tools-page');
      });
    if (!mainContent) return;

    if (!mainContent.id) mainContent.id = 'main-content';
    if (!mainContent.hasAttribute('tabindex')) mainContent.setAttribute('tabindex', '-1');
    if (mainContent.tagName !== 'MAIN' && !mainContent.hasAttribute('role')) mainContent.setAttribute('role', 'main');

    let skipLink = document.getElementById('skipToContent');
    if (!skipLink) {
      skipLink = document.createElement('a');
      skipLink.id = 'skipToContent';
      skipLink.className = 'skip-link';
      skipLink.textContent = 'Ana içeriğe geç';
    }
    skipLink.href = '#' + mainContent.id;
    // Ortak gezinme dinamik ekleniyor; atlama bağlantısı her zaman ilk sekme durağıdır.
    body.insertAdjacentElement('afterbegin', skipLink);
  }

  function closeNavigation(restoreFocus) {
    const links = document.getElementById('navLinks');
    const hamburger = document.getElementById('hamBtn');
    const wasMobileOpen = links && links.classList.contains('open');
    const expandedItem = links && links.querySelector('.nav-item.open');
    const returnFocus = wasMobileOpen ? hamburger : (expandedItem && expandedItem.querySelector('.nav-btn:not(a)'));
    if (links) {
      links.classList.remove('open');
      links.querySelectorAll('.nav-item.open').forEach(function(item) {
        item.classList.remove('open');
        const button = item.querySelector('.nav-btn:not(a)');
        if (button) button.setAttribute('aria-expanded', 'false');
      });
    }
    if (hamburger) {
      hamburger.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
    }
    const searchOverlay = document.getElementById('siteSearchOverlay');
    const searchIsOpen = searchOverlay && searchOverlay.classList.contains('open');
    if (!searchIsOpen) {
      document.body.style.overflow = '';
      if (restoreFocus && returnFocus) returnFocus.focus();
    }
  }

  function initHamburger() {
    const btn = document.getElementById('hamBtn');
    const links = document.getElementById('navLinks');
    const navRoot = document.getElementById('mainNav');
    if (!btn || !links || btn.dataset.bound === '1') {
      return;
    }

    btn.dataset.bound = '1';
    btn.addEventListener('click', function() {
      if (links.classList.contains('open')) {
        closeNavigation(false);
      } else {
        btn.classList.add('open');
        links.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
      }
    });
    links.addEventListener('click', function(event) {
      if (event.target.closest('a[href]')) closeNavigation(false);
    });

    links.querySelectorAll('.nav-item').forEach(function(item) {
      const navBtn = item.querySelector('.nav-btn:not(a)');
      if (!navBtn) {
        return;
      }
      navBtn.addEventListener('click', function() {
        const shouldOpen = !item.classList.contains('open');
        links.querySelectorAll('.nav-item.open').forEach(function(other) {
          other.classList.remove('open');
          const otherButton = other.querySelector('.nav-btn:not(a)');
          if (otherButton) otherButton.setAttribute('aria-expanded', 'false');
        });
        item.classList.toggle('open', shouldOpen);
        navBtn.setAttribute('aria-expanded', String(shouldOpen));
        if (shouldOpen && navRoot && navRoot.classList.contains('is-compact')) {
            window.setTimeout(function() {
              item.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
            }, 80);
        }
      });
    });

    if (!document.body.dataset.kemalOutsideNavBound) {
      document.body.dataset.kemalOutsideNavBound = '1';
      document.addEventListener('click', function(event) {
        if (!event.target.closest('.navbar')) {
          closeNavigation(false);
        }
      });
      document.addEventListener('keydown', function(event) {
        if (event.key !== 'Escape') return;
        const menu = document.getElementById('navLinks');
        if (menu && (menu.classList.contains('open') || menu.querySelector('.nav-item.open'))) {
          event.preventDefault();
          closeNavigation(true);
        }
      });
    }

    if (navRoot) {
      syncAdaptiveNav();
    }
  }

  function syncAdaptiveNav() {
    const navRoot = document.getElementById('mainNav');
    const logo = navRoot ? navRoot.querySelector('.nav-logo') : null;
    const links = document.getElementById('navLinks');
    const btn = document.getElementById('hamBtn');
    if (!navRoot || !logo || !links || !btn) {
      return;
    }
    const searchOverlay = document.getElementById('siteSearchOverlay');
    const searchIsOpen = searchOverlay && searchOverlay.classList.contains('open');

    // Erişilebilirlik panelindeki yazı büyütme (CSS zoom) kullanılabilir genişliği daraltır.
    let pageZoom = 1;
    try { pageZoom = parseFloat(window.getComputedStyle(document.body).zoom) || 1; } catch (error) { pageZoom = 1; }
    const viewportWidth = window.innerWidth / pageZoom;
    // 1024 px ve üzeri ekranlarda (iPad yatay, akıllı tahta, küçük dizüstü) menü sığıyorsa açık gösterilir.
    if (viewportWidth <= 1023) {
      navRoot.classList.add('is-compact');
      return;
    }

    if (viewportWidth >= 1440) {
      navRoot.classList.remove('is-compact');
      links.classList.remove('open');
      btn.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      if (!searchIsOpen) document.body.style.overflow = '';
      return;
    }

    const wasOpen = links.classList.contains('open');
    navRoot.classList.remove('is-compact');
    links.classList.remove('open');
    btn.classList.remove('open');

    const availableWidth = navRoot.clientWidth - logo.offsetWidth - btn.offsetWidth - 36;
    const needsCompact = links.scrollWidth > availableWidth;
    navRoot.classList.toggle('is-compact', needsCompact);

    if (needsCompact && wasOpen) {
      links.classList.add('open');
      btn.classList.add('open');
    } else if (!needsCompact) {
      if (!searchIsOpen) document.body.style.overflow = '';
    }
    btn.setAttribute('aria-expanded', String(needsCompact && wasOpen));
  }

  function bindAdaptiveNavResize() {
    if (document.body.dataset.kemalAdaptiveNavBound === '1') {
      return;
    }
    document.body.dataset.kemalAdaptiveNavBound = '1';
    let resizeTimer = 0;
    window.addEventListener('resize', function() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(syncAdaptiveNav, 120);
    }, { passive: true });
  }

  function getActiveNavKey() {
    const current = new URL(window.location.href);
    const path = current.pathname;

    if (path.startsWith('/hizli-okuma/')) {
      return 'hizliokuma';
    }
    if (path.startsWith('/sinav_sitesi/')) {
      return 'sinavlar';
    }
    if (path.startsWith('/bilsem/')) {
      return 'bilsem';
    }
    if (path.startsWith('/oyun/')) {
      return 'oyunlar';
    }
    if (path === '/ogretmen-araclari.html' || path.startsWith('/ogretmen/') || path.startsWith('/ogretmen-ajandasi/')) {
      return 'ogretmen';
    }
    if (path === '/yeni.html' || path === '/dokuman.html' || path === '/sinif-kaynaklari.html' || path === '/ders.html' || path.startsWith('/siniflar/')) return 'dersler';
    if (path === '/ders.html') {
      const grade = normalizeGradeKey(current.searchParams.get('sinif'));
      if (grade === '1' || grade === '2' || grade === '3' || grade === '4') {
        return grade;
      }
      if (grade === '5' || grade === '6' || grade === '7') {
        return 'ortaokul';
      }
    }
    if (path.startsWith('/siniflar/1-sinif.html') || path.startsWith('/1_sinif/')) {
      return '1';
    }
    if (path.startsWith('/siniflar/2-sinif.html') || path.startsWith('/2_sinif/')) {
      return '2';
    }
    if (path.startsWith('/siniflar/3-sinif.html') || path.startsWith('/3_sinif/')) {
      return '3';
    }
    if (path.startsWith('/siniflar/4-sinif.html') || path.startsWith('/4_sinif/')) {
      return '4';
    }
    if (path.startsWith('/siniflar/ortaokul.html') || path.startsWith('/5_sinif/') || path.startsWith('/6_sinif/') || path.startsWith('/7_sinif/')) {
      return 'ortaokul';
    }
    return '';
  }

  function highlightActiveLink() {
    const current = new URL(window.location.href);
    const activeNavKey = getActiveNavKey();
    const navRoot = document.getElementById('mainNav');

    if (!navRoot) {
      return;
    }

    navRoot.querySelectorAll('.nav-item').forEach(function(item) {
      const legacyCourseKey = ['1', '2', '3', '4', 'ortaokul'].includes(activeNavKey);
      item.classList.toggle('is-active', item.dataset.navKey === (legacyCourseKey ? 'dersler' : activeNavKey));
    });

    navRoot.querySelectorAll('.dd-item, .nav-btn').forEach(function(link) {
      link.removeAttribute('aria-current');
      if (!link.href) {
        return;
      }
      try {
        const target = new URL(link.href, current.origin);
        const samePath = normalizePathname(target.pathname) === normalizePathname(current.pathname);
        const sameSubject =
          target.pathname !== '/ders.html' ||
          (
            target.searchParams.get('sinif') === current.searchParams.get('sinif') &&
            target.searchParams.get('ders') === current.searchParams.get('ders')
          );

        if (samePath && sameSubject && current.pathname !== '/') {
          link.style.color = 'var(--purple)';
          link.style.fontWeight = '800';
          link.setAttribute('aria-current', 'page');
        } else {
          link.style.color = '';
          link.style.fontWeight = '';
        }
      } catch (error) {
        /* no-op */
      }
    });
  }

  function initScrollReveal() {
    const elements = document.querySelectorAll('.grade-card, .qcard, .hstat');
    if (!elements.length || !('IntersectionObserver' in window)) {
      return;
    }

    const observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          entry.target.style.animation = 'slideUp .5s ease both';
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    elements.forEach(function(element) {
      observer.observe(element);
    });
  }

  function initTeacherWorkspaceFocus() {
    const path = String(window.location.pathname || '').toLowerCase();
    const workspace = path.indexOf('/ogretmen/') === 0
      ? document.querySelector('.tools-page .workspace.is-visible')
      : null;
    if (!workspace) {
      return;
    }

    window.addEventListener('load', function() {
      // Bağlantı hedefi ve geri/ileri gezinmeler, tarayıcının kendi konumunu korur.
      if (window.location.hash || window.scrollY > 4) {
        return;
      }
      const navigation = window.performance && window.performance.getEntriesByType
        ? window.performance.getEntriesByType('navigation')[0]
        : null;
      if (navigation && navigation.type === 'back_forward') {
        return;
      }
      window.requestAnimationFrame(function() {
        const workspaceTop = workspace.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: Math.max(0, workspaceTop - 8), behavior: 'auto' });
      });
    }, { once: true });
  }

  function isChromeEnabled() {
    return !document.body || document.body.dataset.kemalChrome !== 'off';
  }

  function isLocalActivity() {
    return document.body?.dataset.kemalLocal === 'true';
  }

  async function fetchDynamicMenuItems() {
    try {
      if (!window.kemalSiteStore) return;
      var config = window.kemalSiteStore.getConfig ? window.kemalSiteStore.getConfig() : null;
      if (!config || !config.supabaseUrl) return;
      var endpoint = config.supabaseUrl.replace(/\/$/, '') + '/rest/v1/menu_ogeler?select=*&active=eq.true&order=sort_order.asc';
      var response = await fetch(endpoint, {
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: 'Bearer ' + config.supabaseAnonKey,
        },
      });
      if (response.ok) {
        var rows = await response.json();
        if (Array.isArray(rows)) {
          dynamicNavItems = rows;
        }
      }
    } catch (e) {
      /* Tablo henüz oluşturulmamışsa sessizce atla */
    }
  }

  function getClassPanelGrades() {
    const path = String(window.location && window.location.pathname ? window.location.pathname : '');
    const match = path.match(/\/siniflar\/([1-4])-sinif\.html$/);
    if (match) {
      return [match[1]];
    }
    if (path.endsWith('/siniflar/ortaokul.html')) {
      return ['5', '6', '7', '8'];
    }
    return [];
  }

  function injectDynamicClassCards() {
    const grades = getClassPanelGrades();
    if (!grades.length || !dynamicNavItems.length) {
      return;
    }

    const grid = document.querySelector('.sp-grid');
    if (!grid) {
      return;
    }

    const existingHrefs = new Set(Array.prototype.slice.call(grid.querySelectorAll('a[href]')).map(function(link) {
      return link.getAttribute('href');
    }));

    dynamicNavItems.forEach(function(item) {
      const grade = normalizeGradeKey(item.sinif);
      if (!grades.includes(grade)) {
        return;
      }

      const href = buildSubjectUrl(grade, item.ders_key);
      if (href === '#' || existingHrefs.has(href)) {
        return;
      }

      const gradeMeta = GRADE_META[grade] || {};
      const card = document.createElement('a');
      card.href = href;
      card.className = 'sp-card';
      card.style.setProperty('--sp-color', gradeMeta.color || '#6C3DED');
      card.innerHTML =
        '<span class="sp-card-em">' + escHtml(item.icon || '📄') + '</span>' +
        '<div class="sp-card-title">' + escHtml(item.label) + '</div>' +
        '<div class="sp-card-sub">Bu ders için eklenen sayfa ve dokümanlar.</div>' +
        '<span class="sp-card-btn">Derse Git →</span>';
      grid.appendChild(card);
      existingHrefs.add(href);
    });
  }

  async function hydrateChrome() {
    const initialData = getSyncData();

    initAccessibilityLandmarks();

    if (isChromeEnabled()) {
      renderChrome(initialData);
      initSiteSearch();
      initSiteAccount();
      initShortcutDock();
      scanContentControls(document);
    } else if (isShortcutDockOnly()) {
      renderShortcutDock(initialData);
      initShortcutDock();
    }
    repairLegacyLinks(document);
  initHamburger();
  bindAdaptiveNavResize();
  syncAdaptiveNav();
  highlightActiveLink();
  initScrollReveal();
  initTeacherWorkspaceFocus();

    if (!window.kemalSiteStore) {
      return initialData;
    }

    const remoteData = await window.kemalSiteStore.loadSiteData();
    // Dinamik menü öğelerini çek ve nav'ı güncelle
    await fetchDynamicMenuItems();
    if (isChromeEnabled()) {
      renderChrome(remoteData);
      initSiteSearch();
      initSiteAccount();
      initShortcutDock();
      scanContentControls(document);
    } else if (isShortcutDockOnly()) {
      renderShortcutDock(remoteData);
      initShortcutDock();
    }
    injectDynamicClassCards();
    repairLegacyLinks(document);
    initHamburger();
    bindAdaptiveNavResize();
    syncAdaptiveNav();
    highlightActiveLink();
    initScrollReveal();
    return remoteData;
  }

  async function getDataAsync() {
    if (!window.kemalSiteStore) {
      return getSyncData();
    }
    return window.kemalSiteStore.loadSiteData();
  }

  async function saveData(data, accessToken) {
    if (!window.kemalSiteStore) {
      return data;
    }
    const saved = await window.kemalSiteStore.saveSiteData(data, accessToken);
    if (isChromeEnabled()) {
      renderChrome(saved);
      initSiteSearch();
      initSiteAccount();
      initShortcutDock();
      scanContentControls(document);
    } else if (isShortcutDockOnly()) {
      renderShortcutDock(saved);
      initShortcutDock();
    }
    repairLegacyLinks(document);
    initHamburger();
    highlightActiveLink();
    return saved;
  }

  const seoState = initSeo();
  if (!isLocalActivity()) initContentSafety();
  initAnalytics();
  initGameProgressTracking();
  const ready = hydrateChrome();
  window.addEventListener('kemal-user-auth-changed', function() {
    siteSearchState.items = null;
  });

  window.kemalSiteRoutes = {
    buildSubjectUrl: buildSubjectUrl,
    getSubjectPageData: getSubjectPageData,
    getLegacyRedirectPath: getLegacyRedirectPath,
    repairLegacyLinks: repairLegacyLinks,
    getGradeMenuSections: getGradeMenuSections,
    loadDynamicMenuItems: fetchDynamicMenuItems,
  };

  window.kemalSiteSearch = {
    open: openSiteSearch,
    close: closeSiteSearch,
  };

  window.kemalSite = {
    ready: ready,
    getData: getSyncData,
    getDataSync: getSyncData,
    getDataAsync: getDataAsync,
    saveData: saveData,
    refreshChrome: async function() {
      const data = await getDataAsync();
      if (isChromeEnabled()) {
        renderChrome(data);
        initSiteSearch();
        initSiteAccount();
        scanContentControls(document);
      }
      await fetchDynamicMenuItems();
      injectDynamicClassCards();
      repairLegacyLinks(document);
      initHamburger();
      highlightActiveLink();
      return data;
    },
    trackGameEvent: trackGameEvent,
    getPopularGames: getPopularGames,
  };

  window.kemalSeo = {
    state: seoState,
    update: function(options) {
      return updateSeo(options);
    },
    getCanonicalPath: getCanonicalPath,
  };

  window.kemalAnalytics = {
    init: initAnalytics,
    trackPageview: function(options) {
      return sendAnalyticsEvent('page_view', options || {});
    },
    finish: sendPageLeaveOnce,
  };

  // Çevrimdışı yedek: yalnızca canlı sitede (ya da yerel denemede kemal-sw-test=1 ile).
  function registerOfflineWorker() {
    try {
      if (typeof navigator === 'undefined' || !navigator.serviceWorker || !window.isSecureContext) return;
      var host = String(window.location && window.location.hostname || '');
      var live = host === 'kemalogretmenim.com.tr' || host === 'www.kemalogretmenim.com.tr';
      var test = false;
      try { test = window.localStorage.getItem('kemal-sw-test') === '1'; } catch (error) { test = false; }
      if (!live && !test) return;
      if (/^\/(admin\/|sinav_sitesi\/admin)/.test(window.location.pathname || '')) return;
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(function() {});
    } catch (error) {
      return;
    }
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (document.readyState === 'complete') window.setTimeout(registerOfflineWorker, 1500);
    else window.addEventListener('load', function() { window.setTimeout(registerOfflineWorker, 1500); }, { once: true });
  }
})();
