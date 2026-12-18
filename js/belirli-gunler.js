/* Belirli gün ve haftalar sayfası: yaklaşan günler, her biri için sitedeki
 * ilgili içerikler (arama motoruyla) ve hazır sınıf etkinliği bağlantıları. */
(function() {
  'use strict';
  var W = window.kemalThisWeek;
  var Q = window.kemalSearchQuery;
  if (!W) return;
  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function parse(v) { var p = v.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function human(v) { var d = parse(v); return d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function when(item) { return item.single ? human(item.start) : human(item.start) + '–' + human(item.end); }
  function left(item) {
    if (item.current) return item.single ? 'Bugün' : 'Bu hafta';
    if (item.daysLeft === 1) return 'Yarın';
    return item.daysLeft + ' gün sonra';
  }

  function schoolItems(today) {
    var t = W.key(today);
    var out = [];
    (W.CALENDAR.milestones || []).forEach(function(m) {
      if (m.date >= t) out.push({ name: m.name, start: m.date, end: m.date, single: true, school: true, slug: W.slug(m.name) });
    });
    (W.CALENDAR.breaks || []).forEach(function(b) {
      if (b.end >= t) out.push({ name: b.name, start: b.start, end: b.end, single: false, school: true, slug: W.slug(b.name) });
    });
    out.forEach(function(item) {
      var diff = Math.round((parse(item.start) - parse(t)) / 86400000);
      item.daysLeft = Math.max(0, diff);
      item.current = item.start <= t;
    });
    return out;
  }

  function toolsFor(item) {
    var name = item.name.toLocaleLowerCase('tr-TR');
    var tools = [];
    if (/karne/.test(name)) {
      tools.push(['/ogretmen/belge-studyo.html', 'Başarı belgesi hazırla']);
      tools.push(['/ogretmen-ajandasi/index.html', 'Karne yorumlarını ajandada yaz']);
    } else if (/tatil/.test(name)) {
      tools.push(['/hizli-okuma/index.html', 'Tatil okuma listesi']);
      tools.push(['/oyun/oyunlar.html', 'Tatilde eğitsel oyunlar']);
    } else {
      tools.push(['/ogretmen/poster-yazici.html', 'Pano afişi yazdır']);
      tools.push(['/ogretmen/belge-studyo.html', 'Katılım belgesi hazırla']);
    }
    return tools;
  }

  function card(item, contents) {
    var list = contents && contents.length
      ? '<ul class="days-content">' + contents.map(function(c) {
          var href = /^\/(?!\/)/.test(String(c.href || '')) ? c.href : '';
          if (!href) return '';
          return '<li><a href="' + esc(href) + '">' + esc(c.title) + '</a><span>' + esc([c.gradeLabel, c.contentTypeLabel].filter(Boolean).join(' · ')) + '</span></li>';
        }).join('') + '</ul>'
      : (item.q ? '<p class="days-empty">Sitede bu güne özel içerik henüz yok. Aşağıdaki araçlarla kendi etkinliğinizi hazırlayabilirsiniz.</p>' : '');
    var tools = toolsFor(item).map(function(t) { return '<a class="days-tool" href="' + esc(t[0]) + '">' + esc(t[1]) + '</a>'; }).join('');
    var search = item.q ? '<button type="button" class="days-tool ghost" data-days-search="' + esc(item.q) + '">Sitede ara</button>' : '';
    return '<article class="days-card' + (item.current ? ' is-now' : '') + (item.school ? ' is-school' : '') + '" id="' + esc(item.slug) + '">' +
      '<div class="days-card-head"><span class="days-when">' + esc(when(item)) + '</span><span class="days-left">' + esc(left(item)) + '</span></div>' +
      '<h3>' + esc(item.name) + '</h3>' + list +
      '<div class="days-tools">' + tools + search + '</div></article>';
  }

  var feedItems = null;
  function related(item) {
    if (!item.q || !feedItems || !Q) return null;
    return Q.search(feedItems, item.q, {}, 4).items;
  }

  function render() {
    var today = new Date();
    var specials = W.upcomingSpecialDays(today);
    var school = schoolItems(today);
    var all = specials.concat(school).sort(function(a, b) { return a.start.localeCompare(b.start) || (a.school ? 1 : -1); });
    var soon = all.filter(function(item) { return item.current || item.daysLeft <= 45; }).slice(0, 6);
    if (soon.length < 3) soon = all.slice(0, 3);
    var rest = all.filter(function(item) { return soon.indexOf(item) === -1; });
    document.getElementById('daysNow').innerHTML = soon.map(function(item) { return card(item, related(item)); }).join('');
    var terms = W.CALENDAR.terms || [];
    var yearEnd = terms.length ? terms[terms.length - 1].end : '';
    var nextStart = yearEnd ? String(Number(yearEnd.slice(0, 4))) + '-' + String(Number(yearEnd.slice(0, 4)) + 1) : '';
    var dividerDone = false;
    document.getElementById('daysYear').innerHTML = rest.map(function(item) {
      var divider = '';
      if (yearEnd && !dividerDone && item.start > yearEnd) {
        dividerDone = true;
        divider = '<li class="days-year-divider"><span>' + esc(nextStart) + ' eğitim yılı (tarihler geçen yılın takvimine göre)</span></li>';
      }
      return divider + '<li id="' + esc(item.slug) + '"><span class="days-year-date">' + esc(when(item)) + '</span><span class="days-year-name">' + esc(item.name) + '</span>' +
        (item.q ? '<button type="button" class="days-year-link" data-days-search="' + esc(item.q) + '">İçerik ara</button>' : '') + '</li>';
    }).join('');
    var status = W.schoolStatus(today);
    var lead = document.getElementById('daysLead');
    if (lead && status && status.type === 'term') lead.textContent = status.name + ', ' + status.week + '. hafta. Bu hafta ve yaklaşan belirli günler için hazır içerikler ve sınıf etkinlikleri.';
    if (location.hash) {
      var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) target.scrollIntoView({ block: 'start' });
    }
  }

  document.addEventListener('click', function(event) {
    var button = event.target.closest('[data-days-search]');
    if (!button) return;
    if (window.kemalSiteSearch) window.kemalSiteSearch.open(button.getAttribute('data-days-search'));
  });

  render();
  function loadFeed() {
    if (!window.kemalContentFeed) return;
    window.kemalContentFeed.getAllItems({ forceRefresh: false }).then(function(items) {
      feedItems = items || [];
      render();
    }).catch(function() {});
  }
  if (window.kemalContentFeed) loadFeed();
  else window.addEventListener('load', loadFeed, { once: true });
})();
