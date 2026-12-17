/* Öğretmen Ajandası: Gelişim Karnesi, Bugünün Dersleri ve Öğretmen Paneli bağlantısı.
 * Saf hesaplamalar module.exports ile test edilir; tarayıcıda app.js'in genel
 * fonksiyonlarını (state, activeStudents, aggregateStudentReport ...) kullanır. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KemalAgendaDevelopment = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  const ATTENDANCE_LABELS = { present: 'Geldi', absent: 'Gelmedi', excused: 'İzinli', sick: 'Hasta', late: 'Geç' };
  const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function finite(value) { return typeof value === 'number' && Number.isFinite(value); }
  function mean(values) { const list = values.filter(finite); return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null; }
  function pct(value) { return finite(value) ? '%' + (Math.round(value * 10) / 10).toString().replace('.', ',') : '-'; }

  // Yoklama kayıtları: [{classId, date, marks: [[studentId, status], ...]}]
  function attendanceStats(records, classId, studentId) {
    const counts = { present: 0, absent: 0, excused: 0, sick: 0, late: 0 };
    const missed = [];
    (Array.isArray(records) ? records : []).forEach(record => {
      if (!record || record.classId !== classId || !Array.isArray(record.marks)) return;
      const mark = record.marks.find(item => Array.isArray(item) ? item[0] === studentId : item?.studentId === studentId);
      const status = Array.isArray(mark) ? mark[1] : mark?.status;
      if (!Object.prototype.hasOwnProperty.call(counts, status)) return;
      counts[status] += 1;
      if (status !== 'present') missed.push({ date: record.date, status });
    });
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const attended = counts.present + counts.late;
    missed.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return { counts, total, rate: total ? (attended * 100) / total : null, missed };
  }

  // Sınav serisi: [{date, name, percent, classAverage}] -> eğilim
  function trend(points) {
    const list = (points || []).filter(p => finite(p.percent)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (list.length < 2) return { direction: 'flat', change: null, points: list };
    const half = Math.max(1, Math.floor(list.length / 2));
    const first = mean(list.slice(0, half).map(p => p.percent));
    const last = mean(list.slice(-half).map(p => p.percent));
    const change = last - first;
    return { direction: change >= 3 ? 'up' : change <= -3 ? 'down' : 'flat', change, points: list };
  }

  // Ders listesi: [{name, percent, classAverage}] -> güçlü ve gelişime açık alanlar
  function strengths(subjects) {
    const list = (subjects || []).filter(s => finite(s.percent));
    const scored = list.map(s => ({ ...s, gap: finite(s.classAverage) ? s.percent - s.classAverage : s.percent - 70 }));
    const strong = scored.filter(s => s.percent >= 70 || s.gap >= 5).sort((a, b) => b.gap - a.gap || b.percent - a.percent).slice(0, 3);
    const strongNames = new Set(strong.map(s => s.name));
    const growth = scored.filter(s => !strongNames.has(s.name) && (s.percent < 70 || s.gap <= -5)).sort((a, b) => a.gap - b.gap || a.percent - b.percent).slice(0, 3);
    return { strong, growth };
  }

  // Panel kayıtlarından çevrimiçi özet. rows: {assignments, progress, merit, records}
  function panelSummary(link, data) {
    if (!link) return null;
    const assignments = (data?.assignments || []).filter(item => item.status !== 'archived' && item.class_id === link.class_id &&
      (item.target_type !== 'students' || (Array.isArray(item.target_student_ids) && item.target_student_ids.map(String).includes(String(link.id)))));
    const ids = new Set(assignments.map(item => String(item.id)));
    const done = (data?.progress || []).filter(row => String(row.student_membership_id) === String(link.id) && row.status === 'completed' && ids.has(String(row.assignment_id))).length;
    const merit = Math.max(Number(link.merit_points || 0), (data?.merit || []).filter(row => String(row.student_membership_id) === String(link.id)).reduce((t, row) => t + Number(row.points || 0), 0));
    const records = link.student_profile_id ? (data?.records || []).filter(row => String(row.user_id) === String(link.student_profile_id)) : [];
    const meta = row => (row?.detail_json && typeof row.detail_json === 'object' && row.detail_json.meta && typeof row.detail_json.meta === 'object') ? row.detail_json.meta : {};
    const readings = records.filter(row => row.content_type === 'reading' && meta(row).readingResult).map(row => {
      const m = meta(row), r = m.readingResult || {};
      return { title: r.metin_adi || r.metin || row.title || 'Okuma', wpm: Number(r.dakika_kelime || r.dakikada_kelime || m.wpm || 0) || null,
        comprehension: Number(r.anlama_yuzdesi || r.anlama || m.comprehension || 0) || null, date: r.tarih || row.updated_at || row.created_at || '' };
    }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const exams = records.filter(row => row.content_type === 'exam' && meta(row).resultSnapshot).map(row => {
      const r = meta(row).resultSnapshot || {};
      return { title: r.examTitle || row.title || 'Sınav', score: Number(r.score), date: r.date || row.updated_at || '' };
    }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return {
      registered: Boolean(link.student_profile_id), assigned: assignments.length, done,
      completion: assignments.length ? (done * 100) / assignments.length : null, merit,
      readings, exams, examAverage: mean(exams.map(item => item.score)),
      readingSpeed: readings.find(item => item.wpm)?.wpm || null, comprehension: mean(readings.slice(0, 5).map(item => item.comprehension))
    };
  }

  // Öğretmen görüşü için öneri metni (öğretmen düzenler).
  function suggestComment(name, info) {
    const first = String(name || 'Öğrencimiz').split(' ')[0];
    const parts = [];
    if (info.trend?.direction === 'up') parts.push(`${first} dönem boyunca sınavlarda istikrarlı bir yükseliş gösterdi.`);
    else if (info.trend?.direction === 'down') parts.push(`${first}'in son sınav sonuçlarında bir düşüş görülüyor; birlikte destekleyeceğiz.`);
    else if (finite(info.average)) parts.push(`${first} sınavlarda ${info.average >= 70 ? 'başarılı ve dengeli' : 'gelişmekte olan'} bir performans sergiliyor.`);
    if (info.strengths?.strong?.length) parts.push(`${info.strengths.strong.map(s => s.name).join(', ')} alanlarında güçlü.`);
    if (info.strengths?.growth?.length) parts.push(`${info.strengths.growth.map(s => s.name).join(', ')} alanlarında düzenli tekrar ile daha da ilerleyebilir.`);
    if (finite(info.attendance?.rate)) parts.push(info.attendance.rate >= 95 ? 'Okula devamı çok düzenli.' : info.attendance.rate >= 85 ? 'Okula devamı genel olarak düzenli.' : 'Devamsızlık sayısının azalması başarısını olumlu etkileyecektir.');
    if (info.books?.length) parts.push(`Bu dönem ${info.books.length} kitap değerlendirmesine katıldı.`);
    if (finite(info.panel?.completion)) parts.push(info.panel.completion >= 80 ? 'Çevrimiçi ödevlerini düzenli tamamlıyor.' : 'Çevrimiçi ödevlerini daha düzenli tamamlaması önerilir.');
    return parts.join(' ');
  }

  // Ders programından bugünün dersleri. Önce haftalık plan, sonra ders programı.
  function todayLessons({ now, weeklyPlan, planner, className }) {
    const day = now.getDay();
    if (day < 1 || day > 5) return { source: 'weekend', lessons: [] };
    if (weeklyPlan && weeklyPlan.days) {
      const rows = weeklyPlan.days[day] || weeklyPlan.days[String(day)] || [];
      const lessons = rows.map((item, index) => ({ period: index + 1, lesson: item?.lesson || '', activity: item?.activity || '', time: weeklyPlan.periodTimes?.[index] || '' }))
        .filter(item => item.lesson);
      if (lessons.length) return { source: 'weeklyPlan', lessons };
    }
    if (planner && planner.programs) {
      const sinif = (planner.siniflar || []).find(item => className && String(item.name || '').trim().toLocaleLowerCase('tr') === String(className).trim().toLocaleLowerCase('tr'))
        || (planner.siniflar || []).find(item => item.id === planner.activeSinif) || (planner.siniflar || [])[0];
      const rows = sinif ? planner.programs[sinif.id]?.[DAY_KEYS[day]] : null;
      if (Array.isArray(rows)) {
        const lessons = rows.map((item, index) => ({ period: index + 1, lesson: item?.isHoliday ? '' : String(item?.ders || '').trim(), activity: '', time: '' })).filter(item => item.lesson);
        if (lessons.length) return { source: 'planner', lessons };
      }
    }
    return { source: 'none', lessons: [] };
  }

  function parseRange(time) {
    const match = /(\d{1,2})[.:](\d{2})\s*[-–]\s*(\d{1,2})[.:](\d{2})/.exec(String(time || ''));
    if (!match) return null;
    return { start: Number(match[1]) * 60 + Number(match[2]), end: Number(match[3]) * 60 + Number(match[4]) };
  }

  function currentLesson(lessons, now) {
    const minutes = now.getHours() * 60 + now.getMinutes();
    let next = null;
    for (const item of lessons) {
      const range = parseRange(item.time);
      if (!range) continue;
      if (minutes >= range.start && minutes < range.end) return { now: item, next: null };
      if (minutes < range.start && (!next || range.start < parseRange(next.time).start)) next = item;
    }
    return { now: null, next };
  }

  function lineChartSvg(points, options = {}) {
    const list = (points || []).filter(p => finite(p.percent));
    if (!list.length) return '';
    const w = options.width || 640, h = options.height || 200, pad = { l: 36, r: 16, t: 16, b: 34 };
    const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
    const x = i => pad.l + (list.length === 1 ? iw / 2 : (iw * i) / (list.length - 1));
    const y = v => pad.t + ih - (Math.max(0, Math.min(100, v)) / 100) * ih;
    const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#e3e8ef"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#7a8494">${v}</text>`).join('');
    const path = (key) => list.map((p, i) => finite(p[key]) ? `${i && finite(list[i - 1][key]) ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}` : '').join(' ');
    const dots = list.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.percent)}" r="4" fill="#1f6f8b"><title>${esc(p.name)}: ${pct(p.percent)}</title></circle>`).join('');
    const labels = list.map((p, i) => `<text x="${x(i)}" y="${h - 12}" text-anchor="middle" font-size="10" fill="#5b6575">${esc(String(p.label || p.name || '').slice(0, 14))}</text>`).join('');
    return `<svg class="dev-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(options.label || 'Başarı gelişimi')}">${grid}` +
      `<path d="${path('classAverage')}" fill="none" stroke="#b9c2cf" stroke-width="2" stroke-dasharray="5 4"/>` +
      `<path d="${path('percent')}" fill="none" stroke="#1f6f8b" stroke-width="3" stroke-linejoin="round"/>${dots}${labels}</svg>`;
  }

  return { attendanceStats, trend, strengths, panelSummary, suggestComment, todayLessons, currentLesson, parseRange, lineChartSvg, esc, pct, ATTENDANCE_LABELS };
});
