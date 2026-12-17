/* Veli paneli: haftalık özet.
 * Velinin panelde zaten okuyabildiği verilerden (ödevler, ödev ilerlemesi,
 * liyakat olayları, içerik ilerlemesi) seçilen hafta için kısa bir özet ve
 * "evde 10 dakika" önerisi üretir. Sunucuya yeni istek atmaz. */
(function(root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.kemalParentWeekly = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
  'use strict';

  var DAY = 86400000;
  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var READ_TYPES = { reading: 1 };
  var EXAM_TYPES = { exam: 1 };
  var GAME_TYPES = { game: 1 };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function toTime(value) {
    if (!value) return NaN;
    var t = value instanceof Date ? value.getTime() : Date.parse(value);
    return isNaN(t) ? NaN : t;
  }

  function startOfDay(date) {
    var d = new Date(date.getTime());
    d.setHours(0, 0, 0, 0);
    return d;
  }

  // Pazartesi 00:00 ile bir sonraki pazartesi 00:00 arası (yerel saat).
  function weekRange(today, offset) {
    var base = startOfDay(today instanceof Date ? today : new Date(today));
    var dow = (base.getDay() + 6) % 7;
    var start = new Date(base.getTime());
    start.setDate(start.getDate() - dow + 7 * (offset || 0));
    var end = new Date(start.getTime());
    end.setDate(end.getDate() + 7);
    return { start: start, end: end };
  }

  function inRange(value, range) {
    var t = toTime(value);
    return !isNaN(t) && t >= range.start.getTime() && t < range.end.getTime();
  }

  function dayKey(value) {
    var d = new Date(toTime(value));
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function human(date) {
    return date.getDate() + ' ' + MONTHS[date.getMonth()];
  }

  function rangeLabel(range) {
    var last = new Date(range.end.getTime() - DAY);
    return human(range.start) + '–' + human(last);
  }

  function meta(row) {
    var m = row && (row.meta || row.metadata);
    if (typeof m === 'string') {
      try { m = JSON.parse(m); } catch (e) { m = null; }
    }
    return m && typeof m === 'object' ? m : {};
  }

  function num(value) {
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function avg(list) {
    if (!list.length) return null;
    return Math.round(list.reduce(function(a, b) { return a + b; }, 0) / list.length);
  }

  function readingOf(row) {
    var m = meta(row);
    var r = m.readingResult || {};
    var wpm = num(r.dakika_kelime) || num(m.wpm);
    if (!wpm) return null;
    return {
      wpm: Math.round(wpm),
      comprehension: num(r.anlama_yuzdesi),
      target: num(r.hedef_hiz) || num(m.targetWpm),
      at: toTime(r.tarih) || toTime(row.updated_at || row.created_at),
      title: r.metin_adi || row.title || 'Okuma metni'
    };
  }

  function rowTime(row) {
    return row.updated_at || row.created_at;
  }

  function progressTime(row) {
    return row.completed_at || row.updated_at || row.created_at;
  }

  function isActiveAssignment(item) {
    return item && item.status !== 'archived' && item.status !== 'draft';
  }

  function summarizeWeek(child, range, now) {
    var assignments = (child.assignments || []).filter(isActiveAssignment);
    var progress = child.progress || [];
    var byAssignment = {};
    progress.forEach(function(row) { byAssignment[String(row.assignment_id)] = row; });
    var doneRows = progress.filter(function(row) {
      return row.status === 'completed' && inRange(progressTime(row), range);
    });
    var titleOf = {};
    assignments.forEach(function(item) { titleOf[String(item.id)] = item; });
    var pending = assignments.filter(function(item) {
      var p = byAssignment[String(item.id)];
      var done = p && (p.status === 'completed' || p.status === 'excused');
      return !done && item.due_at && toTime(item.due_at) < range.end.getTime();
    }).map(function(item) {
      return { title: item.title || 'Ödev', href: item.content_ref || '', due: item.due_at, overdue: toTime(item.due_at) < now };
    }).sort(function(a, b) { return toTime(a.due) - toTime(b.due); });

    var content = (child.content || []).filter(function(row) { return inRange(rowTime(row), range); });
    var counts = { reading: 0, exam: 0, game: 0, other: 0 };
    content.forEach(function(row) {
      var t = row.content_type;
      if (READ_TYPES[t]) counts.reading += 1;
      else if (EXAM_TYPES[t]) counts.exam += 1;
      else if (GAME_TYPES[t]) counts.game += 1;
      else counts.other += 1;
    });

    var examRows = content.filter(function(row) { return EXAM_TYPES[row.content_type] && num(row.score) !== null; });
    var examAvg = avg(examRows.map(function(row) { return num(row.score); }));
    var subjects = {};
    examRows.forEach(function(row) {
      var key = String(row.subject || '').trim();
      if (!key) return;
      (subjects[key] = subjects[key] || []).push(num(row.score));
    });
    var weakest = null;
    Object.keys(subjects).forEach(function(key) {
      var a = avg(subjects[key]);
      if (weakest === null || a < weakest.avg) weakest = { subject: key, avg: a };
    });

    var readings = content.map(readingOf).filter(Boolean).sort(function(a, b) { return a.at - b.at; });
    var lastReading = readings.length ? readings[readings.length - 1] : null;

    var meritRows = (child.merit || []).filter(function(row) { return inRange(row.created_at, range); });
    var merit = meritRows.reduce(function(total, row) { return total + (num(row.points) || 0); }, 0);
    var praise = meritRows.filter(function(row) { return (num(row.points) || 0) > 0 && row.reason; })
      .map(function(row) { return String(row.reason).trim(); });
    var uniquePraise = praise.filter(function(item, index) { return praise.indexOf(item) === index; }).slice(0, 3);

    var days = {};
    content.forEach(function(row) { days[dayKey(rowTime(row))] = 1; });
    doneRows.forEach(function(row) { days[dayKey(progressTime(row))] = 1; });

    return {
      range: range,
      assignmentsDone: doneRows.length,
      doneTitles: doneRows.map(function(row) {
        var a = titleOf[String(row.assignment_id)];
        return a ? a.title || 'Ödev' : 'Ödev';
      }).slice(0, 4),
      pending: pending,
      counts: counts,
      total: content.length,
      examAvg: examAvg,
      weakest: weakest,
      readings: readings,
      lastReading: lastReading,
      merit: merit,
      praise: uniquePraise,
      activeDays: Object.keys(days).length
    };
  }

  function latestReadingBefore(child, time) {
    var list = (child.content || []).map(readingOf).filter(function(r) { return r && r.at < time; });
    list.sort(function(a, b) { return a.at - b.at; });
    return list.length ? list[list.length - 1] : null;
  }

  function gradeLinks(grade) {
    var g = Number(grade) || 0;
    var page = g >= 1 && g <= 4 ? '/siniflar/' + g + '-sinif.html' : (g >= 5 ? '/siniflar/ortaokul.html' : '/sinif-kaynaklari.html');
    return {
      reading: '/hizli-okuma/index.html' + (g >= 1 && g <= 8 ? '?sinif=' + g : ''),
      classPage: page,
      games: '/oyun/oyunlar.html',
      exams: '/sinav_sitesi/index.html'
    };
  }

  var IDEAS = [
    { title: 'Akşam yemeğinde 3 soru', text: 'Bugün okulda öğrendiği bir şeyi size anlatmasını isteyin, sonra "Neden?" diye üç soru sorun. Anlatmak, öğrendiğini kalıcı yapar.' },
    { title: 'Mutfakta matematik', text: 'Alışveriş listesindeki fiyatları birlikte toplayın ya da tarifteki ölçüleri ikiyle çarpın. Kısa ve günlük hayattan olsun.' },
    { title: 'Okuma köşesi', text: 'Aynı kitaptan sırayla birer sayfa sesli okuyun. Bittiğinde hikâyenin devamını onun tahmin etmesini isteyin.' },
    { title: 'Haftanın kelimeleri', text: 'Bu hafta karşılaştığı yeni üç kelimeyi bir kâğıda yazın ve her biriyle birer cümle kurun.' }
  ];

  function homeActivity(week, prev, child, now) {
    var links = gradeLinks(child.grade);
    var name = child.firstName || 'Çocuğunuz';
    if (week.weakest && week.weakest.avg !== null && week.weakest.avg < 70) {
      return {
        title: week.weakest.subject + ' için 10 dakika',
        text: 'Bu haftaki ' + week.weakest.subject + ' sonuçları ortalama %' + week.weakest.avg + '. ' + name + ' ile sınıf sayfasından bu dersin kısa bir etkinliğini birlikte yapın; yanlışları tek tek konuşun, puanı değil çabayı övün.',
        href: links.classPage,
        cta: 'Sınıf kaynaklarını aç'
      };
    }
    var reading = week.lastReading;
    if (!week.readings.length || (reading && reading.target && reading.wpm < reading.target * 0.85)) {
      return {
        title: '10 dakika sesli okuma',
        text: (week.readings.length ? 'Okuma hızı hedefin biraz altında. ' : 'Bu hafta okuma kaydı yok. ') + 'Hızlı Okuma\'dan sınıf düzeyinde bir metin seçin; ' + name + ' sesli okusun, sonra metni kendi cümleleriyle anlatsın.',
        href: links.reading,
        cta: 'Hızlı Okuma\'yı aç'
      };
    }
    if (!week.total && !week.assignmentsDone) {
      return {
        title: 'Birlikte bir eğitsel oyun',
        text: 'Bu hafta sitede çalışma görünmüyor. Başlangıç için 10 dakikalık bir oyunu birlikte oynayın; düzenli kısa çalışmalar uzun ve seyrek çalışmalardan daha etkilidir.',
        href: links.games,
        cta: 'Oyunları aç'
      };
    }
    var index = Math.floor(week.range.start.getTime() / (7 * DAY)) % IDEAS.length;
    var idea = IDEAS[(index + IDEAS.length) % IDEAS.length];
    return { title: idea.title, text: idea.text, href: '', cta: '' };
  }

  function headline(week, prev, child, current) {
    var name = child.firstName || 'Çocuğunuz';
    var when = current ? 'bu hafta' : 'o hafta';
    var before = current ? 'geçen haftaya' : 'bir önceki haftaya';
    if (!week.total && !week.assignmentsDone && !week.merit) return current ? name + ' için bu hafta henüz kayıt yok.' : name + ' için o hafta kayıt yok.';
    var parts = [];
    if (week.activeDays >= 4) parts.push(name + ' ' + when + ' ' + week.activeDays + ' gün çalıştı, harika bir düzen');
    else if (week.activeDays) parts.push(name + ' ' + when + ' ' + week.activeDays + ' gün çalıştı');
    if (week.examAvg !== null && prev.examAvg !== null) {
      var diff = week.examAvg - prev.examAvg;
      if (diff >= 5) parts.push('sınav ortalaması ' + before + ' göre ' + diff + ' puan yükseldi');
      else if (diff <= -5) parts.push('sınav ortalaması ' + before + ' göre ' + Math.abs(diff) + ' puan düştü');
    }
    if (!parts.length) parts.push(name + ' ' + when + ' ' + (week.total + week.assignmentsDone) + ' çalışma yaptı');
    var text = parts.join('; ') + '.';
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function compute(child, opts) {
    opts = opts || {};
    var today = opts.today ? new Date(opts.today) : new Date();
    var now = today.getTime();
    var range = weekRange(today, opts.offset || 0);
    var prevRange = weekRange(today, (opts.offset || 0) - 1);
    var week = summarizeWeek(child, range, now);
    var prev = summarizeWeek(child, prevRange, now);
    var before = latestReadingBefore(child, range.start.getTime());
    var readingChange = null;
    if (week.lastReading && before) readingChange = week.lastReading.wpm - before.wpm;
    return {
      child: { name: child.name || 'Öğrenci', firstName: child.firstName || '', grade: child.grade || null, classLabel: child.classLabel || '' },
      label: rangeLabel(range),
      isCurrent: !opts.offset,
      week: week,
      prev: prev,
      readingChange: readingChange,
      headline: headline(week, prev, child, !opts.offset),
      activity: homeActivity(week, prev, child, now)
    };
  }

  function trend(value, prevValue, unit) {
    if (value === null || prevValue === null || value === prevValue) return '';
    var diff = value - prevValue;
    var cls = diff > 0 ? 'up' : 'down';
    return '<span class="pw-trend ' + cls + '">' + (diff > 0 ? '▲ ' : '▼ ') + Math.abs(diff) + (unit || '') + '</span>';
  }

  function metric(label, value, sub, extra) {
    return '<div class="pw-metric"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong>' + (extra || '') + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
  }

  function renderHtml(summary, opts) {
    opts = opts || {};
    var w = summary.week;
    var p = summary.prev;
    var c = w.counts;
    var mix = [c.reading ? c.reading + ' okuma' : '', c.exam ? c.exam + ' sınav' : '', c.game ? c.game + ' oyun' : '', c.other ? c.other + ' diğer' : ''].filter(Boolean).join(' · ');
    var reading = w.lastReading;
    var readingValue = reading ? reading.wpm + ' kelime/dk' : '—';
    var readingSub = reading
      ? (reading.comprehension !== null ? 'Anlama %' + reading.comprehension : '') + (reading.target ? (reading.comprehension !== null ? ' · ' : '') + 'Hedef ' + reading.target : '')
      : (summary.isCurrent ? 'Bu hafta okuma kaydı yok' : 'Okuma kaydı yok');
    var readingTrend = summary.readingChange ? '<span class="pw-trend ' + (summary.readingChange > 0 ? 'up' : 'down') + '">' + (summary.readingChange > 0 ? '▲ ' : '▼ ') + Math.abs(summary.readingChange) + '</span>' : '';

    var metrics = '<div class="pw-metrics">' +
      metric('Çalıştığı gün', w.activeDays + ' / 7', p.activeDays ? 'Geçen hafta ' + p.activeDays + ' gün' : '', trend(w.activeDays, p.activeDays, '')) +
      metric('Tamamlanan ödev', String(w.assignmentsDone), w.pending.length ? w.pending.length + ' ödev bekliyor' : 'Bekleyen ödev yok', '') +
      metric('Sınav ortalaması', w.examAvg === null ? '—' : '%' + w.examAvg, w.examAvg === null ? (summary.isCurrent ? 'Bu hafta sınav yok' : 'Sınav yok') : (c.exam + ' sınav'), trend(w.examAvg, p.examAvg, '')) +
      metric('Okuma hızı', readingValue, readingSub, readingTrend) +
      metric('Liyakat puanı', (w.merit > 0 ? '+' : '') + w.merit, p.merit ? 'Geçen hafta ' + (p.merit > 0 ? '+' : '') + p.merit : 'Öğretmenin verdiği puanlar', '') +
    '</div>';

    var lists = '';
    if (w.pending.length) {
      lists += '<div class="pw-block"><h3>Bekleyen ödevler</h3><ul>' + w.pending.slice(0, 4).map(function(item) {
        var due = new Date(toTime(item.due));
        var label = (item.overdue ? 'Süresi geçti · ' : 'Son gün · ') + human(due);
        var safe = /^\/(?!\/)/.test(item.href) || /^https:\/\/kemalogretmenim\.com\.tr\//.test(item.href) ? item.href : '';
        return '<li class="' + (item.overdue ? 'late' : '') + '">' + (safe ? '<a href="' + esc(safe) + '">' + esc(item.title) + '</a>' : esc(item.title)) + ' <span>' + esc(label) + '</span></li>';
      }).join('') + '</ul></div>';
    }
    if (w.doneTitles.length || w.praise.length) {
      lists += '<div class="pw-block"><h3>Haftanın güzel anları</h3><ul>' +
        w.doneTitles.map(function(t) { return '<li>' + esc(t) + ' <span>tamamlandı</span></li>'; }).join('') +
        w.praise.map(function(t) { return '<li>' + esc(t) + ' <span>öğretmen övgüsü</span></li>'; }).join('') +
      '</ul></div>';
    }

    var a = summary.activity;
    var activity = '<div class="pw-activity"><span class="pw-activity-tag">Evde 10 dakika</span><strong>' + esc(a.title) + '</strong><p>' + esc(a.text) + '</p>' +
      (a.href ? '<a class="pw-activity-link" href="' + esc(a.href) + '">' + esc(a.cta) + '</a>' : '') + '</div>';

    var children = opts.children || [];
    var picker = children.length > 1
      ? '<label class="pw-picker"><span class="sr-only">Çocuk seç</span><select data-pw-child>' + children.map(function(item) {
          return '<option value="' + esc(item.id) + '"' + (String(item.id) === String(opts.selectedId) ? ' selected' : '') + '>' + esc(item.name) + '</option>';
        }).join('') + '</select></label>'
      : '';

    return '<div class="pw-head">' +
        '<div><p class="pw-eyebrow">HAFTALIK ÖZET · ' + esc(summary.label) + '</p>' +
        '<h2 id="parentWeeklyTitle">' + esc(summary.child.name) + (summary.child.classLabel ? ' <small>' + esc(summary.child.classLabel) + '</small>' : '') + '</h2>' +
        '<p class="pw-headline">' + esc(summary.headline) + '</p></div>' +
        '<div class="pw-tools">' + picker +
          '<div class="pw-weeks" role="group" aria-label="Hafta seçimi">' +
            '<button type="button" data-pw-week="-1" aria-pressed="' + (!summary.isCurrent) + '">Geçen hafta</button>' +
            '<button type="button" data-pw-week="0" aria-pressed="' + summary.isCurrent + '">Bu hafta</button>' +
          '</div>' +
          '<button type="button" class="pw-print" data-pw-print>Yazdır</button>' +
        '</div>' +
      '</div>' +
      metrics +
      (mix ? '<p class="pw-mix">Sitedeki çalışmaları: ' + esc(mix) + '</p>' : '') +
      '<div class="pw-body">' + (lists ? '<div class="pw-lists">' + lists + '</div>' : '') + activity + '</div>';
  }

  // children: [{ id, name, firstName, grade, classLabel, assignments, progress, merit, content }]
  function renderInto(el, children, opts) {
    if (!el) return;
    opts = opts || {};
    if (!children || !children.length) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    var state = el.__pwState || (el.__pwState = { offset: 0, selectedId: null });
    if (!children.some(function(item) { return String(item.id) === String(state.selectedId); })) state.selectedId = children[0].id;
    var child = children.filter(function(item) { return String(item.id) === String(state.selectedId); })[0];
    var summary = compute(child, { today: opts.today, offset: state.offset });
    el.innerHTML = renderHtml(summary, { children: children, selectedId: state.selectedId });
    el.hidden = false;
    el.__pwChildren = children;
    el.__pwOpts = opts;
    if (!el.__pwBound) {
      el.__pwBound = true;
      el.addEventListener('click', function(event) {
        var week = event.target.closest('[data-pw-week]');
        if (week) {
          el.__pwState.offset = Number(week.getAttribute('data-pw-week')) || 0;
          renderInto(el, el.__pwChildren, el.__pwOpts);
          return;
        }
        if (event.target.closest('[data-pw-print]')) {
          document.body.classList.add('pw-printing');
          var done = function() { document.body.classList.remove('pw-printing'); window.removeEventListener('afterprint', done); };
          window.addEventListener('afterprint', done);
          window.print();
          setTimeout(done, 1500);
        }
      });
      el.addEventListener('change', function(event) {
        var select = event.target.closest('[data-pw-child]');
        if (!select) return;
        el.__pwState.selectedId = select.value;
        renderInto(el, el.__pwChildren, el.__pwOpts);
      });
    }
  }

  return {
    weekRange: weekRange,
    compute: compute,
    renderHtml: renderHtml,
    renderInto: renderInto,
    gradeLinks: gradeLinks
  };
});
