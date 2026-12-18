/*
 * "Bu hafta" şeridi: okul takvimindeki hafta, yaklaşan tatil, MEB belirli gün
 * ve haftaları; öğretmen bu cihazda Ders Planı aracına yıllık plan yüklediyse
 * o haftanın kazanımları. Kaynak: MEB 2026-2027 çalışma takvimi (13 Haziran 2026
 * duyurusu) ve Belirli Gün ve Haftalar çizelgesi.
 */
(function(root) {
  'use strict';

  var CALENDAR = {
    label: '2026-2027',
    terms: [
      { name: '1. dönem', start: '2026-09-14', end: '2027-01-22' },
      { name: '2. dönem', start: '2027-02-08', end: '2027-06-25' },
    ],
    breaks: [
      { name: '1. ara tatil', start: '2026-11-16', end: '2026-11-20' },
      { name: 'Yarıyıl tatili', start: '2027-01-25', end: '2027-02-05' },
      { name: '2. ara tatil', start: '2027-03-08', end: '2027-03-12' },
    ],
    milestones: [
      { name: 'Karne günü', date: '2027-01-22' },
      { name: 'Ders yılı sonu', date: '2027-06-25' },
    ],
  };

  // Tarih kuralları: "d" sabit gün, "range" tarih aralığı, "weekOf" o günü içeren hafta (Pzt-Paz),
  // "nthWeek" ayın n. haftası (ayın ilk pazartesisinden başlar), "lastWeek" ayın son tam haftası.
  var SPECIAL_DAYS = [
    { name: 'Gaziler Günü', rule: { d: '09-19' }, q: 'gaziler günü' },
    { name: 'Hayvanları Koruma Günü', rule: { d: '10-04' }, q: 'hayvanları koruma' },
    { name: 'Cumhuriyet Bayramı', rule: { d: '10-29' }, q: 'cumhuriyet bayramı' },
    { name: 'Kızılay Haftası', rule: { range: ['10-29', '11-04'] }, q: 'kızılay' },
    { name: 'Atatürk Haftası', rule: { range: ['11-10', '11-16'] }, q: 'atatürk' },
    { name: 'Dünya Çocuk Hakları Günü', rule: { d: '11-20' }, q: 'çocuk hakları' },
    { name: 'Ağız ve Diş Sağlığı Haftası', rule: { range: ['11-21', '11-27'] }, q: 'diş sağlığı' },
    { name: 'Öğretmenler Günü', rule: { d: '11-24' }, q: 'öğretmenler günü' },
    { name: 'Dünya Engelliler Günü', rule: { d: '12-03' }, q: 'engelliler' },
    { name: 'İnsan Hakları ve Demokrasi Haftası', rule: { weekOf: '12-10' }, q: 'insan hakları demokrasi' },
    { name: 'Tutum, Yatırım ve Türk Malları Haftası', rule: { range: ['12-12', '12-18'] }, q: 'yerli malı' },
    { name: 'Enerji Tasarrufu Haftası', rule: { nthWeek: [1, 2] }, q: 'enerji tasarrufu' },
    { name: 'Vergi Haftası', rule: { lastWeek: 2 }, q: 'vergi' },
    { name: 'Yeşilay Haftası', rule: { weekOf: '03-01' }, q: 'yeşilay' },
    { name: 'Bilim ve Teknoloji Haftası', rule: { range: ['03-08', '03-14'] }, q: 'bilim ve teknoloji' },
    { name: 'İstiklâl Marşı\'nın Kabulü ve Mehmet Âkif Ersoy\'u Anma Günü', rule: { d: '03-12' }, q: 'istiklal marşı' },
    { name: 'Şehitler Günü', rule: { d: '03-18' }, q: 'çanakkale' },
    { name: 'Orman Haftası', rule: { range: ['03-21', '03-26'] }, q: 'orman' },
    { name: 'Kütüphaneler Haftası', rule: { lastMondayWeek: 3 }, q: 'kütüphane' },
    { name: 'Dünya Sağlık Haftası', rule: { range: ['04-07', '04-13'] }, q: 'sağlık' },
    { name: 'Turizm Haftası', rule: { range: ['04-15', '04-22'] }, q: 'turizm' },
    { name: 'Ulusal Egemenlik ve Çocuk Bayramı', rule: { d: '04-23' }, q: '23 nisan' },
    { name: 'Trafik ve İlkyardım Haftası', rule: { nthWeek: [5, 1] }, q: 'trafik' },
    { name: 'Anneler Günü', rule: { nthSunday: [5, 2] }, q: 'anneler günü' },
    { name: 'Engelliler Haftası', rule: { range: ['05-10', '05-16'] }, q: 'engelliler' },
    { name: 'Atatürk\'ü Anma, Gençlik ve Spor Bayramı', rule: { d: '05-19' }, q: '19 mayıs' },
    { name: 'Müzeler Haftası', rule: { range: ['05-18', '05-24'] }, q: 'müze' },
    { name: 'Çevre Koruma Haftası', rule: { nthWeek: [6, 2] }, q: 'çevre' },
    { name: 'Babalar Günü', rule: { nthSunday: [6, 3] }, q: 'babalar günü' },
  ];

  function pad(value) { return String(value).padStart(2, '0'); }
  function key(date) { return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()); }
  function parse(value) { var p = value.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(date, days) { return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days); }
  function monday(date) { var day = (date.getDay() + 6) % 7; return addDays(date, -day); }
  function daysBetween(a, b) { return Math.round((parse(key(b)) - parse(key(a))) / 86400000); }

  function firstMonday(year, month) {
    var date = new Date(year, month - 1, 1);
    while (date.getDay() !== 1) date = addDays(date, 1);
    return date;
  }

  function nthSunday(year, month, n) {
    var date = new Date(year, month - 1, 1);
    while (date.getDay() !== 0) date = addDays(date, 1);
    return addDays(date, (n - 1) * 7);
  }

  // Kuralı, verilen yıl için [başlangıç, bitiş] tarih aralığına çevirir.
  function resolveRule(rule, year) {
    if (rule.d) { var d = parse(year + '-' + rule.d); return [d, d]; }
    if (rule.range) { return [parse(year + '-' + rule.range[0]), parse(year + '-' + rule.range[1])]; }
    if (rule.weekOf) { var m = monday(parse(year + '-' + rule.weekOf)); return [m, addDays(m, 6)]; }
    if (rule.nthWeek) { var s = addDays(firstMonday(year, rule.nthWeek[0]), (rule.nthWeek[1] - 1) * 7); return [s, addDays(s, 6)]; }
    if (rule.nthSunday) { var sun = nthSunday(year, rule.nthSunday[0], rule.nthSunday[1]); return [sun, sun]; }
    if (rule.lastWeek) {
      var last = new Date(year, rule.lastWeek, 0);
      var start = monday(last);
      if (addDays(start, 6).getMonth() !== last.getMonth()) start = addDays(start, -7);
      return [start, addDays(start, 6)];
    }
    if (rule.lastMondayWeek) {
      var end = new Date(year, rule.lastMondayWeek, 0);
      while (end.getDay() !== 1) end = addDays(end, -1);
      return [end, addDays(end, 6)];
    }
    return null;
  }

  function specialDaysForWeek(date) {
    var weekStart = monday(date);
    var weekEnd = addDays(weekStart, 6);
    var found = [];
    [weekStart.getFullYear(), weekEnd.getFullYear()].filter(function(y, i, a) { return a.indexOf(y) === i; }).forEach(function(year) {
      SPECIAL_DAYS.forEach(function(item) {
        var span = resolveRule(item.rule, year);
        if (!span) return;
        if (span[1] >= weekStart && span[0] <= weekEnd && !found.some(function(f) { return f.name === item.name; })) {
          found.push({ name: item.name, q: item.q, start: key(span[0]), end: key(span[1]), single: key(span[0]) === key(span[1]) });
        }
      });
    });
    return found.sort(function(a, b) { return a.start.localeCompare(b.start); });
  }

  function slug(name) {
    return String(name).toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  // Bugünden başlayarak (bugünü kapsayanlar dahil) yaklaşan belirli gün ve haftalar.
  function upcomingSpecialDays(date, count) {
    var today = parse(key(date));
    var list = [];
    [today.getFullYear(), today.getFullYear() + 1].forEach(function(year) {
      SPECIAL_DAYS.forEach(function(item) {
        var span = resolveRule(item.rule, year);
        if (!span || span[1] < today) return;
        list.push({ name: item.name, q: item.q, slug: slug(item.name), start: key(span[0]), end: key(span[1]), single: key(span[0]) === key(span[1]), daysLeft: Math.max(0, daysBetween(today, span[0])), current: span[0] <= today });
      });
    });
    list.sort(function(a, b) { return a.start.localeCompare(b.start); });
    var seen = {};
    return list.filter(function(item) { if (seen[item.slug]) return false; seen[item.slug] = 1; return true; }).slice(0, count || SPECIAL_DAYS.length);
  }

  function schoolStatus(date) {
    var today = key(date);
    var current = null;
    CALENDAR.breaks.forEach(function(item) { if (today >= item.start && today <= item.end) current = { type: 'break', name: item.name, end: item.end }; });
    if (!current) {
      CALENDAR.terms.forEach(function(term) {
        if (today >= term.start && today <= term.end) {
          var week = 0;
          var cursor = parse(term.start);
          var thisMonday = key(monday(date));
          while (key(cursor) <= thisMonday) {
            var cursorKey = key(cursor);
            var isBreak = CALENDAR.breaks.some(function(item) { return cursorKey >= item.start && cursorKey <= item.end; });
            if (!isBreak) week += 1;
            cursor = addDays(cursor, 7);
          }
          current = { type: 'term', name: term.name, week: week };
        }
      });
    }
    if (!current) {
      var first = CALENDAR.terms[0];
      var lastTerm = CALENDAR.terms[CALENDAR.terms.length - 1];
      if (today < first.start) current = { type: 'before', name: 'Ders yılı öncesi' };
      else if (today > lastTerm.end) current = { type: 'after', name: 'Yaz tatili' };
      else current = { type: 'gap', name: 'Tatil' };
    }
    var upcoming = CALENDAR.breaks.concat(CALENDAR.milestones.map(function(m) { return { name: m.name, start: m.date }; }))
      .filter(function(item) { return item.start > today; })
      .sort(function(a, b) { return a.start.localeCompare(b.start); })[0] || null;
    if (upcoming) current.next = { name: upcoming.name, start: upcoming.start, days: daysBetween(date, parse(upcoming.start)) };
    return current;
  }

  // Ders Planı aracındaki yıllık planlardan bu haftanın kazanımları (yalnızca bu cihaz).
  function planOutcomes(date, storage) {
    var raw = null;
    try { raw = storage && storage.getItem('ogretmen_plan_v2'); } catch (error) { raw = null; }
    var data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (error) { data = null; }
    var plans = data && data.yillikPlanlar && typeof data.yillikPlanlar === 'object' ? data.yillikPlanlar : {};
    var today = key(date);
    var out = [];
    Object.keys(plans).forEach(function(subject) {
      var rows = Array.isArray(plans[subject]) ? plans[subject] : [];
      var row = rows.find(function(item) {
        var start = item && item.tarihStart ? key(new Date(item.tarihStart)) : '';
        var end = item && item.tarihEnd ? key(new Date(item.tarihEnd)) : '';
        return start && end && today >= start && today <= end;
      });
      var text = row ? String(row.kazanim || '').replace(/\s+/g, ' ').trim() : '';
      if (text) out.push({ subject: subject, text: text.length > 160 ? text.slice(0, 157) + '…' : text });
    });
    return out;
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  function human(value) { var d = parse(value); return d.getDate() + ' ' + MONTHS[d.getMonth()]; }

  function renderHtml(date, options) {
    var opts = options || {};
    var status = schoolStatus(date);
    var specials = specialDaysForWeek(date);
    var outcomes = opts.outcomes || [];
    var statusText = status.type === 'term' ? status.name + ', ' + status.week + '. hafta'
      : status.type === 'break' ? status.name + ' · son gün ' + human(status.end)
      : status.type === 'before' ? 'Ders yılı başlangıcı: ' + human(CALENDAR.terms[0].start)
      : status.name;
    var nextText = status.next ? status.next.name + ': ' + status.next.days + ' gün kaldı' : '';
    var chips = specials.map(function(item) {
      var when = item.single ? human(item.start) : human(item.start) + '–' + human(item.end);
      return '<button type="button" class="week-strip-chip" data-week-search="' + esc(item.q) + '" title="' + esc(item.name) + ' ile ilgili içerikleri ara"><strong>' + esc(item.name) + '</strong><span>' + esc(when) + '</span></button>';
    }).join('');
    var plan = outcomes.length
      ? '<div class="week-strip-plan"><p>Ders planınıza göre bu haftanın kazanımları</p><ul>' + outcomes.map(function(item) {
          return '<li><strong>' + esc(item.subject) + '</strong> ' + esc(item.text) + '</li>';
        }).join('') + '</ul><a href="/ogretmen-ders-plani.html">Ders planını aç</a></div>'
      : (opts.teacher ? '<p class="week-strip-plan-hint">Yıllık planlarınızı <a href="/ogretmen-ders-plani.html">Ders Planı</a> aracına yüklerseniz bu haftanın kazanımları burada görünür.</p>' : '');
    return '<div class="week-strip-head"><p class="home-eyebrow home-note">Bu hafta</p><h2 id="weekStripTitle">' + esc(statusText) + '</h2>' +
      (nextText ? '<span class="week-strip-next">' + esc(nextText) + '</span>' : '') + '</div>' +
      '<div class="week-strip-days">' + (chips ? '<div class="week-strip-chips" aria-label="Bu haftanın belirli gün ve haftaları">' + chips + '</div>' : '<p class="week-strip-empty">Bu hafta takvimde belirli gün ya da hafta yok.</p>') +
      '<a class="week-strip-all" href="/belirli-gunler.html">Belirli gün ve haftalar takvimi</a></div>' +
      plan;
  }

  function renderInto(element, date) {
    if (!element) return;
    var now = date || new Date();
    var auth = root && root.kemalUserAuth;
    var profile = auth && typeof auth.getProfile === 'function' ? auth.getProfile() : null;
    var isTeacher = Boolean(profile && profile.role === 'teacher');
    var outcomes = planOutcomes(now, root && root.localStorage);
    element.innerHTML = '<div class="home-container week-strip-inner">' + renderHtml(now, { outcomes: outcomes, teacher: isTeacher }) + '</div>';
    element.hidden = false;
  }

  var api = { CALENDAR: CALENDAR, SPECIAL_DAYS: SPECIAL_DAYS, schoolStatus: schoolStatus, specialDaysForWeek: specialDaysForWeek, upcomingSpecialDays: upcomingSpecialDays, slug: slug, planOutcomes: planOutcomes, renderHtml: renderHtml, renderInto: renderInto, key: key };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) {
    root.kemalThisWeek = api;
    var start = function() {
      var element = root.document && root.document.getElementById('homeWeekStrip');
      if (!element) return;
      renderInto(element);
      root.addEventListener('kemal-user-auth-ready', function() { renderInto(element); });
      element.addEventListener('click', function(event) {
        var chip = event.target && event.target.closest ? event.target.closest('[data-week-search]') : null;
        if (!chip) return;
        var query = chip.getAttribute('data-week-search');
        if (root.kemalSiteSearch && typeof root.kemalSiteSearch.open === 'function') root.kemalSiteSearch.open(query);
        else root.location.href = '/sinif-kaynaklari.html';
      });
    };
    if (root.document && root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof window !== 'undefined' ? window : null);
