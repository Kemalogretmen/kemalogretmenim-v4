(function() {
  'use strict';
  if (window.kemalUserAuth) return;

  var SUPABASE_SRC = '/js/vendor/supabase-2.118.0.min.js';
  var READY_EVENT = 'kemal-user-auth-ready';
  var CHANGE_EVENT = 'kemal-user-auth-changed';
  var ACTIVITY_PREFIX = 'kemal_student_activity_v1_';
  var client = null;
  var readyPromise = null;
  var sdkPromise = null;
  var authSubscriptionInstalled = false;
  var refreshRevision = 0;
  var authRefreshTimer = 0;
  var activityTimer = 0;
  var lastActivityTick = 0;
  var refreshPromise = null;
  var refreshEpoch = 0;
  var profileVerifiedAt = 0;
  var recoveryTimer = 0;
  var recoveryAttempts = 0;
  var lastRecovery = 0;
  var PROFILE_RECHECK_MS = 60000;
  var RECOVERY_DELAYS = [3000, 10000, 30000];
  var AGENDA_EXIT_KEY = 'kemal.agenda.session-ended.v1';
  var signOutGuards = new Set();
  var agendaCleanup = Promise.resolve();
  var signOutPromise = null;
  var state = {
    ready: false,
    session: null,
    user: null,
    profile: null,
  };

  function agendaDeviceKey(key) {
    return /^(kemalOgretmenAjandasi\.v1(?:\.|$)|kemalAgendaUygulama\.|sanal_optik_|ogretmen_plan_v2$|kemal\.mobile\.(?:agenda\.|account\.))/.test(key) ||
      /^(kemal_exam_admin_karne_result_v1|kemal_hizli_okuma_karne_result_v1|kemal_okuma_karne_selected_result_v1)$/.test(key) ||
      /^okuma_(?:metin|kullanici|sure_sn|wpm|cevaplar|attempt_id|son_oturum|secili_akis|karne_|baslangic_tarihi)/.test(key);
  }

  function clearAgendaStorage(storage) {
    if (!storage) return;
    var keys = [];
    for (var i = 0; i < storage.length; i++) {
      var key = storage.key(i);
      if (key && agendaDeviceKey(key)) keys.push(key);
    }
    keys.forEach(function(key) {
      storage.removeItem(key);
      if (storage.getItem(key) !== null) throw new Error('Cihazdaki ajanda kopyası temizlenemedi.');
    });
  }

  function agendaHasUnconfirmedEdits() {
    var storage = window.localStorage;
    if (!storage) return false;
    if (storage.getItem('kemalOgretmenAjandasi.v1.dirty') || storage.getItem('kemalAgendaUygulama.dirty')) return true;
    var raw = storage.getItem('kemalOgretmenAjandasi.v1');
    if (!raw && !storage.getItem('ogretmen_plan_v2')) return false;
    try {
      var receipt = JSON.parse(storage.getItem('kemalOgretmenAjandasi.v1.synced') || 'null');
      var document = JSON.parse(raw || 'null');
      return !receipt || receipt.owner !== storage.getItem('kemalOgretmenAjandasi.v1.owner') || receipt.updatedAt !== document?.updatedAt;
    } catch { return true; }
  }

  function deleteAgendaDatabase(name) {
    return new Promise(function(resolve, reject) {
      var request = window.indexedDB.deleteDatabase(name);
      var timer = window.setTimeout(function() { reject(new Error('Ajanda yedeği temizlenemedi. Açık ajanda sekmelerini kapatıp yeniden çıkış yapın.')); }, 5000);
      request.onsuccess = function() { window.clearTimeout(timer); resolve(); };
      request.onerror = function() { window.clearTimeout(timer); reject(new Error('Ajanda yedeği temizlenemedi.')); };
      // Open agenda connections close themselves on versionchange. Do not
      // report a blocked deletion as a successful sign-out cleanup.
    });
  }

  function clearAgendaRecovery() {
    if (!window.indexedDB) return Promise.resolve();
    // The second one belongs to the optical and private lesson part of the agenda.
    return Promise.all(['kemal-ogretmen-ajandasi-recovery', 'sanal_optik_ajanda_db'].map(deleteAgendaDatabase));
  }

  function concealPrivateAccountPage() {
    var pathname = window.location && window.location.pathname || '';
    if (!/\/(?:(?:ogretmen|ogrenci|veli)-paneli|hizli-okuma\/karne|sinav_sitesi\/ogrenci-karne)(?:\.html)?\/?$/.test(pathname)) return null;
    var style = document.createElement('style');
    style.textContent = 'html[data-kemal-account-locked] body > :not(#kemalSignedOutNotice){display:none!important} #kemalSignedOutNotice{max-width:640px;margin:40px auto;padding:24px;}';
    document.head.appendChild(style);
    document.documentElement.setAttribute('data-kemal-account-locked','');
    var notice = document.createElement('section'); notice.id = 'kemalSignedOutNotice'; notice.setAttribute('role','status');
    var title = document.createElement('h1'); title.textContent = 'Oturum kapandı';
    var message = document.createElement('p'); message.textContent = 'Bu cihazdaki ajanda kopyaları temizleniyor.';
    notice.appendChild(title); notice.appendChild(message); document.body.replaceChildren(notice);
    return { notice: notice, message: message };
  }

  function endAgendaSession(broadcast) {
    window.dispatchEvent(new CustomEvent('kemal-agenda-session-ending'));
    var lockedPage = concealPrivateAccountPage();
    try {
      if (broadcast && window.localStorage) window.localStorage.setItem(AGENDA_EXIT_KEY, String(Date.now()) + ':' + Math.random());
      clearAgendaStorage(window.localStorage);
      clearAgendaStorage(window.sessionStorage);
      agendaCleanup = clearAgendaRecovery();
    } catch (error) { agendaCleanup = Promise.reject(error); }
    // Auth callbacks cannot await storage cleanup while holding Supabase's lock.
    agendaCleanup.then(function() {
      if (!lockedPage) return;
      lockedPage.message.textContent = 'Hesabınızı açmak için yeniden giriş yapın.';
      var link = document.createElement('a'); link.href = '/giris.html'; link.textContent = 'Giriş Yap'; lockedPage.notice.appendChild(link);
    }, function(error) {
      console.warn(error.message);
      if (lockedPage) lockedPage.message.textContent = error.message;
    });
    return agendaCleanup;
  }

  window.addEventListener('storage', function(event) {
    if (event.key === AGENDA_EXIT_KEY && event.newValue) void endAgendaSession(false);
  });

  function getConfig() {
    if (!window.kemalSiteStore || typeof window.kemalSiteStore.getConfig !== 'function') {
      throw new Error('Site yapılandırması yüklenemedi.');
    }
    return window.kemalSiteStore.getConfig();
  }

  function withDeadline(work, onTimeout) {
    var timer;
    var timeout = new Promise(function(_, reject) {
      timer = window.setTimeout(function() {
        if (onTimeout) onTimeout();
        var error = new Error('Oturum bağlantısı zaman aşımına uğradı.');
        error.code = 'AUTH_TIMEOUT'; reject(error);
      }, 8000);
    });
    return Promise.race([work, timeout]).finally(function() { window.clearTimeout(timer); });
  }

  function ensureSupabase() {
    if (window.supabase) {
      return Promise.resolve(window.supabase);
    }
    if (sdkPromise) return sdkPromise;
    var script = document.querySelector('script[src="' + SUPABASE_SRC + '"]');
    var created = !script;
    if (!script) { script = document.createElement('script'); script.src = SUPABASE_SRC; script.async = true; }
    var loaded, failed;
    var loading = new Promise(function(resolve, reject) {
      loaded = function() { if (window.supabase) resolve(window.supabase); else reject(new Error('Oturum kitaplığı yüklenemedi.')); };
      failed = function() { reject(new Error('Oturum kitaplığı yüklenemedi.')); };
      script.addEventListener('load', loaded, { once: true }); script.addEventListener('error', failed, { once: true });
      if (created) document.head.appendChild(script);
    });
    sdkPromise = withDeadline(loading).catch(function(error) {
      if (created) script.remove(); sdkPromise = null; throw error;
    }).finally(function() { script.removeEventListener('load', loaded); script.removeEventListener('error', failed); });
    return sdkPromise;
  }

  function getClient() {
    if (client) {
      return client;
    }
    var config = getConfig();
    client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    });
    return client;
  }

  function normalizeEmail(value) {
    return String(value || '').trim().toLowerCase();
  }

  function normalizeRole(value) {
    var role = clean(value).toLocaleLowerCase('tr-TR');
    if (role === 'teacher' || role === 'student' || role === 'parent') {
      return role;
    }
    return 'student';
  }

  function clean(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  async function isAdminAccount(user) {
    var email = normalizeEmail(user && user.email);
    if (!email) return false;
    try {
      var result = await getClient()
        .from('admin_users')
        .select('email,active')
        .eq('active', true)
        .ilike('email', email)
        .maybeSingle();
      return !result.error && Boolean(result.data);
    } catch (error) {
      return false;
    }
  }

  function splitName(fullName) {
    var parts = clean(fullName).split(' ').filter(Boolean);
    return {
      firstName: parts.slice(0, Math.max(1, parts.length - 1)).join(' '),
      lastName: parts.length > 1 ? parts.slice(-1).join(' ') : '',
    };
  }

  function normalizeProfile(raw, user) {
    var profile = raw || {};
    var meta = user && user.user_metadata ? user.user_metadata : {};
    var metaName = clean(meta.full_name || meta.name || '');
    var fallback = splitName(metaName);
    var firstName = clean(profile.first_name || meta.first_name || fallback.firstName);
    var lastName = clean(profile.last_name || meta.last_name || fallback.lastName);
    var fullName = clean(profile.full_name || metaName || [firstName, lastName].filter(Boolean).join(' '));
    return Object.assign({}, profile, {
      id: profile.id || (user && user.id) || '',
      email: normalizeEmail(profile.email || (user && user.email) || ''),
      role: profile.role || '',
      first_name: firstName,
      last_name: lastName,
      full_name: fullName,
      city: clean(profile.city),
      district: clean(profile.district),
      school_name: clean(profile.school_name),
      branch: clean(profile.branch),
      grade_level: profile.grade_level || '',
      avatar_url: clean(profile.avatar_url || meta.avatar_url),
      active: profile.active !== false,
    });
  }

  async function createProfileFromUser(user, requestRevision) {
    if (!user || !user.id) {
      return null;
    }
    var meta = user.user_metadata || {};
    var appMeta = user.app_metadata || {};
    if (await isAdminAccount(user)) {
      return null;
    }
    // A timed-out/superseded lookup must not create a late profile in the
    // background after the screen has already reported a connection error.
    if (requestRevision !== undefined && requestRevision !== refreshRevision) throw new Error('Oturum kontrolü yenilendi.');
    var name = clean(meta.full_name || meta.name || '');
    var split = splitName(name);
    var payload = {
      id: user.id,
      role: normalizeRole(meta.role),
      email: normalizeEmail(user.email),
      first_name: clean(meta.first_name || split.firstName),
      last_name: clean(meta.last_name || split.lastName),
      full_name: name || [meta.first_name || split.firstName, meta.last_name || split.lastName].filter(Boolean).join(' '),
      city: clean(meta.city),
      district: clean(meta.district),
      school_id: meta.school_id || null,
      school_name: clean(meta.school_name),
      school_missing: Boolean(meta.school_missing),
      branch: clean(meta.branch),
      grade_level: meta.grade_level ? Number(meta.grade_level) : null,
      teacher_code: clean(meta.teacher_code),
      parent_link_code: clean(meta.parent_link_code),
      approval_status: normalizeRole(meta.role) === 'teacher' ? 'pending' : 'active',
      account_status: 'active',
      auth_provider: clean(appMeta.provider || (Array.isArray(appMeta.providers) ? appMeta.providers[0] : '') || 'email'),
      active: true,
    };
    var response = await getClient()
      .from('user_profiles')
      .upsert(payload, { onConflict: 'id', ignoreDuplicates: true })
      .select('*')
      .maybeSingle();
    if (response.error) throw response.error;
    if (response.data) return response.data;
    var existing = await getClient().from('user_profiles').select('*').eq('id', user.id).maybeSingle();
    if (existing.error) throw existing.error;
    return existing.data || null;
  }

  async function loadProfile(user, requestRevision) {
    if (!user || !user.id) {
      return null;
    }
    var response = await getClient()
      .from('user_profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (response.error) throw response.error;
    if (requestRevision !== undefined && requestRevision !== refreshRevision) throw new Error('Oturum kontrolü yenilendi.');
    if (response.data) {
      return normalizeProfile(response.data, user);
    }
    var created = await createProfileFromUser(user, requestRevision);
    return created ? normalizeProfile(created, user) : null;
  }

  function emit(eventName) {
    window.dispatchEvent(new CustomEvent(eventName, {
      detail: getState(),
    }));
  }

  function refresh() {
    if (refreshPromise && refreshEpoch === refreshRevision) return refreshPromise;
    var work = performRefresh();
    refreshEpoch = refreshRevision;
    refreshPromise = work;
    var clear = function() { if (refreshPromise === work) refreshPromise = null; };
    work.then(clear, clear);
    return work;
  }

  async function performRefresh() {
    var revision = ++refreshRevision;
    var nextUser, nextSession;
    try {
      await ensureSupabase();
      var result = await withDeadline(getClient().auth.getSession());
      if (result.error) throw result.error;
      nextSession = result.data ? result.data.session : null;
      nextUser = nextSession ? nextSession.user : null;
      var nextProfile = nextUser ? await withDeadline(loadProfile(nextUser, revision)) : null;
      if (revision !== refreshRevision) return getState();
      if (state.user && state.user.id !== (nextUser && nextUser.id)) endAgendaSession(true);
      state.session = nextSession; state.user = nextUser; state.profile = nextProfile;
      state.error = ''; state.ready = true;
      profileVerifiedAt = nextProfile ? Date.now() : 0;
      window.clearTimeout(recoveryTimer); recoveryTimer = 0; recoveryAttempts = 0;
      startActivityTracking(); emit(CHANGE_EVENT);
      return getState();
    } catch (error) {
      if (revision !== refreshRevision) return getState();
      ++refreshRevision;
      if (nextUser !== undefined && (!state.user || state.user.id !== (nextUser && nextUser.id))) {
        state.user = nextUser; state.session = nextSession; state.profile = null;
      }
      state.error = 'Hesap bilgileri yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.';
      state.ready = true; emit(CHANGE_EVENT);
      throw error;
    }
  }

  function scheduleRecovery() {
    if (!state.error || recoveryTimer || recoveryAttempts >= RECOVERY_DELAYS.length || document.hidden || window.navigator && window.navigator.onLine === false) return;
    recoveryTimer = window.setTimeout(function() {
      recoveryTimer = 0;
      if (!state.error || document.hidden || window.navigator && window.navigator.onLine === false) return;
      recoveryAttempts++; lastRecovery = Date.now(); readyPromise = null;
      void ready();
    }, RECOVERY_DELAYS[recoveryAttempts]);
  }

  function installAuthSubscription() {
    if (authSubscriptionInstalled || !client) return;
    getClient().auth.onAuthStateChange(function(event, session) {
      if (event === 'INITIAL_SESSION') return;
      ++refreshRevision;
      window.clearTimeout(authRefreshTimer);
      var nextUser = session && session.user;
      var sameUser = !!nextUser && state.user && state.user.id === nextUser.id;
      if (event === 'SIGNED_OUT' || !nextUser) {
        endAgendaSession(true);
        window.clearTimeout(recoveryTimer); recoveryTimer = 0; recoveryAttempts = 0;
        state.session = null; state.user = null; state.profile = null;
        profileVerifiedAt = 0; state.ready = true; state.error = '';
        startActivityTracking(); emit(CHANGE_EVENT);
        return; // An explicit sign-out needs no further session/profile query.
      }
      if (state.user && !sameUser) endAgendaSession(true);
      state.session = session; state.user = nextUser;
      if (!sameUser) { state.profile = null; profileVerifiedAt = 0; state.error = ''; }
      state.ready = !!state.profile;
      startActivityTracking(); emit(CHANGE_EVENT);
      // A token rotation is not a new login. Repeated SIGNED_IN events can also
      // occur on focus. Keep the fresh token and share one bounded profile check.
      var recent = state.profile && !state.error && !refreshPromise && Date.now() - profileVerifiedAt < PROFILE_RECHECK_MS;
      if (recent && (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN')) return;
      // Never call Supabase methods inside its auth callback/lock.
      authRefreshTimer = window.setTimeout(function() { refresh().catch(scheduleRecovery); }, 0);
    });
    authSubscriptionInstalled = true;
  }

  function ready() {
    if (!readyPromise) {
      readyPromise = ensureSupabase().then(async function() {
        // Initialize once before subscribing; Supabase API calls must not run inside auth callbacks.
        await refresh();
        installAuthSubscription();
        return getState();
      }).then(function(result) { emit(READY_EVENT); return result; })
        .catch(function() {
          state.ready = true;
          state.error = 'Hesap bilgileri yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.';
          emit(READY_EVENT); emit(CHANGE_EVENT);
          // Allow the next attempt to recover without reloading or signing out.
          readyPromise = null;
          installAuthSubscription();
          scheduleRecovery();
          return getState();
        });
    }
    return readyPromise;
  }

  function retryReady() {
    window.clearTimeout(recoveryTimer); recoveryTimer = 0; recoveryAttempts = 0;
    readyPromise = null;
    return ready();
  }

  function resumeRecovery() {
    if (!state.error || document.hidden || window.navigator && window.navigator.onLine === false) return;
    if (Date.now() - lastRecovery > 60000) recoveryAttempts = 0;
    scheduleRecovery();
  }
  window.addEventListener('online', resumeRecovery);
  window.addEventListener('pageshow', resumeRecovery);
  document.addEventListener('visibilitychange', resumeRecovery);

  function getState() {
    return {
      ready: state.ready,
      session: state.session,
      user: state.user,
      profile: state.profile,
      error: state.error || '',
    };
  }

  function getPanelHref(profile) {
    var role = profile && profile.role;
    if (role === 'teacher') {
      return '/ogretmen-paneli.html';
    }
    if (role === 'student') {
      return '/ogrenci-paneli.html';
    }
    if (role === 'parent') {
      return '/veli-paneli.html';
    }
    return '/giris.html';
  }

  function getDisplayName() {
    var profile = state.profile || {};
    return clean(profile.full_name || [profile.first_name, profile.last_name].filter(Boolean).join(' ') || (state.user && state.user.email) || '');
  }

  function getStudentInfo() {
    var profile = state.profile || {};
    var user = state.user || {};
    var nameParts = splitName(profile.full_name || '');
    var firstName = clean(profile.first_name || nameParts.firstName);
    var lastName = clean(profile.last_name || nameParts.lastName);
    return {
      accountUid: user.id || '',
      email: normalizeEmail(profile.email || user.email || ''),
      firstName: firstName,
      lastName: lastName,
      fullName: clean(profile.full_name || [firstName, lastName].filter(Boolean).join(' ')),
      grade: profile.grade_level ? String(profile.grade_level) : '',
      sube: clean(profile.branch),
      city: clean(profile.city),
      district: clean(profile.district),
      school: clean(profile.school_name),
      role: profile.role || '',
    };
  }

  function getStudentGradeLevel() {
    var info = getStudentInfo();
    if (!info || info.role !== 'student') {
      return null;
    }
    var grade = parseInt(info.grade, 10);
    return Number.isFinite(grade) && grade > 0 ? grade : null;
  }

  function studentCanAccessGrade(grade) {
    var lockedGrade = getStudentGradeLevel();
    var requestedGrade = parseInt(grade, 10);
    return !lockedGrade || !Number.isFinite(requestedGrade) || requestedGrade === lockedGrade;
  }

  function normalizeContentAccess(input) {
    var meta = input && typeof input === 'object' ? input : { accessScope: input };
    var raw = meta.accessScope || meta.access_scope || meta.visibility || meta.access || meta.contentAccess || '';
    if (meta.oturum_gerekli === true || meta.authRequired === true || meta.requiresAuth === true || meta.login_required === true) {
      raw = 'registered';
    }
    var value = clean(raw).toLocaleLowerCase('tr-TR');
    if (!value || value === 'public' || value === 'herkese-acik' || value === 'herkese açık' || value === 'everyone') {
      return 'public';
    }
    if (value.indexOf('registered') !== -1 || value.indexOf('kayit') !== -1 || value.indexOf('kayıt') !== -1 || value.indexOf('uye') !== -1 || value.indexOf('üye') !== -1 || value.indexOf('auth') !== -1 || value.indexOf('login') !== -1) {
      return 'registered';
    }
    return value === 'private' ? 'registered' : 'public';
  }

  function isSignedIn() {
    return Boolean(state.user && state.user.id);
  }

  function isRegisteredUser() {
    var profile = state.profile || {};
    return isSignedIn() && profile.active !== false;
  }

  function isContentPublic(meta) {
    return normalizeContentAccess(meta) === 'public';
  }

  function requiresRegistration(meta) {
    return normalizeContentAccess(meta) !== 'public';
  }

  function canAccessContent(meta) {
    return !requiresRegistration(meta) || isRegisteredUser();
  }

  function getRegisterRedirectUrl(returnTo) {
    var target = returnTo || (window.location.pathname + window.location.search);
    return '/kayit.html?redirect=' + encodeURIComponent(target);
  }

  function promptRegistration(meta, returnTo) {
    if (canAccessContent(meta)) {
      return true;
    }
    alert('Görüntüleyebilmek için lütfen kayıt olun.');
    window.location.href = getRegisterRedirectUrl(returnTo);
    return false;
  }

  function studentCanAccessContentGrade(meta, grade) {
    if (isContentPublic(meta)) {
      return true;
    }
    return studentCanAccessGrade(grade);
  }

  function readAccessMetaFromNode(node) {
    if (!node || !node.getAttribute) {
      return null;
    }
    return {
      accessScope: node.getAttribute('data-access-scope') || '',
      oturum_gerekli: node.getAttribute('data-oturum-gerekli') === 'true',
      authRequired: node.getAttribute('data-auth-required') === 'true',
    };
  }

  function installContentAccessGuard() {
    if (installContentAccessGuard.done) {
      return;
    }
    installContentAccessGuard.done = true;
    document.addEventListener('click', function(event) {
      var target = event.target && event.target.closest
        ? event.target.closest('[data-access-scope],[data-auth-required],[data-oturum-gerekli]')
        : null;
      if (!target) {
        return;
      }
      var meta = readAccessMetaFromNode(target);
      if (!requiresRegistration(meta) || isRegisteredUser()) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      promptRegistration(meta, target.getAttribute('href') || target.getAttribute('data-reaction-href') || window.location.href);
    }, true);
  }

  function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function getActivityKey(userId) {
    return ACTIVITY_PREFIX + String(userId || '');
  }

  function loadActivity(userId) {
    if (!userId) {
      return { dates: {}, totalSeconds: 0 };
    }
    try {
      var raw = window.localStorage.getItem(getActivityKey(userId));
      var parsed = raw ? JSON.parse(raw) : null;
      return {
        dates: parsed && parsed.dates && typeof parsed.dates === 'object' ? parsed.dates : {},
        totalSeconds: Number(parsed && parsed.totalSeconds || 0),
        lastSeenAt: parsed && parsed.lastSeenAt || '',
      };
    } catch (error) {
      return { dates: {}, totalSeconds: 0 };
    }
  }

  function saveActivity(userId, activity) {
    if (!userId) {
      return;
    }
    try {
      window.localStorage.setItem(getActivityKey(userId), JSON.stringify(activity || {}));
    } catch (error) {
      /* Yerel depolama kapalıysa aktivite sessizce atlanır. */
    }
  }

  function getActivitySummary() {
    var userId = state.user && state.user.id ? state.user.id : '';
    var activity = loadActivity(userId);
    var dates = activity.dates && typeof activity.dates === 'object' ? activity.dates : {};
    return {
      userId: userId,
      dailyLoginCount: Object.keys(dates).filter(function(key) { return dates[key]; }).length,
      totalSeconds: Number(activity.totalSeconds || 0),
      hourPoints: Math.floor(Number(activity.totalSeconds || 0) / 3600),
      lastSeenAt: activity.lastSeenAt || '',
    };
  }

  function touchDailyLogin(userId) {
    var activity = loadActivity(userId);
    activity.dates[getTodayKey()] = true;
    activity.lastSeenAt = new Date().toISOString();
    saveActivity(userId, activity);
  }

  function startActivityTracking() {
    var userId = state.user && state.user.id ? state.user.id : '';
    var profile = state.profile || {};
    window.clearInterval(activityTimer);
    activityTimer = 0;
    lastActivityTick = 0;
    if (!userId || profile.role !== 'student') {
      return;
    }
    touchDailyLogin(userId);
    lastActivityTick = Date.now();
    activityTimer = window.setInterval(function() {
      if (document.hidden) {
        lastActivityTick = Date.now();
        return;
      }
      var now = Date.now();
      var delta = Math.max(0, Math.min(90, Math.round((now - lastActivityTick) / 1000)));
      lastActivityTick = now;
      if (!delta) {
        return;
      }
      var activity = loadActivity(userId);
      activity.dates[getTodayKey()] = true;
      activity.totalSeconds = Math.max(0, Number(activity.totalSeconds || 0)) + delta;
      activity.lastSeenAt = new Date().toISOString();
      saveActivity(userId, activity);
      window.dispatchEvent(new CustomEvent('kemal-user-activity-changed', { detail: getActivitySummary() }));
    }, 60000);
  }

  function getReactionVisitorId(fallback) {
    return state.user && state.user.id ? 'user:' + state.user.id : fallback;
  }

  async function signOut() {
    if (signOutPromise) return signOutPromise;
    signOutPromise = performSignOut().finally(function() { signOutPromise = null; });
    return signOutPromise;
  }

  async function prepareDeviceSignOut() {
    for (var guard of signOutGuards) {
      if (await guard() === false) {
        var cancelled = new Error('Çıkış iptal edildi. Kaydedilmemiş ajanda değişikliklerinizi kontrol edin.');
        cancelled.code = 'AUTH_SIGNOUT_CANCELLED'; throw cancelled;
      }
    }
    // This also protects sign-out initiated from another page on this device.
    if (agendaHasUnconfirmedEdits() &&
        !window.confirm('Ajandada buluta gönderilmemiş değişiklikler olabilir. Çıkışta bu cihazdaki ajanda ve kurtarma yedekleri silinecek. Yedeğinizi indirmediyseniz Vazgeç seçin. Yine de çıkış yapılsın mı?')) {
      var pending = new Error('Çıkış iptal edildi. Önce ajandanızı buluta kaydedin veya yedeğini indirin.');
      pending.code = 'AUTH_SIGNOUT_CANCELLED'; throw pending;
    }
  }

  async function performSignOut() {
    await prepareDeviceSignOut();
    await ensureSupabase();
    // Signing out on this computer must not revoke the tablet/board sessions.
    var result = await getClient().auth.signOut({ scope: 'local' });
    if (result && result.error) throw result.error;
    await endAgendaSession(true);
    ++refreshRevision;
    window.clearTimeout(recoveryTimer); recoveryTimer = 0; recoveryAttempts = 0;
    state.session = null; state.user = null; state.profile = null;
    state.ready = true; state.error = ''; profileVerifiedAt = 0;
    readyPromise = null; startActivityTracking(); emit(CHANGE_EVENT);
  }

  async function signInWithGoogle(redirectTo) {
    await ensureSupabase();
    return getClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectTo || (window.location.origin + '/giris.html'),
      },
    });
  }

  async function requestPasswordReset(email) {
    await ensureSupabase();
    return getClient().auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo: window.location.origin + '/admin/reset-password.html',
    });
  }

  async function updateProfile(patch) {
    await ready();
    if (!state.user || !state.user.id) {
      throw new Error('Profil güncellemek için giriş yapmalısın.');
    }
    var payload = Object.assign({}, patch || {}, {
      id: state.user.id,
      email: normalizeEmail((patch && patch.email) || state.user.email),
    });
    var result = await getClient()
      .from('user_profiles')
      .upsert(payload, { onConflict: 'id' })
      .select('*')
      .maybeSingle();
    if (result.error) {
      throw result.error;
    }
    state.profile = normalizeProfile(result.data, state.user);
    emit(CHANGE_EVENT);
    return state.profile;
  }

  window.kemalUserAuth = {
    ready: ready,
    retry: retryReady,
    refresh: refresh,
    getClient: getClient,
    getState: getState,
    getUser: function() { return state.user; },
    getProfile: function() { return state.profile; },
    getDisplayName: getDisplayName,
    getPanelHref: getPanelHref,
    getStudentInfo: getStudentInfo,
    getStudentGradeLevel: getStudentGradeLevel,
    studentCanAccessGrade: studentCanAccessGrade,
    normalizeContentAccess: normalizeContentAccess,
    isSignedIn: isSignedIn,
    isRegisteredUser: isRegisteredUser,
    isContentPublic: isContentPublic,
    requiresRegistration: requiresRegistration,
    canAccessContent: canAccessContent,
    promptRegistration: promptRegistration,
    studentCanAccessContentGrade: studentCanAccessContentGrade,
    getActivitySummary: getActivitySummary,
    getReactionVisitorId: getReactionVisitorId,
    signOut: signOut,
    registerSignOutGuard: function(guard) { signOutGuards.add(guard); return function() { signOutGuards.delete(guard); }; },
    prepareDeviceSignOut: prepareDeviceSignOut,
    clearAgendaDeviceData: function() { return endAgendaSession(true); },
    signInWithGoogle: signInWithGoogle,
    requestPasswordReset: requestPasswordReset,
    updateProfile: updateProfile,
  };

  // Onaylı öğretmen içerik sayfasındaysa "Sınıfıma ata" düğmesini yükler.
  var ASSIGNABLE_PAGE = /^\/(dokuman|calisma-kagidi|hizli-okuma\/(index|e-kitap-oku)?|hizli-okuma\/|sinav_sitesi\/(index)?|oyun\/(iframe-oyun|matematik-vadisi))(\.html)?$/;
  var assignButtonRequested = false;
  function maybeLoadAssignButton() {
    var profile = state.profile;
    if (assignButtonRequested || !profile || profile.role !== 'teacher' || profile.approval_status !== 'active') return;
    var location = window.location || {};
    if (!ASSIGNABLE_PAGE.test(String(location.pathname || '')) || typeof document === 'undefined' || !document.head) return;
    assignButtonRequested = true;
    var script = document.createElement('script');
    script.src = '/js/sinifima-ata.js?v=20261218';
    script.defer = true;
    document.head.appendChild(script);
  }
  window.addEventListener(READY_EVENT, maybeLoadAssignButton);
  window.addEventListener(CHANGE_EVENT, maybeLoadAssignButton);

  installContentAccessGuard();
  ready();
})();
