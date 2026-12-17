const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const D = require('../ogretmen-ajandasi/gelisim-karnesi.js');

test('attendance stats count only the selected class and student, late counts as attended', () => {
  const records = [
    { classId: 'c1', date: '2026-12-01', marks: [['s1', 'present'], ['s2', 'absent']] },
    { classId: 'c1', date: '2026-12-02', marks: [['s1', 'late']] },
    { classId: 'c1', date: '2026-12-03', marks: [['s1', 'absent']] },
    { classId: 'c2', date: '2026-12-03', marks: [['s1', 'absent']] },
    { classId: 'c1', date: '2026-12-04', marks: [['s1', 'unknown']] }
  ];
  const stats = D.attendanceStats(records, 'c1', 's1');
  assert.equal(stats.total, 3);
  assert.equal(stats.counts.present, 1);
  assert.equal(stats.counts.late, 1);
  assert.equal(stats.counts.absent, 1);
  assert.equal(Math.round(stats.rate), 67);
  assert.deepEqual(stats.missed.map(item => item.date), ['2026-12-03', '2026-12-02']);
  assert.equal(D.attendanceStats([], 'c1', 's1').rate, null);
});

test('trend compares earlier and later halves', () => {
  assert.equal(D.trend([{ date: '1', percent: 50 }, { date: '2', percent: 60 }, { date: '3', percent: 70 }, { date: '4', percent: 80 }]).direction, 'up');
  assert.equal(D.trend([{ date: '1', percent: 80 }, { date: '2', percent: 60 }]).direction, 'down');
  assert.equal(D.trend([{ date: '1', percent: 70 }]).direction, 'flat');
});

test('strengths and growth areas never overlap', () => {
  const result = D.strengths([
    { name: 'Türkçe', percent: 90, classAverage: 70 },
    { name: 'Matematik', percent: 50, classAverage: 70 },
    { name: 'Fen', percent: 71, classAverage: 80 }
  ]);
  assert.deepEqual(result.strong.map(s => s.name), ['Türkçe', 'Fen']);
  assert.deepEqual(result.growth.map(s => s.name), ['Matematik']);
});

test('panel summary uses only the linked membership and its own assignments', () => {
  const link = { id: 'm1', class_id: 'k1', student_profile_id: 'u1', merit_points: 2 };
  const data = {
    assignments: [
      { id: 'a1', class_id: 'k1', target_type: 'class', status: 'active' },
      { id: 'a2', class_id: 'k1', target_type: 'students', target_student_ids: ['m2'], status: 'active' },
      { id: 'a3', class_id: 'k1', target_type: 'class', status: 'archived' },
      { id: 'a4', class_id: 'k2', target_type: 'class', status: 'active' }
    ],
    progress: [
      { assignment_id: 'a1', student_membership_id: 'm1', status: 'completed' },
      { assignment_id: 'a2', student_membership_id: 'm1', status: 'completed' },
      { assignment_id: 'a1', student_membership_id: 'm2', status: 'completed' }
    ],
    merit: [{ student_membership_id: 'm1', points: 5 }, { student_membership_id: 'm2', points: 9 }],
    records: [
      { user_id: 'u1', content_type: 'reading', detail_json: { meta: { readingResult: { metin_adi: 'Kar', dakika_kelime: 64, anlama_yuzdesi: 80 } } }, updated_at: '2026-12-10' },
      { user_id: 'u2', content_type: 'reading', detail_json: { meta: { readingResult: { metin_adi: 'Başka', dakika_kelime: 99 } } } },
      { user_id: 'u1', content_type: 'exam', detail_json: { meta: { resultSnapshot: { examTitle: 'D1', score: 90 } } } }
    ]
  };
  const summary = D.panelSummary(link, data);
  assert.equal(summary.assigned, 1);
  assert.equal(summary.done, 1);
  assert.equal(summary.completion, 100);
  assert.equal(summary.merit, 5);
  assert.equal(summary.readingSpeed, 64);
  assert.equal(summary.readings.length, 1);
  assert.equal(summary.examAverage, 90);
  assert.equal(D.panelSummary(null, data), null);
});

test('today lessons prefer this week plan, fall back to the planner and skip weekends', () => {
  const thursday = new Date(2026, 11, 17, 9, 30);
  const plan = { periodTimes: ['08.30-09.10', '09.20-10.00'], days: { 4: [{ lesson: 'Türkçe' }, { lesson: 'Matematik', activity: 'Çarpma' }] } };
  const fromPlan = D.todayLessons({ now: thursday, weeklyPlan: plan });
  assert.equal(fromPlan.source, 'weeklyPlan');
  assert.equal(D.currentLesson(fromPlan.lessons, thursday).now.lesson, 'Matematik');
  const planner = { siniflar: [{ id: 'p1', name: '3-A' }], programs: { p1: { Thu: [{ ders: 'Fen' }, { ders: '', isHoliday: false }, { ders: 'Müzik', isHoliday: true }] } } };
  const fromPlanner = D.todayLessons({ now: thursday, weeklyPlan: null, planner, className: '3-a' });
  assert.deepEqual(fromPlanner.lessons.map(item => item.lesson), ['Fen']);
  assert.equal(D.todayLessons({ now: new Date(2026, 11, 19), planner }).source, 'weekend');
  assert.equal(D.currentLesson(fromPlan.lessons, new Date(2026, 11, 17, 8, 0)).next.lesson, 'Türkçe');
});

test('chart and comment escape names; agenda page wires the development report', () => {
  const svg = D.lineChartSvg([{ date: '1', name: '<script>', label: '<b>', percent: 60, classAverage: 55 }]);
  assert.doesNotMatch(svg, /<script>|<b>/);
  assert.match(D.suggestComment('Ada Kaya', { trend: { direction: 'up' }, attendance: { rate: 98 } }), /Ada dönem boyunca.*çok düzenli/);
  const html = fs.readFileSync('ogretmen-ajandasi/index.html', 'utf8');
  assert.match(html, /<option value="development">/);
  assert.match(html, /data-report-mode="development"/);
  assert.match(html, /id="developmentReportOptions"/);
  assert.ok(html.indexOf('gelisim-karnesi.js') > html.indexOf('src="app.js'));
  assert.ok(html.indexOf('ajanda-gelisim-ui.js') > html.indexOf('gelisim-karnesi.js'));
  const app = fs.readFileSync('ogretmen-ajandasi/app.js', 'utf8');
  assert.match(app, /type === 'development'\) return window\.KemalAgendaDevelopmentUI\?\.buildReport\(\)/);
  const ui = fs.readFileSync('ogretmen-ajandasi/ajanda-gelisim-ui.js', 'utf8');
  assert.doesNotMatch(ui, /\.(insert|update|upsert|delete)\(/, 'panel verisi yalnızca okunur');
});
