/*
 * Günlük görev, seri ve rozetler. Etkinlik günleri js/content-progress.js
 * tarafından cihazda tutulur (kemal_activity_days_v1); bu dosya yalnızca okur,
 * hesaplar ve ana sayfa / öğrenci paneli kartını çizer.
 */
(function(root) {
  'use strict';

  var ACTIVITY_KEY = 'kemal_activity_days_v1';
  var PROGRESS_KEY = 'kemal_content_progress_v1';

  var TASKS = [
    { id: 'read', title: 'Bir metin ya da e-kitap oku', href: '/hizli-okuma/index.html', icon: 'book' },
    { id: 'quiz', title: 'Bir sınav ya da çalışma kâğıdı bitir', href: '/sinav_sitesi/index.html', icon: 'exam' },
    { id: 'explore', title: 'Bir ders kaynağını incele', href: '/sinif-kaynaklari.html', icon: 'document' },
  ];

  var BADGES = [
    { id: 'ilk-adim', title: 'İlk adım', hint: 'İlk çalışmanı tamamla', test: function(s) { return s.totalActive >= 1; } },
    { id: 'tam-gun', title: 'Tam gün', hint: 'Bir günde üç görevin hepsini bitir', test: function(s) { return s.fullDays >= 1; } },
    { id: 'seri-3', title: '3 gün seri', hint: 'Üç gün üst üste çalış', test: function(s) { return s.bestStreak >= 3; } },
    { id: 'seri-7', title: 'Haftanın yıldızı', hint: 'Yedi gün üst üste çalış', test: function(s) { return s.bestStreak >= 7; } },
    { id: 'okur-10', title: 'Kitap kurdu', hint: '10 gün okuma yap', test: function(s) { return s.kindDays.read >= 10; } },
    { id: 'sinav-10', title: 'Sınav ustası', hint: '10 gün sınav ya da çalışma bitir', test: function(s) { return s.kindDays.quiz >= 10; } },
    { id: 'seri-30', title: 'Ayın emektarı', hint: 'Otuz gün üst üste çalış', test: function(s) { return s.bestStreak >= 30; } },
  ];

  function dayKey(date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  }

  function shiftDay(key, delta) {
    var parts = key.split('-').map(Number);
    var date = new Date(parts[0], parts[1] - 1, parts[2] + delta);
    return dayKey(date);
  }

  function isActive(entry) {
    return Boolean(entry && Number(entry.count || 0) > 0);
  }

  // days: { 'YYYY-MM-DD': { count, kinds: { read, quiz, explore } } }
  function compute(days, today) {
    var map = days && typeof days === 'object' ? days : {};
    var todayKey = today || dayKey(new Date());
    var todayEntry = map[todayKey] || null;
    var todayKinds = todayEntry && todayEntry.kinds ? todayEntry.kinds : {};

    var cursor = isActive(todayEntry) ? todayKey : shiftDay(todayKey, -1);
    var streak = 0;
    while (isActive(map[cursor])) {
      streak += 1;
      cursor = shiftDay(cursor, -1);
    }

    var keys = Object.keys(map).filter(function(key) { return /^\d{4}-\d{2}-\d{2}$/.test(key) && key <= todayKey; }).sort();
    var best = 0;
    var run = 0;
    var previous = '';
    var fullDays = 0;
    var totalActive = 0;
    var kindDays = { read: 0, quiz: 0, explore: 0 };
    keys.forEach(function(key) {
      var entry = map[key];
      if (!isActive(entry)) return;
      totalActive += 1;
      run = previous && shiftDay(previous, 1) === key ? run + 1 : 1;
      previous = key;
      if (run > best) best = run;
      var kinds = entry.kinds || {};
      Object.keys(kindDays).forEach(function(kind) {
        if (Number(kinds[kind] || 0) > 0) kindDays[kind] += 1;
      });
      if (TASKS.every(function(task) { return Number(kinds[task.id] || 0) > 0; })) fullDays += 1;
    });

    var tasks = TASKS.map(function(task) {
      return Object.assign({}, task, { done: Number(todayKinds[task.id] || 0) > 0 });
    });
    var stats = {
      streak: streak,
      activeToday: isActive(todayEntry),
      bestStreak: Math.max(best, streak),
      fullDays: fullDays,
      totalActive: totalActive,
      kindDays: kindDays,
    };
    var badges = BADGES.map(function(badge) {
      return { id: badge.id, title: badge.title, hint: badge.hint, earned: Boolean(badge.test(stats)) };
    });
    var week = [];
    for (var i = 6; i >= 0; i -= 1) {
      var key = shiftDay(todayKey, -i);
      week.push({ day: key, active: isActive(map[key]) });
    }
    return {
      today: todayKey,
      tasks: tasks,
      doneCount: tasks.filter(function(task) { return task.done; }).length,
      streak: stats.streak,
      activeToday: stats.activeToday,
      bestStreak: stats.bestStreak,
      badges: badges,
      earnedCount: badges.filter(function(badge) { return badge.earned; }).length,
      week: week,
    };
  }

  function readDays(userId) {
    try {
      var raw = root.localStorage.getItem(userId ? ACTIVITY_KEY + '_user_' + userId : ACTIVITY_KEY);
      var data = raw ? JSON.parse(raw) : null;
      return data && data.days && typeof data.days === 'object' ? data.days : {};
    } catch (error) {
      return {};
    }
  }

  // Bu özellikten önce yapılan çalışmalar için içerik kayıtlarının son tarihleri ilk günleri doldurur.
  function seedFromRecords(days, userId) {
    if (Object.keys(days).length) return days;
    try {
      var raw = root.localStorage.getItem(userId ? PROGRESS_KEY + '_user_' + userId : PROGRESS_KEY);
      var store = raw ? JSON.parse(raw) : null;
      var records = store && store.records ? store.records : {};
      var kindOf = { reading: 'read', ebook: 'read', exam: 'quiz', worksheet: 'quiz', document: 'explore', video: 'explore' };
      Object.keys(records).forEach(function(key) {
        var record = records[key] || {};
        var kind = kindOf[record.type];
        var date = new Date(record.updatedAt || '');
        if (!kind || Number.isNaN(date.getTime())) return;
        if (kind === 'quiz' && record.status !== 'completed') return;
        var day = dayKey(date);
        var entry = days[day] || (days[day] = { count: 0, kinds: {} });
        entry.count += 1;
        entry.kinds[kind] = Number(entry.kinds[kind] || 0) + 1;
      });
    } catch (error) {}
    return days;
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var WEEKDAYS = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];

  function renderHtml(result, options) {
    var opts = options || {};
    var streakText = result.streak
      ? result.streak + ' gün seri' + (result.activeToday ? '' : ' · bugün devam ettir')
      : 'Seriyi bugün başlat';
    var week = result.week.map(function(item) {
      var parts = item.day.split('-').map(Number);
      var label = WEEKDAYS[new Date(parts[0], parts[1] - 1, parts[2]).getDay()];
      return '<li class="' + (item.active ? 'is-active' : '') + (item.day === result.today ? ' is-today' : '') + '" title="' + esc(item.day) + (item.active ? ': çalıştın' : '') + '"><span aria-hidden="true">' + esc(label) + '</span><span class="sr-only">' + esc(item.day) + (item.active ? ' çalıştın' : ' çalışma yok') + '</span></li>';
    }).join('');
    var tasks = result.tasks.map(function(task) {
      return '<li class="' + (task.done ? 'is-done' : '') + '">' +
        '<span class="daily-check" aria-hidden="true">' + (task.done ? '✓' : '') + '</span>' +
        (task.done
          ? '<span>' + esc(task.title) + '<span class="sr-only"> (tamamlandı)</span></span>'
          : '<a href="' + esc(task.href) + '">' + esc(task.title) + '</a>') +
      '</li>';
    }).join('');
    var badges = result.badges.map(function(badge) {
      return '<li class="' + (badge.earned ? 'is-earned' : '') + '" title="' + esc(badge.hint) + '">' +
        '<span class="daily-badge-medal" aria-hidden="true">' + (badge.earned ? '★' : '☆') + '</span>' +
        '<span><strong>' + esc(badge.title) + '</strong><small>' + esc(badge.earned ? 'Kazanıldı' : badge.hint) + '</small></span>' +
      '</li>';
    }).join('');
    return '<div class="daily-goals' + (opts.compact ? ' is-compact' : '') + '">' +
      '<div class="daily-goals-head">' +
        '<div><p class="daily-goals-kicker">BUGÜNÜN GÖREVLERİ</p><h3>' + result.doneCount + ' / ' + result.tasks.length + ' tamamlandı</h3></div>' +
        '<div class="daily-streak' + (result.streak ? ' has-streak' : '') + '"><span class="daily-streak-flame" aria-hidden="true">🔥</span><span>' + esc(streakText) + '</span></div>' +
      '</div>' +
      '<ul class="daily-week" aria-label="Son yedi gün">' + week + '</ul>' +
      '<ul class="daily-tasks">' + tasks + '</ul>' +
      '<details class="daily-badges"' + (opts.openBadges ? ' open' : '') + '><summary>Rozetler · ' + result.earnedCount + ' / ' + result.badges.length + '</summary><ul>' + badges + '</ul></details>' +
      '<p class="daily-note">Görevler bu cihazda yaptığın çalışmalardan hesaplanır. En uzun serin: ' + result.bestStreak + ' gün.</p>' +
    '</div>';
  }

  function currentUserId() {
    var auth = root.kemalUserAuth;
    var user = auth && typeof auth.getUser === 'function' ? auth.getUser() : null;
    return user && user.id ? String(user.id) : '';
  }

  function renderInto(element, options) {
    if (!element) return null;
    var userId = currentUserId();
    var result = compute(seedFromRecords(readDays(userId), userId));
    element.innerHTML = renderHtml(result, options);
    return result;
  }

  var api = { compute: compute, renderHtml: renderHtml, renderInto: renderInto, dayKey: dayKey, shiftDay: shiftDay, TASKS: TASKS, BADGES: BADGES };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.kemalDailyGoals = api;
})(typeof window !== 'undefined' ? window : null);
