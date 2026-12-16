const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');

function agenda() {
  const { window, document } = parseHTML(fs.readFileSync('ogretmen-ajandasi/index.html', 'utf8'));
  // linkedom does not implement native select assignment or input validity.
  document.querySelectorAll('select').forEach(select => {
    Object.defineProperty(select, 'value', {
      get() { return this.querySelector('option[selected]')?.value || this.querySelector('option')?.value || ''; },
      set(value) { this.querySelectorAll('option').forEach(option => { if (option.value === String(value)) option.setAttribute('selected', ''); else option.removeAttribute('selected'); }); }
    });
  });
  Object.defineProperty(window.HTMLInputElement.prototype, 'checked', {
    configurable: true,
    get() { return this.hasAttribute('checked'); },
    set(value) { if (value) this.setAttribute('checked', ''); else this.removeAttribute('checked'); }
  });
  window.HTMLElement.prototype.scrollIntoView = function () {};
  const saved = new Map();
  const recovery = new Map();
  const context = vm.createContext({ window, document, console, TextEncoder, URL, URLSearchParams, setTimeout: () => 0, clearTimeout() {},
    setInterval: () => 0, confirm: () => true, CSS: { escape: value => value },
    recovery,
    localStorage: { getItem: key => saved.get(key) || null, setItem: (key, value) => saved.set(key, value), removeItem: key => saved.delete(key) }
  });
  const run = code => vm.runInContext(code, context);
  run(fs.readFileSync('ogretmen-ajandasi/app.js', 'utf8'));
  run(`accessCloudRecovery = async (owner, value) => value ? recovery.set(owner, JSON.parse(JSON.stringify(value))) : recovery.get(owner);`);
  run(`bindElements(); state = normalizeState({
    classes: [{id:'c1',name:'2-B'},{id:'c2',name:'3-A'}], activeClassId:'c1',
    students:[{id:'s1',classId:'c1',firstName:'Ada',lastName:'Kaya',schoolNo:'1'},
      {id:'s2',classId:'c1',firstName:'Efe',lastName:'Can',schoolNo:'2'},
      {id:'other',classId:'c2',firstName:'Diğer',lastName:'Öğrenci'}], exams:[]
  }); resetManualExam(); renderManualExamSelectors();
  renderAll = () => { renderManualExamSelectors(); renderExams(); renderReportSelectors(); renderReportOptions(); updateSubjectPicker(); buildReport(); };`);
  const $ = selector => document.querySelector(selector);
  const json = code => JSON.parse(run(`JSON.stringify(${code})`));
  function counts(id, subject, d, y = 0, b = 0) {
    for (const [kind, value] of Object.entries({d, y, b})) $(`[data-manual-student="${id}"] [data-subject="${subject}"][data-kind="${kind}"]`).value = String(value);
    run('updateManualExamTotals()');
  }
  return { run, $, counts, json, saved, recovery, document };
}

test('500 default, custom max, per-subject scores and legacy 100 remain distinct', () => {
  const h = agenda();
  assert.equal(h.run(`makeResult({T:{d:8,y:1,b:1}},{maxScore:500}).total.score`), 400);
  assert.equal(h.run(`makeResult({T:{d:8,y:1,b:1}},{maxScore:200}).total.score`), 160);
  assert.equal(h.run(`makeResult({T:{d:8,y:1,b:1}}).total.score`), 80);
  const result = h.json(`makeResult({T:{d:10,y:0,b:0},M:{d:5,y:5,b:0}},{maxScore:500,subjectPoints:{T:200,M:100}})`);
  assert.equal(result.total.score, 250);
  assert.equal(result.total.maxScore, 300);
  assert.equal(result.total.percent, 250 / 3);
});

test('penalty changes net automatically, never D/Y/B counts; negative net floors at zero', () => {
  const h = agenda();
  const before = h.json(`makeResult({T:{d:8,y:3,b:1}},{maxScore:500})`);
  const after = h.json(`makeResult({T:{d:8,y:3,b:1}},{maxScore:500,wrongPenalty:true})`);
  assert.equal(before.total.net, 8);
  assert.equal(after.total.net, 7);
  assert.equal(after.total.score, 7 / 12 * 500);
  assert.equal(after.total.d, 8);
  assert.equal(h.run(`makeResult({T:{d:0,y:6,b:0}},{wrongPenalty:true}).total.net`), 0);
});

test('manual inputs validate integer counts and require all subject point weights', () => {
  const h = agenda();
  h.$('#manualSubjects').value = 'Türkçe, Matematik';
  h.run('renderManualExamEntry()');
  h.counts('s1', 'TÜRKÇE', -1);
  assert.equal(h.$('#saveManualExamBtn').disabled, true);
  h.counts('s1', 'TÜRKÇE', 1.5);
  assert.equal(h.$('#saveManualExamBtn').disabled, true);
  h.counts('s1', 'TÜRKÇE', 8, 1, 1);
  h.$('#manualSubjectPoints').value = 'Türkçe=200';
  h.run('updateManualExamTotals()');
  assert.equal(h.$('#saveManualExamBtn').disabled, true);
  h.$('#manualSubjectPoints').value = 'Türkçe=200; Matematik=300';
  h.run('updateManualExamTotals()');
  assert.equal(h.$('#saveManualExamBtn').disabled, false);
});

test('answer-key exams save before responses, score marked blanks, and retain other pupils while editing', () => {
  const h = agenda();
  h.$('#manualEntryMode').value = 'answers';
  h.$('#manualSubjects').value = 'Türkçe';
  h.$('#manualExamName').value = 'Şıklı deneme';
  h.run('changeManualEntryMode()');
  assert.equal(h.run('saveManualExam()'), false, 'unmarked key is never treated as all A');
  h.run("manualAnswerDraft.keys.TÜRKÇE='ABCD'; renderManualAnswerEntry();");
  assert.equal(h.run('saveManualExam()'), true);
  const id = h.run('state.exams[0].id');
  assert.equal(h.run('Object.keys(state.exams[0].results).length'), 0);
  h.run(`editManualExam(${JSON.stringify(id)});`);
  h.$('#manualStudent').value = 's1';
  h.$('#manualPenaltyRule').value = '4';
  h.run("manualAnswerDraft.answers.s1={TÜRKÇE:'AA-_'}; renderManualAnswerEntry()");
  assert.equal(h.run('saveManualExam()'), false, 'unmarked is not blank');
  h.run("manualAnswerDraft.answers.s1.TÜRKÇE='AA-D';manualAnswerDraft.answers.s2={TÜRKÇE:'----'}; renderManualAnswerEntry();");
  h.$('#manualStudent').value = 's2';
  h.run('renderManualExamEntry()');
  assert.equal(h.run('saveManualExam()'), true);
  h.run('state=loadState()');
  const exam = h.json('state.exams[0]');
  assert.equal(exam.id, id);
  assert.deepEqual(exam.answerSheet.answers, { s1: { TÜRKÇE:'AA-D' }, s2: { TÜRKÇE:'----' } });
  assert.equal(exam.results.s1.total.net, 1.75);
  assert.equal(exam.results.s2.total.b, 4);
  assert.equal(exam.results.other, undefined);
  h.run("deleteStudentsByIds(['s2'])");
  assert.equal(h.run('state.exams[0].answerSheet.answers.s2'), undefined);
});

test('student deletion persists all related cleanup and restores the student when local saving fails', () => {
  const h = agenda();
  h.run(`state.exams=[{id:'exam',classId:'c1',results:{s1:{score:10},s2:{score:20}},
    answerSheet:{answers:{s1:'A',s2:'B'}},targetStudentId:'s1',topicEvidence:{s1:{T:'topic'},s2:{M:'topic'}},
    participants:[{studentId:'s1'},{studentId:'s2'}],
    importWarnings:{missingStudentIds:['s1','s2'],noScoreNames:['Ada Kaya','Efe Can']}}];
    state.attendanceRecords=[{classId:'c1',date:'2026-11-10',marks:[['s1','absent'],['s2','present']]}];
    state.birthdayReminderLog={'2026_s1_today':'seen','2026_s2_today':'seen'};
    state.birthdaySnoozeLog={'2026_s1_before':'later'};`);
  assert.equal(h.run("deleteStudentsByIds(['s1'])"), true);
  assert.deepEqual(h.json('state.students.map(student=>student.id)'), ['s2', 'other']);
  assert.deepEqual(h.json('Object.keys(state.exams[0].results)'), ['s2']);
  assert.deepEqual(h.json('state.exams[0].answerSheet.answers'), {s2:'B'});
  assert.equal(h.run('state.exams[0].targetStudentId'), undefined);
  assert.deepEqual(h.json('state.exams[0].participants.map(item=>item.studentId)'), ['s2']);
  assert.deepEqual(h.json('state.attendanceRecords[0].marks'), [['s2','present']]);
  assert.deepEqual(h.json('Object.keys(state.birthdayReminderLog)'), ['2026_s2_today']);
  const saved = JSON.parse(h.saved.get('kemalOgretmenAjandasi.v1'));
  assert.equal(saved.students.some(student=>student.id==='s1'), false);
  assert.equal(saved.exams[0].results.s1, undefined);

  const failed = agenda();
  failed.run(`selectedStudentIds.add('s1'); renderStudents();
    agendaStorage.setItem=()=>{const error=new Error('storage full');error.name='QuotaExceededError';throw error;};
    toast=message=>window.deleteToast=message;`);
  failed.run('deleteSelectedStudents()');
  assert.ok(failed.run("state.students.some(student=>student.id==='s1')"), 'the in-memory roster rolls back on storage failure');
  assert.equal(failed.run("selectedStudentIds.has('s1')"), true, 'the failed selection remains available to retry');
  assert.match(failed.run('window.deleteToast'), /depolama alanı doldu/);
  assert.doesNotMatch(failed.run('window.deleteToast'), /öğrenci silindi/i);
});

test('optical save commits only the selected pupil and requires answers or explicit blanks in every subject', () => {
  const h = agenda();
  h.$('#manualEntryMode').value = 'answers';
  h.$('#manualSubjects').value = 'Türkçe, Matematik';
  h.$('#manualExamName').value = 'Optik deneme';
  h.run("changeManualEntryMode(); manualAnswerDraft.keys={TÜRKÇE:'AB',MATEMATİK:'CD'}; openManualOpticalStudents();");
  h.run("manualAnswerDraft.answers={s1:{TÜRKÇE:'A_'},s2:{TÜRKÇE:'AB'}};");
  assert.equal(h.run("saveManualExam({keepOpen:true,studentOnly:'s2'})"), false);
  h.run("manualAnswerDraft.answers.s2.MATEMATİK='C-';");
  assert.equal(h.run("saveManualExam({keepOpen:true,studentOnly:'s2'})"), true);
  assert.deepEqual(h.json('Object.keys(state.exams[0].answerSheet.answers)'), ['s2']);
  assert.equal(h.run('manualAnswerDraft.answers.s1.TÜRKÇE'), 'A_');
  assert.equal(h.run('manualDraftDirty'), true);
  h.run("manualAnswerDraft.keys.TÜRKÇE='BB';");
  assert.equal(h.run("saveManualExam({keepOpen:true,keyOnly:true})"), true);
  assert.equal(h.run('state.exams[0].results.s2.total.d'), 2, 'key edits rescore already saved sheets');
  assert.equal(h.run('state.exams[0].results.s1'), undefined, 'other pupil remains uncommitted');
  assert.equal(h.run("saveManualExam({keepOpen:true,studentOnly:'s2',remove:true})"), true);
  assert.equal(h.run('state.exams[0].results.s2'), undefined);
  assert.equal(h.run('manualAnswerDraft.answers.s1.TÜRKÇE'), 'A_');
});

test('individual exams enforce one pupil, and BILSEM stays out of general trial averages', () => {
  const h=agenda();
  h.$('#manualExamCategory').value = 'individual';
  h.$('#manualExamName').value = 'Kişisel çalışma';
  h.$('#manualSubjects').value = 'Türkçe';
  h.run('changeManualExamCategory()');
  assert.equal(h.$('#manualStudent').querySelector('option[value="__all__"]'), null);
  assert.equal(h.run('saveManualExam()'), false);
  h.$('#manualStudent').value='s2';
  h.run('renderManualExamEntry()');
  h.counts('s2', 'TÜRKÇE', 7, 1, 2);
  h.run('saveManualExam()');
  assert.deepEqual(h.json('Object.keys(state.exams[0].results)'), ['s2']);
  assert.equal(h.run('state.exams[0].targetStudentId'), 's2');
  assert.equal(h.run('state.exams[0].showRankings'), false);
  assert.equal(h.run('state.exams[0].importWarnings.missingStudentIds.length'), 0);
  h.run("state.exams.push({id:'b',name:'BİLSEM örneği',classId:'c1',category:'bilsem',subjects:[],results:{}},{id:'g',name:'Genel örnek',classId:'c1',type:'Deneme',subjects:[],results:{}});renderAll();");
  assert.deepEqual(h.json('activeTrialExams().map(exam=>exam.id)'), ['g']);
  h.$('#examCategoryFilter').value='bilsem';
  h.run('renderExams()');
  assert.match(h.$('#examList').textContent,/BİLSEM örneği/);
  assert.doesNotMatch(h.$('#examList').textContent,/Genel örnek|Kişisel çalışma/);
  h.$('#reportExam').value='category:bilsem';
  assert.deepEqual(h.json('selectedExamSet().map(exam=>exam.id)'), ['b']);
});

test('save, filter student without losing draft, edit/add/remove result, reload and delete', () => {
  const h = agenda();
  h.$('#manualSubjects').value = 'Türkçe';
  h.$('#manualExamName').value = '1. Deneme';
  h.$('#manualExamType').value = 'Kazanım testi';
  h.run('renderManualExamEntry()');
  h.counts('s1', 'TÜRKÇE', 8, 1, 1);
  h.$('#manualStudent').value = 's2';
  h.run('renderManualExamEntry()');
  h.counts('s2', 'TÜRKÇE', 10);
  h.run('saveManualExam()');
  const first = h.json('state.exams[0]');
  assert.equal(first.type, 'Kazanım testi');
  assert.equal(first.results.s1.total.score, 400);
  assert.equal(first.results.s2.total.score, 500);
  assert.equal(first.results.other, undefined);
  assert.match(h.$('#examList').textContent, /Düzenle/);
  h.run(`editManualExam(${JSON.stringify(first.id)})`);
  h.counts('s1', 'TÜRKÇE', 9, 0, 1);
  h.$('[data-clear-result="s2"]').click();
  h.run('saveManualExam()');
  assert.equal(h.run('state.exams.length'), 1);
  assert.equal(h.run('state.exams[0].id'), first.id);
  assert.equal(h.run('state.exams[0].results.s1.total.score'), 450);
  assert.equal(h.run('state.exams[0].results.s2'), undefined);
  h.run('state = loadState()');
  assert.equal(h.run('state.exams[0].results.s1.total.score'), 450);
  h.run(`editManualExam(${JSON.stringify(first.id)})`);
  h.counts('s2', 'TÜRKÇE', 9, 0, 1);
  h.run('saveManualExam()');
  assert.equal(h.run(`buildRankingSummary('s1',state.exams).classRank`), 1);
  assert.equal(h.run(`buildRankingSummary('s2',state.exams).classRank`), 1);
  h.run(`deleteExam(${JSON.stringify(first.id)})`);
  assert.equal(h.run('state.exams.length'), 0);
});

test('report filters isolate active class, respect chosen exams, and create one report per student', () => {
  const h = agenda();
  h.run(`state.exams = ['a','b','c'].map((id,index) => ({id,classId:'c1',name:'Deneme '+id,subjects:['T'],
    date:'2026-10-26',scoring:{maxScore:500},showRankings:true,
    results:{s1:makeResult({T:{d:index+1,y:0,b:1}},{maxScore:500}),s2:makeResult({T:{d:3,y:0,b:1}},{maxScore:500})}}));
    state.exams.push({id:'private',classId:'c2',name:'Diğer sınıf',subjects:['T'],results:{}});
    renderAll();`);
  h.$('#reportExam').value = '__selected__';
  h.$('#reportExamPicker input[value="a"]').checked = true;
  h.$('#reportExamPicker input[value="c"]').checked = true;
  assert.deepEqual(h.json('selectedExamSet().map(exam=>exam.id)'), ['a', 'c']);
  h.$('#reportStudent').value = '__all__';
  h.run('updateSubjectPicker(); buildReport()');
  assert.equal(h.document.querySelectorAll('.student-report-page').length, 2);
  assert.match(h.$('#reportCard').textContent, /Denemeler: Deneme a · Deneme c/);
  assert.doesNotMatch(h.$('#reportCard').textContent, /Deneme b|Diğer Öğrenci/);
  const exportPages = Array.from(h.run('reportExportTargets()'));
  assert.deepEqual(exportPages.filter(page => page.querySelector('.report-kpis')).map(page => page.dataset.reportStudent), ['s1', 's2']);
  assert.deepEqual(exportPages.filter(page => page.querySelector('.learning-summary')).map(page => page.dataset.reportStudent), ['s1', 's2']);
  h.$('#reportType').value = 'comparison';
  h.run('buildReport()');
  assert.equal(h.document.querySelectorAll('.student-report-page').length, 2);
  assert.match(h.$('#reportCard').textContent, /Karşılaştırmalı İzleme/);
  h.$('#reportExam').value = 'a';
  h.$('#reportStudent').value = 's1';
  h.$('#reportType').value = 'academic';
  h.run('buildReport()');
  assert.equal(h.document.querySelectorAll('.student-report-page').length, 1);
  assert.doesNotMatch(h.$('#reportCard').textContent, /Efe Can/);
  h.$('#reportExamPicker input[value="a"]').checked = false;
  h.$('#reportExamPicker input[value="c"]').checked = false;
  h.$('#reportExam').value = '__selected__';
  h.run('buildReport()');
  assert.match(h.$('#reportCard').textContent, /en az bir sınav seçin/);
});

function planner() {
  const html = fs.readFileSync('ogretmen-ajandasi/ders-programi.html', 'utf8');
  const source = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match => match[1]).find(code => code.includes('function findWeekByDate'));
  const { window, document } = parseHTML(html);
  let now = '2026-10-26T09:00:00+03:00';
  class ClockDate extends Date { constructor(...args) { super(...(args.length ? args : [now])); } }
  window.parent = window;
  window.location = {search: '', replace() {}};
  const context = vm.createContext({window,document,Date:ClockDate,URLSearchParams,console,localStorage:{getItem:()=>null,setItem(){}},setInterval(){}});
  const run = code => vm.runInContext(code, context);
  run(source.replace(/\ninit\(\);/, '\n'));
  run(`renderWeeklyPlan = () => {}; state.yillikPlanlar = {T:[{hafta:7,tarihStart:'2026-10-26'},{hafta:8,tarihStart:'2026-11-02'}]};`);
  return {run, setNow: value => {now=value;}};
}

test('planner opens current week, retains manual browsing during week, advances Monday after sleep', () => {
  const h = planner();
  h.run(`state.lastFocusDate='2026-09-14'; applyInitialWeekFocus()`);
  assert.equal(h.run('state.currentWeek'), 7);
  h.run(`focusWeekByDate('2026-10-19'); checkAutomaticWeekFocus()`);
  assert.equal(h.run('state.currentWeek'), 6);
  // Yerel saat kullanılır; test hangi saat diliminde çalışırsa çalışsın gece yarısı sınırını dener.
  h.setNow('2026-11-01T23:59:00');
  h.run('checkAutomaticWeekFocus()');
  assert.equal(h.run('state.currentWeek'), 6);
  h.setNow('2026-11-02T00:01:00');
  h.run('checkAutomaticWeekFocus()');
  assert.equal(h.run('state.currentWeek'), 8);
});

test('week number follows imported calendar and Sunday belongs to previous Monday', () => {
  const h = planner();
  h.run(`state.yillikPlanlar.T.push({hafta:9,tarihStart:'2026-11-16'})`);
  assert.equal(h.run(`findWeekByDate(new Date(2026,10,16))`), 9);
  assert.equal(h.run(`calendarMondayKey(new Date(2026,10,1))`), '2026-10-26');
});

test('weekly plan repeats the latest saved week until a week gets its own version', () => {
  const h = agenda();
  h.run(`state.weeklyPlans = [normalizeWeeklyPlan({
    id:'base-week',classId:'c1',weekStart:'2026-11-02',periodCount:8,
    days:{1:[{lesson:'Türkçe',activity:'Okuma çalışması',book:'Başarıyorum 1',homework:'Sayfa 24'}]},
    announcements:'Kitaplar getirilecek',events:'Cuma günü sergi'
  })]; weeklyPlanCursor='2026-11-09';`);
  const repeated = h.json(`weeklyPlanForWeek()`);
  assert.equal(repeated.explicit, false);
  assert.equal(repeated.inheritedFrom, '2026-11-02');
  assert.equal(repeated.plan.weekStart, '2026-11-09');
  assert.equal(repeated.plan.days['1'][0].lesson, 'Türkçe');
  h.run(`state.weeklyPlans.push(normalizeWeeklyPlan({
    id:'changed-week',classId:'c1',weekStart:'2026-11-09',periodCount:8,
    days:{1:[{lesson:'Matematik',activity:'Problem çözme'}]}
  }));`);
  const changed = h.json(`weeklyPlanForWeek()`);
  assert.equal(changed.explicit, true);
  assert.equal(changed.inheritedFrom, '');
  assert.equal(changed.plan.days['1'][0].lesson, 'Matematik');
  assert.equal(h.run(`state.weeklyPlans[0].days[1][0].lesson`), 'Türkçe');
});

test('weekly plan is class scoped, normalized and included in meaningful cloud agenda data', () => {
  const h = agenda();
  h.run(`state.weeklyPlans = [
    normalizeWeeklyPlan({id:'c1-plan',classId:'c1',weekStart:'2026-11-02',periodCount:99,days:{1:[{lesson:'Fen'}]}}),
    normalizeWeeklyPlan({id:'c2-plan',classId:'c2',weekStart:'2026-11-02',periodCount:6,days:{1:[{lesson:'İngilizce'}]}})
  ]; weeklyPlanCursor='2026-11-09';`);
  assert.equal(h.run(`state.weeklyPlans[0].periodCount`), 10);
  assert.equal(h.run(`weeklyPlanForWeek().plan.days[1][0].lesson`), 'Fen');
  assert.equal(h.run(`localHasMeaningfulAgenda()`), true);
  h.run(`state.activeClassId='c2'`);
  assert.equal(h.run(`weeklyPlanForWeek().plan.days[1][0].lesson`), 'İngilizce');
  assert.equal(h.run(`buildCloudSnapshot().agendaState.weeklyPlans.length`), 2);
});

test('weekly plan page exposes daily focus, A4 exports and registered parent sharing controls', () => {
  const html = fs.readFileSync('ogretmen-ajandasi/index.html', 'utf8');
  assert.match(html, /data-view="weeklyPlanView"/);
  assert.match(html, /id="weeklyPlanEditTab"/);
  assert.match(html, /id="weeklyPlanPreviewTab"/);
  assert.match(html, /id="weeklyPlanEditPane"/);
  assert.match(html, /id="weeklyPlanPreviewPane"[^>]*hidden/);
  assert.match(html, /id="weeklyPlanDayTabs"/);
  assert.match(html, /id="weeklyPlanPreviewDayTabs"/);
  assert.match(html, /id="weeklyPlanPdfBtn"/);
  assert.match(html, /id="weeklyPlanPngBtn"/);
  assert.match(html, /id="weeklyPlanJpegBtn"/);
  assert.match(html, /id="weeklyPlanWhatsappBtn"/);
  assert.match(html, /id="weeklyPlanEmailBtn"/);
  assert.match(html, /id="weeklyPlanPrintBtn"/);
  const css = fs.readFileSync('ogretmen-ajandasi/haftalik-plan.css', 'utf8');
  assert.match(css, /size: A4 landscape/);
  assert.match(css, /weekly-plan-sheet-ribbon/);
  assert.match(css, /weekly-plan-day-heading/);
});

test('new-device default class never overwrites an older real cloud agenda', async () => {
  const h=agenda();
  h.run(`state=normalizeState({classes:[],students:[],exams:[],updatedAt:null});ensureInitialClass();`);
  assert.equal(h.run('state.updatedAt'),null,'initial UI scaffolding is not a user edit');
  const row={agenda_state:{classes:[{id:'real',name:'2-B'}],students:[{id:'cloud-student',classId:'real'}],exams:[],updatedAt:'2026-01-01T00:00:00Z'},lesson_planner_state:{programs:{real:{Mon:[{ders:'MATEMATİK'}]}}},updated_at:'2026-01-01T00:00:01Z'};
  h.run(`fetchCloudRow=async()=>(${JSON.stringify(row)});state.updatedAt='2026-11-01T00:00:00Z';`);
  await h.run('reconcileCloudState({silent:true})');
  assert.equal(h.run('state.students[0].id'),'cloud-student');
  assert.equal(h.run('state.updatedAt'),'2026-01-01T00:00:00Z','cloud hydration preserves client edit timestamp');
});

test('a clean acknowledged device copy automatically hydrates the current cloud record without a manual load or a prompt',async()=>{
  const h=agenda();
  h.run(`state.updatedAt='2090-01-01T00:00:00Z';cloudSync.userId='teacher';cloudSync.enabled=true;
    agendaStorage.setItem(STORE_KEY+'.owner','teacher');markAgendaSynced();
    confirm=()=>{throw new Error('Clean copies must not need confirmation');};
    const remote={agenda_state:{...JSON.parse(JSON.stringify(state)),students:[{id:'latest-cloud-student',classId:'c1'}],updatedAt:'2026-12-06T00:00:00Z'},updated_at:'latest-server-revision'};
    fetchCloudRow=async()=>remote;cloudSync.client={from:()=>{throw new Error('Login must never upload the older saved device copy');}};`);
  await h.run('reconcileCloudState({silent:true})');
  assert.equal(h.run('state.students[0].id'),'latest-cloud-student');
  assert.equal(h.run('cloudSync.ready'),true);
  assert.equal(h.run('cloudSync.rowVersion'),'latest-server-revision');
  assert.equal(h.run('cloudSync.status'),'Buluttan yüklendi');
});

test('a changed or dirty device copy cannot use an old acknowledgement to discard unsent work',async()=>{
  for(const edit of ["agendaStorage.setItem(STORE_KEY+'.dirty','1')", "state.updatedAt='2091-01-01T00:00:00Z'"]){
    const h=agenda();
    h.run(`state.updatedAt='2090-01-01T00:00:00Z';cloudSync.userId='teacher';cloudSync.enabled=true;
      agendaStorage.setItem(STORE_KEY+'.owner','teacher');markAgendaSynced();${edit};
      fetchCloudRow=async()=>({agenda_state:{...JSON.parse(JSON.stringify(state)),students:[],updatedAt:'2026-01-01T00:00:00Z'},updated_at:'changed-cloud'});`);
    await h.run('reconcileCloudState({silent:true})');
    assert.equal(h.run('state.students.length'),3);
    assert.equal(h.run('cloudSync.ready'),false);
    assert.match(h.run('cloudSync.lastError'),/sürümü doğrulanamadı/);
  }
});

test('an identical cloud snapshot does not erase the pending form-change warning on another page',async()=>{
  const h=agenda();
  h.run(`cloudSync.userId='teacher';agendaStorage.setItem(STORE_KEY+'.dirty','1');pendingFormSaves.set('fixture',{save:()=>false});
    fetchCloudRow=async()=>({agenda_state:JSON.parse(JSON.stringify(state)),lesson_planner_state:null,updated_at:'matching'});`);
  await h.run('reconcileCloudState({silent:true})');
  assert.equal(h.run("agendaStorage.getItem(STORE_KEY+'.dirty')"),'1');
  assert.equal(h.run('pendingFormSaves.size'),1);
});

test('a stale cloud save is rejected and preserves the local agenda', async () => {
  const h=agenda();
  h.run(`let filters=[];cloudSync.enabled=true;cloudSync.userId='teacher';cloudSync.ready=true;cloudSync.rowChecked=true;cloudSync.rowVersion='server-version-one';
    cloudSync.client={from:()=>({update:payload=>({eq:(key,value)=>{filters.push([key,value]);return {eq:(key,value)=>{filters.push([key,value]);return {select:()=>({maybeSingle:async()=>({data:null,error:null})})};}};}})})};`);
  assert.equal(await h.run('saveCloudNow({silent:true})'),false);
  assert.deepEqual(h.json('filters'),[['user_id','teacher'],['updated_at','server-version-one']]);
  assert.equal(h.run('state.students.length'),3);
  assert.equal(h.recovery.size, 0, 'a rejected write leaves the existing local snapshot intact');
  assert.match(h.run('cloudSync.lastError'),/başka bir cihazda değişti/);
});

test('reading a newer cloud row does not authorize overwriting it', async () => {
  const h = agenda();
  h.run(`const cloudReadRow={agenda_state:JSON.parse(JSON.stringify(state)),lesson_planner_state:null,updated_at:'new-server-version'};
    cloudSync.userId='teacher';cloudSync.rowVersion='known-old-version';cloudSync.rowChecked=true;
    cloudSync.client={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:cloudReadRow,error:null})})})})};`);
  assert.equal((await h.run('fetchCloudRow()')).updated_at,'new-server-version');
  assert.equal(h.run('cloudSync.rowVersion'),'known-old-version');
  assert.equal(h.run('cloudSync.rowChecked'),true);
});

test('declining newer cloud hydration pauses writes and keeps the old baseline', async () => {
  const h = agenda();
  h.run(`let writtenRevision=null;state.updatedAt='2026-01-01T00:00:00Z';
    const newer={agenda_state:{...JSON.parse(JSON.stringify(state)),students:[{id:'remote-student',classId:'c1'}],updatedAt:'2026-11-02T00:00:00Z'},lesson_planner_state:null,updated_at:'server-new'};
    cloudSync.enabled=true;cloudSync.userId='teacher';cloudSync.ready=true;cloudSync.rowChecked=true;cloudSync.rowVersion='server-old';confirm=()=>false;
    cloudSync.client={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:newer,error:null})})}),update:()=>({eq:()=>({eq:(_key,revision)=>{writtenRevision=revision;return {select:()=>({maybeSingle:async()=>({data:null,error:null})})};}})})})};`);
  await h.run('reconcileCloudState({silent:true})');
  assert.equal(h.run('cloudSync.rowVersion'),'server-old');
  assert.equal(await h.run('saveCloudNow({silent:true})'),false);
  assert.equal(h.run('writtenRevision'),null);
  assert.equal(h.run('state.students[0].id'),'s1');
});

test('newer local clock without a verified baseline preserves local work and never autosaves', async () => {
  const h = agenda();
  h.run(`let writes=0;state.updatedAt='2026-11-02T00:00:00Z';
    const remote={agenda_state:{...JSON.parse(JSON.stringify(state)),students:[{id:'remote-student',classId:'c1'}],updatedAt:'2026-01-01T00:00:00Z'},lesson_planner_state:null,updated_at:'server-version'};
    cloudSync.enabled=true;cloudSync.userId='teacher';cloudSync.client={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:remote,error:null})})}),update:()=>{writes++;throw new Error('Unsafe overwrite');}})};`);
  await h.run('reconcileCloudState({silent:true})');
  assert.equal(h.run('writes'),0);
  assert.equal(h.run('cloudSync.rowChecked'),false);
  assert.match(h.run('cloudSync.lastError'),/sürümü doğrulanamadı/);
  assert.equal(h.run('state.students[0].id'),'s1');
});

test('identical saved documents establish a baseline independently of navigation state', async () => {
  const h = agenda();
  h.run(`state.updatedAt='2026-11-02T00:00:00Z';
    const matching={agenda_state:{...JSON.parse(JSON.stringify(state)),lessonPlannerFocusDate:'2025-01-01'},lesson_planner_state:null,updated_at:'verified-version',client_updated_at:state.updatedAt};
    cloudSync.userId='teacher';cloudSync.client={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:matching,error:null})})})})};`);
  await h.run('reconcileCloudState({silent:true})');
  assert.equal(h.run('cloudSync.rowVersion'),'verified-version');
  assert.equal(h.run('cloudSync.rowChecked'),true);
  assert.equal(h.run('cloudSync.ready'),true);
});

test('loading a cloud row explicitly binds the write baseline only after hydration', async () => {
  const h = agenda();
  await h.run(`cloudSync.userId='teacher';applyCloudRow({agenda_state:{classes:[{id:'cloud',name:'4-C'}],students:[],exams:[],updatedAt:'2026-11-02T00:00:00Z'},lesson_planner_state:null,updated_at:'loaded-version'});`);
  assert.equal(h.run('cloudSync.rowVersion'),'loaded-version');
  assert.equal(h.run('cloudSync.rowChecked'),true);
  assert.equal(h.run('state.classes[0].id'),'cloud');
  assert.equal(h.recovery.get('teacher').local.agendaState.students.length, 3);
});

test('verified web cloud lineage survives reload and never migrates to a different account',()=>{
  const h=agenda();
  h.run(`cloudSync.userId='teacher-a';acceptCloudVersion({updated_at:'revision-a'});cloudSync.rowVersion=null;cloudSync.rowChecked=false;restoreCloudVersion('teacher-a');`);
  assert.equal(h.run('cloudSync.rowVersion'),'revision-a');
  assert.equal(h.run('cloudSync.rowChecked'),true);
  h.run(`cloudSync.rowVersion=null;cloudSync.rowChecked=false;restoreCloudVersion('teacher-b');`);
  assert.equal(h.run('cloudSync.rowChecked'),false);
});

test('manual legacy recovery requires consent, backs up both versions, and writes with current CAS revision',async()=>{
  const h=agenda();
  h.run(`let writes=[];cloudSync.userId='teacher';cloudSync.enabled=true;cloudSync.ready=false;
    const remote={agenda_state:{...state,students:[]},lesson_planner_state:null,updated_at:'recovery-revision'};
    fetchCloudRow=async()=>remote;
    cloudSync.client={from:()=>({update:payload=>({eq:(key,user)=>({eq:(key,revision)=>{writes.push({revision,payload,user});return{select:()=>({maybeSingle:async()=>({data:{updated_at:'saved-revision'},error:null})})};}})})})};
    confirm=()=>false;`);
  assert.equal(await h.run('saveCloudNow({manual:true})'),false);
  assert.equal(h.run('writes.length'),0);
  assert.equal(h.run('cloudSync.rowChecked'),false);
  h.run(`confirm=()=>true;const set = localStorage.setItem;
    localStorage.setItem=(key,value)=>{if(value.length>140)throw new DOMException('full','QuotaExceededError');return set(key,value);};`);
  assert.equal(await h.run('saveCloudNow({manual:true})'),true);
  assert.equal(h.run('writes[0].revision'),'recovery-revision');
  assert.equal(h.run('writes[0].payload.agenda_state.students.length'),3);
  assert.equal(h.recovery.get('teacher').local.agendaState.students.length, 3);
  assert.equal(h.recovery.get('teacher').cloud.agendaState.students.length, 0);
  assert.equal(h.run('cloudSync.rowVersion'),'saved-revision');
});

test('manual recovery never overwrites a newer concurrent cloud edit or imports another account local data',async()=>{
  const h=agenda();
  h.run(`let writes=0;cloudSync.userId='b';cloudSync.enabled=true;cloudSync.ready=false;
    fetchCloudRow=async()=>({agenda_state:{...state,students:[]},updated_at:'read-revision'});
    cloudSync.client={from:()=>({update:()=>{writes++;return{eq:()=>({eq:()=>({select:()=>({maybeSingle:async()=>({data:null,error:null})})})})};}})};
    localStorage.setItem('kemalOgretmenAjandasi.v1.owner','a');`);
  assert.equal(await h.run('saveCloudNow({manual:true})'),false);
  assert.equal(h.run('writes'),0);
  h.saved.set('kemalOgretmenAjandasi.v1.owner','b');
  assert.equal(await h.run('saveCloudNow({manual:true})'),false);
  assert.equal(h.run('writes'),1);
  assert.equal(h.run('cloudSync.ready'),false);
  assert.equal(h.run('cloudSync.rowChecked'),false,'failed recovery cannot persist the newly read revision');
  assert.equal(h.run('state.students.length'),3);
});

test('automatic reconnect does not upload over a newer cloud revision or open a replacement dialog', async () => {
  const h = agenda();
  h.run(`let writes=0;cloudSync.userId='teacher';cloudSync.enabled=true;cloudSync.pending=true;
    cloudSync.ready=true;cloudSync.rowChecked=true;cloudSync.rowVersion='local-base';
    state.updatedAt='2026-11-01T00:00:00Z';
    fetchCloudRow=async()=>({agenda_state:{...state,students:[],updatedAt:'2026-11-10T00:00:00Z'},updated_at:'remote-change'});
    cloudSync.client={from:()=>{writes++;throw new Error('Unexpected write');}};
    confirm=()=>{throw new Error('Unexpected dialog');};`);
  await h.run('retryPendingCloudSave()');
  assert.equal(h.run('writes'), 0);
  assert.equal(h.run('cloudSync.rowVersion'), 'local-base');
  assert.equal(h.run('cloudSync.pending'), true);
  assert.equal(h.run('cloudSync.ready'), false);
  assert.equal(h.run('state.students.length'), 3);
  assert.match(h.run('cloudSync.lastError'), /sürümü doğrulanamadı/);
});

test('invalid exam edits are not written by autosave', () => {
  const h = agenda();
  h.$('#manualSubjects').value = 'Türkçe';
  h.$('#manualExamName').value = 'Otomatik sınav';
  h.run('renderManualExamEntry()');
  h.counts('s1', 'TÜRKÇE', 7);
  assert.equal(h.run('saveManualExam({automatic:true})'), true);
  h.counts('s1', 'TÜRKÇE', -1);
  h.run('queueManualExamSave()');
  assert.equal(h.run('flushFormSave("exam")'), false);
  assert.equal(h.run('state.exams[0].results.s1.total.d'), 7);
  h.counts('s1', 'TÜRKÇE', 8);
  assert.equal(h.run('flushFormSave("exam")'), true);
  assert.equal(h.run('state.exams.length'), 1);
  assert.equal(h.run('state.exams[0].results.s1.total.d'), 8);
});

test('recovery failure or a local edit during backup never authorizes a cloud overwrite', async () => {
  const h = agenda();
  h.run(`cloudSync.userId='teacher';cloudSync.enabled=true;let writes=0;
    fetchCloudRow=async()=>({agenda_state:{...state,students:[]},updated_at:'read-revision'});
    cloudSync.client={from:()=>{writes++;throw new Error('unexpected write');}};
    accessCloudRecovery=async()=>{throw new Error('IndexedDB denied');};`);
  assert.equal(await h.run('saveCloudNow({manual:true})'), false);
  assert.match(h.run('cloudSync.lastError'), /Güvenlik yedeği.*üzerine yazılmadı/);
  h.run(`accessCloudRecovery=async()=>{state.students[0].firstName='Yerel değişiklik';};`);
  assert.equal(await h.run('saveCloudNow({manual:true})'), false);
  assert.match(h.run('cloudSync.lastError'), /cihazdaki kayıt değişti/);
  assert.equal(h.run('writes'), 0);
  assert.equal(h.run('cloudSync.rowChecked'), false);
});

test('a full local store rolls back both keys on cloud download and leaves the baseline unchanged', async () => {
  const h = agenda();
  h.run(`cloudSync.userId='teacher';cloudSync.enabled=true;cloudSync.client={};cloudSync.rowVersion='old';
    const remote={agenda_state:{...state,students:[]},lesson_planner_state:{large:'x'.repeat(5000)},updated_at:'new'};
    fetchCloudRow=async()=>remote;
    saveState({skipCloud:true});localStorage.setItem(LESSON_PLANNER_STORE_KEY,'{"programs":{"old":{}}}');
    const set=localStorage.setItem;localStorage.setItem=(key,value)=>{
      if(key===LESSON_PLANNER_STORE_KEY&&value.length>400)throw Object.assign(new Error('full'),{name:'QuotaExceededError'});
      return set(key,value);};`);
  const before = [...h.saved.entries()];
  assert.equal(await h.run('loadCloudNow({manual:true})'), false);
  assert.deepEqual([...h.saved.entries()], before);
  assert.equal(h.run('state.students.length'), 3);
  assert.equal(h.run('cloudSync.rowVersion'), 'old');
  assert.match(h.run('cloudSync.lastError'), /yeterli yer yok/);
  assert.equal(h.recovery.get('teacher').local.agendaState.students.length, 3);
});

test('renaming a class is persisted and does not move pupils or alter another class',()=>{
  const h=agenda();
  h.run('renderSettings()'); h.$('#className').value='Birincilerim';
  h.run('saveSettingsAndClass();state=loadState()');
  assert.equal(h.run('state.classes[0].name'),'Birincilerim');
  assert.equal(h.run('state.classes[1].name'),'3-A');
  assert.equal(h.run('state.students[0].classId'),'c1');
});

test('imported teacher and student image fields cannot create markup, handlers or CSS attributes', () => {
  const h = agenda(), attack = '\" onerror=\"window.attacked=true\"><script>attack()</script>';
  h.run(`state.teacher.photo=${JSON.stringify(attack)}; state.teacher.schoolLogo=${JSON.stringify('javascript:attack()')}; renderTeacherPhoto(); renderSchoolLogo();`);
  h.$('#studentGrid').innerHTML = h.run(`avatarHtml({photo:${JSON.stringify(attack)},photoFit:${JSON.stringify(attack)},photoX:50,photoY:50})`);
  for (const selector of ['#teacherPhotoPreview','#heroTeacherPhoto','#schoolLogoPreview','#studentGrid']) {
    assert.equal(h.$(selector).querySelectorAll('script,[onerror],[onload]').length,0);
    for (const image of h.$(selector).querySelectorAll('img')) assert.equal(image.getAttribute('src'),'');
  }
  assert.equal(h.run(`safeImageSource('data:image/png;base64,aGVsbG8=')`),'data:image/png;base64,aGVsbG8=');
  assert.equal(h.run(`safeImageSource('https://example.invalid/photo.png')`),'https://example.invalid/photo.png');
  assert.equal(h.run(`safeImageSource('https://user:pass@example.invalid/photo.png')`),'');
});

test('imported result count strings render as inert text in the student academic table', () => {
  const h = agenda(), attack = '<img src=x onerror=attack()>';
  h.run(`state.exams=[{id:'exam',name:'Test',classId:'c1',date:'2026-11-02',results:{s1:{total:{d:${JSON.stringify(attack)},y:1,b:0,percent:80}}}}];renderStudentAcademic(state.students[0]);`);
  assert.equal(h.$('#studentAcademic').querySelectorAll('img,[onerror]').length,0);
  assert.ok(h.$('#studentAcademic').textContent.includes(attack));
  assert.ok(h.$('#studentAcademic').textContent.includes('80'));
});

test('class tasks can be created, completed, edited and recovered in the existing agenda snapshot', () => {
  const h = agenda();
  h.run(`els.agendaTaskDialog.showModal = () => {}; els.agendaTaskDialog.close = () => {};
    showView('trackingView'); bindAgendaTracking(); openAgendaTask();
    els.agendaTaskTitle.value = 'Matematik <föyü>'; els.agendaTaskType.value = 'homework'; els.agendaTaskDue.value = '2026-11-09';
    saveAgendaTask();`);
  const first = h.json('buildCloudSnapshot().agendaState.teacherTasks[0]');
  assert.equal(first.classId, 'c1');
  assert.equal(first.type, 'homework');
  assert.match(h.$('#agendaTaskList').textContent, /Matematik <föyü>/);
  assert.equal(h.$('#agendaTaskList föyü'), null);
  const checkbox = h.$('[data-task-check]');
  checkbox.checked = true;
  checkbox.dispatchEvent(new h.document.defaultView.Event('change', { bubbles: true }));
  assert.equal(h.run('state.teacherTasks[0].done'), true);
  h.run(`state = loadState(); els.agendaTaskFilter.value = 'done'; renderAgendaTracking();`);
  assert.match(h.$('#agendaTaskList').textContent, /Matematik/);
  h.run(`openAgendaTask(state.teacherTasks[0].id); els.agendaTaskTitle.value = 'Kesirler'; saveAgendaTask();`);
  assert.equal(h.run('state.teacherTasks[0].id'), first.id);
  assert.equal(h.run('state.teacherTasks[0].title'), 'Kesirler');
  h.run(`state.activeClassId = 'c2'; renderAgendaTracking();`);
  assert.doesNotMatch(h.$('#agendaTaskList').textContent, /Kesirler/);
  h.run(`state.activeClassId = 'c1'; openAgendaTask(state.teacherTasks[0].id); deleteAgendaTask();`);
  assert.deepEqual(h.json('loadState().teacherTasks'), []);
});

test('bulk attendance preserves exceptions, isolates dates and classes, and follows student deletion', () => {
  const h = agenda();
  h.run(`showView('trackingView'); bindAgendaTracking(); trackingTab = 'attendance';
    els.attendanceDate.value = '2026-11-10'; saveAttendance(new Map([['s1','late']]));`);
  h.$('#attendanceMarkAll').click();
  assert.deepEqual(h.json(`Array.from(attendanceForDate('2026-11-10'))`), [['s1','late'], ['s2','present']]);
  assert.match(h.$('#attendanceSummary').textContent, /1 Geç/);
  h.run(`els.attendanceDate.value = '2026-11-09'; saveAttendance(new Map([['s1','excused']]));
    state.activeClassId = 'c2'; saveAttendance(new Map([['other','absent']])); state = loadState();`);
  assert.deepEqual(h.json(`Array.from(attendanceForDate('2026-11-09'))`), [['other','absent']]);
  h.run(`state.activeClassId = 'c1'; deleteStudentsByIds(['s1']);`);
  assert.deepEqual(h.json(`buildCloudSnapshot().agendaState.attendanceRecords.map(record => record.marks)`), [[['s2','present']], [['other','absent']]]);
});

test('bulk status can fill blanks or replace marks only after confirmation', () => {
  const h = agenda();
  h.run(`showView('trackingView'); bindAgendaTracking(); trackingTab = 'attendance';
    els.attendanceDate.value = '2026-11-10'; saveAttendance(new Map([['s1','late']]));
    let prompts = 0; confirm = () => { prompts++; return false; };`);
  h.$('#attendanceBulkStatus').value = 'sick';
  h.$('#attendanceMarkAll').click();
  assert.equal(h.run('prompts'), 0);
  assert.deepEqual(h.json(`Array.from(attendanceForDate('2026-11-10'))`), [['s1','late'], ['s2','sick']]);
  assert.match(h.$('#attendanceSummary').textContent, /1 Hasta/);
  h.$('#attendanceBulkScope').value = 'all';
  h.$('#attendanceMarkAll').click();
  assert.equal(h.run('prompts'), 1);
  assert.deepEqual(h.json(`Array.from(attendanceForDate('2026-11-10'))`), [['s1','late'], ['s2','sick']]);
  h.run(`confirm = () => true; applyBulkAttendance(); state = loadState();`);
  assert.deepEqual(h.json(`Array.from(attendanceForDate('2026-11-10'))`), [['s1','sick'], ['s2','sick']]);
  assert.equal(h.$('#attendanceMarkAll').disabled, true);
});

test('attendance layouts and sort preferences do not alter marks or the last explicit save', () => {
  const h = agenda();
  h.run(`state.students[0].schoolNo = '21';
    state.students[0].photo = 'data:image/png;base64,aGVsbG8=';
    showView('trackingView'); bindAgendaTracking(); trackingTab = 'attendance';
    els.attendanceDate.value = '2026-11-10'; saveAttendance(new Map([['s1','absent'],['s2','late']]));`);
  const ids = () => Array.from(h.$('#attendanceList').querySelectorAll('select'), select => select.dataset.attendanceStudent);
  assert.deepEqual(ids(), ['s2', 's1']);
  assert.equal(h.$('#attendanceList .agenda-attendance-avatar img').getAttribute('loading'), 'lazy');
  assert.equal(h.$('#attendanceSaveStatus').dataset.confirmed, 'false');
  h.$('#attendanceSave').click();
  assert.equal(h.$('#attendanceSaveStatus').dataset.confirmed, 'true');
  const saved = h.json('loadState().attendanceRecords');
  assert.ok(saved[0].confirmedAt);
  h.$('#attendanceSort').value = 'name';
  h.$('#attendanceSort').dispatchEvent(new h.document.defaultView.Event('change'));
  assert.deepEqual(ids(), ['s1', 's2']);
  for (const layout of ['cards', 'list']) {
    h.$(`[data-attendance-layout="${layout}"]`).click();
    assert.equal(h.$('#attendanceList').dataset.layout, layout);
    assert.equal(h.$('#attendanceList .agenda-attendance-avatar'), null);
  }
  assert.deepEqual(h.json('loadState().attendanceRecords'), saved);
  assert.deepEqual(JSON.parse(h.saved.get('kemalOgretmenAjandasi.v1.attendance-display')), { layout:'list', sort:'name' });
  h.run(`saveAttendance(new Map([['s1','excused']]));`);
  assert.equal(h.$('#attendanceSaveStatus').dataset.confirmed, 'false');
  assert.equal(h.run('loadState().attendanceRecords[0].confirmedAt'), undefined);
  h.run(`console = { ...console, error: () => {} };
    localStorage.setItem = () => {throw Object.assign(new Error('full'), {name:'QuotaExceededError'});};`);
  h.$('#attendanceSave').click();
  assert.equal(h.$('#attendanceSaveStatus').dataset.confirmed, 'false');
  assert.match(h.$('#attendanceSaveStatus').textContent, /Kayıt uyarısı/);
  assert.equal(h.run('state.attendanceRecords[0].confirmedAt'), undefined);
});

test('tracking-only edits count as meaningful and a failed local write leaves a recoverable backup', () => {
  const h = agenda();
  h.run(`state = normalizeState({classes:[{id:'c1',name:'Sınıfım'}],students:[],exams:[],activeClassId:'c1'});
    localStorage.setItem = () => {throw Object.assign(new Error('full'), {name:'QuotaExceededError'});};
    console = { ...console, error: () => {} };`);
  assert.equal(h.run(`commitAgendaTracking('teacherTasks', [{id:'pending',classId:'c1',title:'Hazırlık'}])`), false);
  assert.deepEqual(h.json('state.teacherTasks'), []);
  assert.equal(h.run('failedAgendaBackup.agendaState.teacherTasks[0].title'), 'Hazırlık');
  assert.match(h.run('localSaveError'), /yedeğini indir/);
  h.run(`state = failedAgendaBackup.agendaState;`);
  assert.equal(h.run('localHasMeaningfulAgenda()'), true);
});
