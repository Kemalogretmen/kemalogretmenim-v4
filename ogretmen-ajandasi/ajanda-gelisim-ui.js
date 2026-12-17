/* Öğretmen Ajandası arayüz eklentileri: odak modu, mobil alt sekmeler, Bugünün Dersleri,
 * Gelişim Karnesi ve Öğretmen Paneli verisi. app.js'ten sonra yüklenir ve onun genel
 * fonksiyonlarını kullanır; hiçbiri veritabanı şemasını değiştirmez (yalnızca okur). */
(function () {
  'use strict';
  const D = window.KemalAgendaDevelopment;
  if (!D || typeof document === 'undefined') return;
  const PREF = 'kemalOgretmenAjandasi.ui.';
  const pref = (key, fallback) => { try { return localStorage.getItem(PREF + key) ?? fallback; } catch { return fallback; } };
  const setPref = (key, value) => { try { localStorage.setItem(PREF + key, value); } catch { /* yalnızca görünüm tercihi */ } };
  const g = name => (typeof window[name] === 'function' ? window[name] : null);
  const agendaState = () => { try { return typeof state !== 'undefined' ? state : null; } catch { return null; } }; // eslint-disable-line no-undef

  /* ---------- Odak modu ---------- */
  function applyFocus(on) {
    document.documentElement.classList.toggle('agenda-focus', on);
    const btn = document.getElementById('agendaFocusToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? 'Site menüsünü göster' : 'Odak modu: yalnızca ajanda';
      btn.querySelector('span:last-child').textContent = on ? 'Site menüsü' : 'Odak modu';
    }
  }
  function mountFocusToggle() {
    const bar = document.querySelector('.topbar .class-switcher');
    if (!bar || document.getElementById('agendaFocusToggle')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'agendaFocusToggle'; btn.className = 'ghost-btn agenda-focus-toggle';
    btn.innerHTML = '<span aria-hidden="true">⤢</span><span></span>';
    btn.addEventListener('click', () => { const on = !document.documentElement.classList.contains('agenda-focus'); setPref('focus', on ? 'on' : 'off'); applyFocus(on); });
    bar.prepend(btn);
    applyFocus(pref('focus', 'on') !== 'off');
  }

  /* ---------- Mobil alt sekme çubuğu ---------- */
  const TABS = [['dashboardView', 'Bugün', 'home'], ['trackingView', 'Yoklama', 'clipboard'], ['studentsView', 'Öğrenciler', 'users'], ['reportsView', 'Karneler', 'file']];
  function mountTabbar() {
    if (document.getElementById('agendaTabbar')) return;
    const nav = document.createElement('nav');
    nav.id = 'agendaTabbar'; nav.className = 'agenda-tabbar'; nav.setAttribute('aria-label', 'Ajanda hızlı geçiş');
    nav.innerHTML = TABS.map(([view, label, icon]) => `<button type="button" data-tab-view="${view}"><span data-ui-icon="${icon}" aria-hidden="true"></span><span>${label}</span></button>`).join('') +
      '<button type="button" data-tab-more><span data-ui-icon="menu" aria-hidden="true"></span><span>Diğer</span></button>';
    nav.addEventListener('click', event => {
      const button = event.target.closest('button'); if (!button) return;
      if (button.hasAttribute('data-tab-more')) { document.getElementById('agendaMenuToggle')?.click(); return; }
      const target = document.querySelector(`.nav button[data-view="${button.dataset.tabView}"]`);
      target?.click(); window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.querySelector('.app')?.appendChild(nav);
    window.KemalPlatformIcons?.hydrate?.(nav);
    syncTabbar();
    new MutationObserver(syncTabbar).observe(document.body, { attributes: true, attributeFilter: ['data-agenda-view'] });
  }
  function syncTabbar() {
    const view = document.body.dataset.agendaView || 'dashboardView';
    document.querySelectorAll('#agendaTabbar [data-tab-view]').forEach(button => {
      const active = button.dataset.tabView === view;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
  }

  /* ---------- Bugünün dersleri ---------- */
  const LESSON_KINDS = [
    [/türkçe|okuma|yazma|dil bilgisi/i, 'tr', '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>'],
    [/matematik|geometri/i, 'mat', '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>'],
    [/hayat bilgisi/i, 'hb', '<path d="M12 21V11"/><path d="M12 11c0-4 3-7 8-7 0 5-3 8-8 7Z"/><path d="M12 14c0-3-2.5-5.5-7-5.5 0 4 2.5 6 7 5.5Z"/>'],
    [/fen/i, 'fen', '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>'],
    [/sosyal|tarih|coğrafya/i, 'sos', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'],
    [/ingilizce|english|yabancı dil|almanca/i, 'ing', '<path d="M4 5h11v8H9l-4 3v-3H4z"/><path d="M15 9h5v8h-1v3l-4-3h-4v-2"/>'],
    [/beden|oyun|spor/i, 'be', '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 5h-5L8 10z"/>'],
    [/müzik/i, 'muz', '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'],
    [/görsel|resim|sanat/i, 'gs', '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.6-1.5-2 0-3.5 1-1 3-.5 4.5-1.5A4.5 4.5 0 0 0 21 10c0-4-4-7-9-7Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="15.5" cy="8" r="1"/>'],
    [/din|ahlak|değerler/i, 'din', '<path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.8z"/>'],
    [/bilişim|kodlama|teknoloji/i, 'bil', '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'],
    [/etüt|tekrar|ödev/i, 'etut', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'],
    [/serbest|kulüp|rehberlik/i, 'ser', '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>']
  ];
  function lessonKind(name) {
    const key = String(name || '').toLocaleLowerCase('tr');
    const hit = LESSON_KINDS.find(([re]) => re.test(key));
    return hit ? { key: hit[1], icon: hit[2] } : { key: 'gen', icon: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/>' };
  }
  // Akıllı Tahta "Ders modu"nu dersin adı ve sınıfıyla açar (tahta ?ders=&sinif= parametrelerini okur).
  function boardLink(lesson, className) {
    const q = new URLSearchParams({ ders: String(lesson || 'Ders').slice(0, 80) });
    if (className) q.set('sinif', String(className).slice(0, 40));
    return '/ogretmen/beyaztahta.html?' + q.toString().replace(/&/g, '&amp;');
  }
  function niceLessonName(name) {
    const text = String(name || '').trim();
    if (text.length > 3 && text === text.toLocaleUpperCase('tr') && /[A-ZÇĞİÖŞÜ]/.test(text)) {
      return text.toLocaleLowerCase('tr').replace(/(^|[\s\-–/(])(\S)/g, (m, sep, ch) => sep + ch.toLocaleUpperCase('tr'));
    }
    return text;
  }
  function plannerTimes(s) {
    const plans = (s.weeklyPlans || []).filter(item => item.classId === s.activeClassId && Array.isArray(item.periodTimes) && item.periodTimes.some(Boolean))
      .sort((a, b) => String(b.weekStart || '').localeCompare(String(a.weekStart || '')));
    if (plans[0]) return plans[0].periodTimes;
    try { return typeof weeklyPlanDefaultTimes !== 'undefined' ? weeklyPlanDefaultTimes : []; } catch { return []; } // eslint-disable-line no-undef
  }
  function renderToday() {
    const s = agendaState(); if (!s) return;
    const host = document.querySelector('#dashboardView .agenda-morning'); if (!host) return;
    let card = document.getElementById('agendaTodayLessons');
    if (!card) {
      card = document.createElement('section');
      card.id = 'agendaTodayLessons'; card.className = 'agenda-today-lessons'; card.setAttribute('aria-label', 'Bugünün dersleri');
      host.parentNode.insertBefore(card, host);
      card.addEventListener('click', event => {
        const go = event.target.closest('[data-go-view]');
        if (go) document.querySelector(`.nav button[data-view="${go.dataset.goView}"]`)?.click();
      });
    }
    const now = new Date();
    const week = g('calendarMondayKey') ? window.calendarMondayKey(now) : '';
    const weeklyPlan = (s.weeklyPlans || []).find(item => item.classId === s.activeClassId && item.weekStart === week) || null;
    let planner = null;
    try { planner = g('readLessonPlannerBackup') ? window.readLessonPlannerBackup() : null; } catch { planner = null; }
    const className = (s.classes || []).find(item => item.id === s.activeClassId)?.name || '';
    const result = D.todayLessons({ now, weeklyPlan, planner, className });
    if (result.source === 'planner') {
      const times = plannerTimes(s);
      result.lessons.forEach(item => { item.time = item.time || times[item.period - 1] || ''; });
    }
    const live = D.currentLesson(result.lessons, now);
    const minutes = now.getHours() * 60 + now.getMinutes();
    const dateText = now.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
    if (!result.lessons.length) {
      card.innerHTML = `<header class="atl-head"><div><h4>Bugünün Dersleri</h4><span class="atl-date">${D.esc(dateText)}</span></div></header>` +
        `<div class="atl-empty"><p>${result.source === 'weekend' ? 'Bugün hafta sonu. İyi dinlenmeler!' : 'Bugün için ders bulunamadı. Ders programını veya haftalık planı doldurduğunuzda dersleriniz burada görünür.'}</p>` +
        (result.source === 'weekend' ? '' : '<button type="button" class="ghost-btn" data-go-view="scheduleView">Ders programını aç</button>') + '</div>';
      return;
    }
    const ranges = result.lessons.map(item => D.parseRange(item.time));
    const done = ranges.filter(r => r && r.end <= minutes).length;
    const timed = ranges.filter(Boolean).length;
    const first = ranges.find(Boolean), lastRange = [...ranges].reverse().find(Boolean);
    const dayPct = first && lastRange ? Math.max(0, Math.min(100, Math.round((minutes - first.start) / Math.max(1, lastRange.end - first.start) * 100))) : 0;
    let banner = '';
    if (live.now) {
      const r = D.parseRange(live.now.time);
      const left = r ? r.end - minutes : null;
      const pct = r ? Math.round((minutes - r.start) / Math.max(1, r.end - r.start) * 100) : 0;
      banner = `<div class="atl-banner is-now"><span class="atl-pulse" aria-hidden="true"></span><div><small>Şu an derste</small><strong>${live.now.period}. ders · ${D.esc(niceLessonName(live.now.lesson))}</strong></div>` +
        (left !== null ? `<div class="atl-left"><b>${left}</b><small>dk kaldı</small></div><i class="atl-bar" style="--p:${pct}%"></i>` : '') + '</div>';
    } else if (live.next) {
      const r = D.parseRange(live.next.time);
      const until = r ? r.start - minutes : null;
      banner = `<div class="atl-banner"><div><small>Sıradaki ders</small><strong>${live.next.period}. ders · ${D.esc(niceLessonName(live.next.lesson))}</strong></div>` +
        (until !== null ? `<div class="atl-left"><b>${until >= 60 ? Math.floor(until / 60) + ' sa ' + (until % 60) : until}</b><small>${until >= 60 ? 'dk sonra' : 'dk sonra'}</small></div>` : '') + '</div>';
    } else if (timed && done === timed) {
      banner = '<div class="atl-banner is-done"><div><small>Günün dersleri</small><strong>Bugünkü dersler tamamlandı. Kolay gelsin!</strong></div></div>';
    }
    const cards = result.lessons.map((item, index) => {
      const kind = lessonKind(item.lesson);
      const [title, ...rest] = niceLessonName(item.lesson).split(/\s+[-–]\s+/);
      const sub = rest.join(' – ');
      const r = ranges[index];
      const state = live.now === item ? 'is-now' : live.next === item ? 'is-next' : r && r.end <= minutes ? 'is-past' : '';
      const badge = state === 'is-now' ? '<em class="atl-badge now">Şimdi</em>' : state === 'is-next' ? '<em class="atl-badge next">Sıradaki</em>' : state === 'is-past' ? '<em class="atl-badge past" aria-label="Tamamlandı">✓</em>' : '';
      return `<li class="atl-card k-${kind.key} ${state}">
        <div class="atl-top"><span class="atl-no">${item.period}. ders</span>${badge}</div>
        <div class="atl-name"><span class="atl-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${kind.icon}</svg></span><b title="${D.esc(item.lesson)}">${D.esc(title)}</b></div>
        ${sub || item.activity ? `<p class="atl-act">${D.esc([sub, item.activity].filter(Boolean).join(' · '))}</p>` : ''}
        ${item.time ? `<time>${D.esc(item.time.replace(/\s*[-–]\s*/, ' – '))}</time>` : ''}
        <a class="atl-board" href="${boardLink(title, className)}" target="_blank" rel="noopener" aria-label="${D.esc(title)} dersini Akıllı Tahtada aç">Tahtada aç</a>
      </li>`;
    }).join('');
    const etut = result.lessons.filter(item => /etüt/i.test(item.lesson)).length;
    card.innerHTML = `<header class="atl-head"><div><h4>Bugünün Dersleri</h4><span class="atl-date">${D.esc(dateText)}</span></div>
        <div class="atl-stats"><span><b>${result.lessons.length}</b> ders</span>${etut ? `<span><b>${etut}</b> etüt</span>` : ''}${timed ? `<span><b>${done}/${timed}</b> tamamlandı</span>` : ''}</div></header>` +
      (timed ? `<div class="atl-progress" role="progressbar" aria-label="Günün ilerlemesi" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${dayPct}"><i style="width:${dayPct}%"></i></div>` : '') +
      banner + `<ol class="atl-grid">${cards}</ol>` +
      `<p class="atl-source">${result.source === 'weeklyPlan' ? 'Bu haftanın planından' : 'Ders programından'}${result.source === 'planner' && timed ? ' · saatler haftalık plandaki zil saatlerinden' : ''} · <button type="button" class="link-btn" data-go-view="${result.source === 'weeklyPlan' ? 'weeklyPlanView' : 'scheduleView'}">Düzenle</button></p>`;
  }

  /* ---------- Öğretmen Paneli verisi (yalnızca okuma) ---------- */
  const panelCache = { key: '', at: 0, data: null, error: '' };
  async function loadPanelData(force) {
    const s = agendaState();
    let sync = null; try { sync = typeof cloudSync !== 'undefined' ? cloudSync : null; } catch { sync = null; } // eslint-disable-line no-undef
    if (!s || !sync?.client || !sync.userId) return { data: null, error: 'Öğretmen paneli verisi için çevrimiçi öğretmen oturumu gerekir.' };
    const key = sync.userId + '|' + s.activeClassId;
    if (!force && panelCache.key === key && Date.now() - panelCache.at < 5 * 60 * 1000) return panelCache;
    const client = sync.client;
    try {
      const links = await client.from('teacher_class_students').select('*').eq('teacher_id', sync.userId).eq('agenda_source_class_id', s.activeClassId).neq('status', 'removed');
      if (links.error) throw links.error;
      const rows = links.data || [];
      const data = { links: rows, assignments: [], progress: [], merit: [], records: [] };
      if (rows.length) {
        const classIds = [...new Set(rows.map(row => row.class_id))];
        const a = await client.from('teacher_assignments').select('*').eq('teacher_id', sync.userId).in('class_id', classIds);
        data.assignments = a.error ? [] : (a.data || []);
        const ids = data.assignments.map(item => item.id);
        if (ids.length) { const p = await client.from('teacher_assignment_progress').select('*').in('assignment_id', ids); data.progress = p.error ? [] : (p.data || []); }
        const m = await client.from('teacher_merit_events').select('*').in('student_membership_id', rows.map(row => row.id));
        data.merit = m.error ? [] : (m.data || []);
        const profiles = rows.map(row => row.student_profile_id).filter(Boolean);
        if (profiles.length) {
          const r = await client.from('user_content_progress').select('*').in('user_id', profiles).order('updated_at', { ascending: false }).limit(1000);
          data.records = r.error ? [] : (r.data || []);
        }
      }
      Object.assign(panelCache, { key, at: Date.now(), data, error: '' });
    } catch (error) {
      const message = String(error?.message || error || '');
      Object.assign(panelCache, { key, at: Date.now(), data: null,
        error: /agenda_source/.test(message) ? 'Ajanda ile panel bağlantısı henüz kurulmamış.' : 'Öğretmen paneli verisi şu an alınamadı.' });
    }
    return panelCache;
  }

  /* ---------- Gelişim Karnesi ---------- */
  function studentInfo(student, panel) {
    const s = agendaState();
    const exams = (g('activeExams') ? window.activeExams() : []).slice().reverse();
    const points = exams.map(exam => {
      const report = window.aggregateStudentReport(student.id, [exam], []);
      return { date: exam.date, name: exam.name, label: g('formatDate') ? window.formatDate(exam.date) : exam.date, percent: report.total.percent, classAverage: report.total.classAverage };
    }).filter(point => Number.isFinite(point.percent));
    const examsWithResult = exams.filter(exam => points.some(point => point.name === exam.name && point.date === exam.date));
    const overall = examsWithResult.length ? window.aggregateStudentReport(student.id, examsWithResult, []) : { subjects: [], total: {} };
    const books = g('bookHistory') ? window.bookHistory(student.id) : [];
    const link = panel?.data?.links?.find(row => row.agenda_source_student_id === student.id) || null;
    return {
      points, overall, trend: D.trend(points), strengths: D.strengths(overall.subjects),
      average: overall.total?.percent ?? null, classAverage: overall.total?.classAverage ?? null,
      attendance: D.attendanceStats(s.attendanceRecords, s.activeClassId, student.id),
      books: books.map(exam => ({ name: exam.name || exam.bookTitle || 'Kitap', date: exam.date, percent: window.bookResult(exam, student.id)?.total?.percent })),
      notes: (student.notes || []).length, meetings: (student.meetings || []).length,
      panel: link ? D.panelSummary(link, panel.data) : null, linked: Boolean(link)
    };
  }

  function kpi(label, value, hint, tone) { return `<div class="dev-kpi ${tone || ''}"><span>${label}</span><b>${value}</b>${hint ? `<small>${hint}</small>` : ''}</div>`; }

  function developmentPage(student, panel) {
    const s = agendaState();
    const info = studentInfo(student, panel);
    const note = s.developmentNotes?.[student.id]?.text || '';
    const esc = D.esc, pct = D.pct;
    const trendText = { up: '▲ Yükseliyor', down: '▼ Düşüşte', flat: '● Dengeli' }[info.trend.direction];
    const att = info.attendance;
    const subjects = (info.overall.subjects || []).map(item => {
      const status = window.compareStatus(item.percent, item.classAverage);
      return `<tr><td><b>${esc(item.name)}</b></td><td>${pct(item.percent)}</td><td>${pct(item.classAverage)}</td><td><div class="dev-bar"><i style="width:${Math.max(0, Math.min(100, item.percent || 0))}%"></i><em style="left:${Math.max(0, Math.min(100, item.classAverage || 0))}%"></em></div></td><td class="${status.className}">${esc(status.label)}</td></tr>`;
    }).join('');
    const p = info.panel;
    const online = !info.linked
      ? `<p class="dev-muted">${esc(panel?.error || 'Bu öğrenci Öğretmen Paneli’nde bir sınıfa bağlı değil. Panelde “Ajandadan Öğrenci Al” ile eşleştirdiğinizde ödev, okuma ve çevrimiçi sınav sonuçları burada görünür.')}</p>`
      : `<div class="dev-kpis small">${kpi('Ödev tamamlama', p.assigned ? `${p.done}/${p.assigned}` : '-', p.assigned ? pct(p.completion) : 'Atanmış ödev yok')}${kpi('Okuma hızı', p.readingSpeed ? `${p.readingSpeed} k/dk` : '-', p.readings.length ? `${p.readings.length} okuma çalışması` : 'Okuma kaydı yok')}${kpi('Okuduğunu anlama', pct(p.comprehension), 'Son 5 okuma')}${kpi('Çevrimiçi sınav', p.exams.length ? pct(p.examAverage) : '-', `${p.exams.length} sınav`)}${kpi('Liyakat puanı', p.merit, '')}</div>` +
        (p.registered ? '' : '<p class="dev-muted">Öğrenci henüz siteye kayıtlı bir hesapla bağlanmadı; okuma ve sınav kayıtları hesap bağlanınca gelir.</p>') +
        (p.readings.length ? `<ul class="dev-list">${p.readings.slice(0, 4).map(r => `<li><b>${esc(r.title)}</b><span>${[r.wpm ? r.wpm + ' kelime/dk' : '', r.comprehension ? '%' + Math.round(r.comprehension) + ' anlama' : '', r.date ? window.formatDate(String(r.date).slice(0, 10)) : ''].filter(Boolean).join(' · ')}</span></li>`).join('')}</ul>` : '');
    const missed = att.missed.slice(0, 6).map(item => `${window.formatDate(item.date)} (${D.ATTENDANCE_LABELS[item.status]})`).join(', ');
    return `
      ${window.letterheadHtml('Öğrenci Gelişim Karnesi', window.fullName(student))}
      <div class="dev-hero">
        <div class="dev-photo">${window.avatarHtml(student)}</div>
        <div><h2>${esc(window.fullName(student))}</h2><p>Okul No: ${esc(student.schoolNo || '-')} · ${esc((s.classes || []).find(c => c.id === s.activeClassId)?.name || '')}</p></div>
        <div class="dev-trend ${info.trend.direction}">${trendText}${Number.isFinite(info.trend.change) ? `<small>${info.trend.change > 0 ? '+' : ''}${Math.round(info.trend.change)} puan</small>` : ''}</div>
      </div>
      <div class="dev-kpis">
        ${kpi('Sınav başarısı', pct(info.average), `Sınıf ort. ${pct(info.classAverage)}`, Number.isFinite(info.average) && Number.isFinite(info.classAverage) ? (info.average >= info.classAverage ? 'good' : 'warn') : '')}
        ${kpi('Devam oranı', pct(att.rate), att.total ? `${att.total} günlük kayıt` : 'Yoklama kaydı yok', Number.isFinite(att.rate) ? (att.rate >= 90 ? 'good' : 'warn') : '')}
        ${kpi('Sınav sayısı', info.points.length, '')}
        ${kpi('Kitap değerlendirmesi', info.books.length, info.books.length ? `Ort. ${pct(info.books.reduce((t, b) => t + (b.percent || 0), 0) / info.books.length)}` : '')}
        ${kpi('Not / görüşme', `${info.notes} / ${info.meetings}`, '')}
      </div>
      <section class="dev-section"><h3>Başarı gelişimi</h3>${info.points.length ? D.lineChartSvg(info.points, { label: `${window.fullName(student)} sınav başarısı` }) + '<p class="dev-legend"><span class="me"></span>Öğrenci <span class="avg"></span>Sınıf ortalaması</p>' : '<p class="dev-muted">Henüz sınav sonucu yok.</p>'}</section>
      ${subjects ? `<section class="dev-section"><h3>Derslere göre durum</h3><table class="dev-table"><thead><tr><th>Ders</th><th>Öğrenci</th><th>Sınıf</th><th></th><th>Durum</th></tr></thead><tbody>${subjects}</tbody></table>
        <div class="dev-two"><div class="dev-box good"><h4>Güçlü yönler</h4>${info.strengths.strong.length ? `<ul>${info.strengths.strong.map(x => `<li>${esc(x.name)} <small>${pct(x.percent)}</small></li>`).join('')}</ul>` : '<p>Daha fazla sınav sonucu geldikçe belirlenecek.</p>'}</div>
        <div class="dev-box grow"><h4>Gelişime açık alanlar</h4>${info.strengths.growth.length ? `<ul>${info.strengths.growth.map(x => `<li>${esc(x.name)} <small>${pct(x.percent)}</small></li>`).join('')}</ul>` : '<p>Belirgin bir eksik alan görünmüyor.</p>'}</div></div></section>` : ''}
      <div class="dev-two">
        <section class="dev-section"><h3>Devam durumu</h3>${att.total ? `<div class="dev-chips">${Object.entries(att.counts).map(([k, v]) => `<span class="chip-${k}">${D.ATTENDANCE_LABELS[k]} <b>${v}</b></span>`).join('')}</div>${missed ? `<p class="dev-muted">Son kayıtlar: ${esc(missed)}</p>` : ''}` : '<p class="dev-muted">Bu sınıf için yoklama kaydı yok.</p>'}</section>
        <section class="dev-section"><h3>Okuma ve kitaplar</h3>${info.books.length ? `<ul class="dev-list">${info.books.slice(-5).reverse().map(b => `<li><b>${esc(b.name)}</b><span>${pct(b.percent)}</span></li>`).join('')}</ul>` : '<p class="dev-muted">Kitap değerlendirmesi yok.</p>'}</section>
      </div>
      <section class="dev-section"><h3>Çevrimiçi çalışmalar <small>Öğretmen Paneli</small></h3>${online}</section>
      <section class="dev-section dev-comment"><h3>Öğretmen görüşü</h3><p>${note ? esc(note).replace(/\n/g, '<br>') : `<span class="dev-muted">${esc(D.suggestComment(window.fullName(student), info))}</span>`}</p></section>
      ${window.reportFooterHtml()}`;
  }

  let buildToken = 0;
  async function buildDevelopmentReport() {
    const card = document.getElementById('reportCard'); if (!card) return;
    const select = document.getElementById('reportStudent');
    const students = window.activeStudents();
    const chosen = select?.value === '__all__' ? students : students.filter(item => item.id === select?.value);
    const list = chosen.length ? chosen : students.slice(0, 1);
    card.className = 'report-card development-report';
    if (!list.length) { card.innerHTML = '<div class="empty">Gelişim karnesi için önce öğrenci ekleyin.</div>'; return; }
    const token = ++buildToken;
    const render = panel => { if (token === buildToken) card.innerHTML = list.map(student => `<article class="student-report-page" data-report-student="${D.esc(student.id)}">${developmentPage(student, panel)}</article>`).join(''); };
    render(panelCache.key ? panelCache : null);
    renderCommentEditor(list.length === 1 ? list[0] : null);
    const panel = await loadPanelData(false);
    render(panel);
  }

  function renderCommentEditor(student) {
    const box = document.getElementById('developmentReportOptions'); if (!box) return;
    const s = agendaState();
    if (!student) { box.innerHTML = '<p class="dev-muted">Öğretmen görüşü yazmak için tek bir öğrenci seçin. Tüm sınıf seçiliyken her karnede kayıtlı görüş veya öneri metni kullanılır.</p>'; return; }
    const current = s.developmentNotes?.[student.id]?.text || '';
    box.innerHTML = `<label class="field"><span>Öğretmen görüşü · ${D.esc(window.fullName(student))}</span><textarea id="developmentComment" rows="4" maxlength="1200" placeholder="Karnede görünecek görüşünüzü yazın">${D.esc(current)}</textarea></label>
      <div class="actions"><button type="button" class="ghost-btn" id="developmentSuggest">Öneri metni oluştur</button><button type="button" class="primary-btn" id="developmentSave">Görüşü kaydet</button><button type="button" class="ghost-btn" id="developmentPanelRefresh">Panel verisini yenile</button></div>`;
    box.querySelector('#developmentSuggest').onclick = () => { box.querySelector('#developmentComment').value = D.suggestComment(window.fullName(student), studentInfo(student, panelCache)); };
    box.querySelector('#developmentSave').onclick = () => {
      const text = box.querySelector('#developmentComment').value.trim().slice(0, 1200);
      s.developmentNotes = s.developmentNotes && typeof s.developmentNotes === 'object' ? s.developmentNotes : {};
      if (text) s.developmentNotes[student.id] = { text, updatedAt: new Date().toISOString() }; else delete s.developmentNotes[student.id];
      if (window.saveState() !== false) { window.toast?.('Öğretmen görüşü kaydedildi.'); buildDevelopmentReport(); }
    };
    box.querySelector('#developmentPanelRefresh').onclick = async () => { await loadPanelData(true); buildDevelopmentReport(); };
  }

  window.KemalAgendaDevelopmentUI = { buildReport: buildDevelopmentReport, renderToday, loadPanelData, applyFocus };

  function init() { mountFocusToggle(); mountTabbar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.addEventListener('kemal-agenda-unlocked', () => { init(); renderToday(); });
  setInterval(() => { if (document.body.dataset.agendaView === 'dashboardView' && !document.hidden) renderToday(); }, 60 * 1000);
})();
document.addEventListener('change', event => {
  if (event.target?.id !== 'backupFile') return;
  const label = document.querySelector('[data-backup-file-name]');
  if (label) label.textContent = event.target.files?.[0]?.name || 'Dosya seçilmedi';
});
// Öğretmen Paneli'nden gelen "Gelişim Karnesi" bağlantısı: yalnızca bu hesabın kendi ajandasındaki öğrenci açılır.
window.addEventListener('kemal-agenda-unlocked', () => setTimeout(() => {
  try {
    const query = new URLSearchParams(window.location.search || '');
    if (query.get('report') !== 'development' || query.get('mobileView') !== 'reportsView') return;
    if (typeof state === 'undefined' || typeof cloudSync === 'undefined') return; // eslint-disable-line no-undef
    const owner = localStorage.getItem('kemalOgretmenAjandasi.v1.owner');
    if (!cloudSync.userId || owner !== cloudSync.userId) return; // eslint-disable-line no-undef
    const classId = query.get('classId'), studentId = query.get('studentId');
    const student = state.students.find(item => item.id === studentId && item.classId === classId); // eslint-disable-line no-undef
    if (!student || !state.classes.some(item => item.id === classId)) return; // eslint-disable-line no-undef
    state.activeClassId = classId; // eslint-disable-line no-undef
    window.renderAll?.();
    document.querySelector('.nav button[data-view="reportsView"]')?.click();
    const type = document.getElementById('reportType'); if (type) type.value = 'development';
    window.renderReportSelectors?.(); window.renderReportOptions?.();
    const select = document.getElementById('reportStudent'); if (select) select.value = studentId;
    window.buildReport?.();
  } catch (error) { console.warn(error); }
}, 0));
