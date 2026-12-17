const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'ogretmen-ajandasi', 'app.js'), 'utf8');
const sql = fs.readFileSync(path.join(root, 'supabase-ajanda-veli-baglanti-20261217.sql'), 'utf8');

test('switching class never drops an unfinished manual exam silently', () => {
  assert.match(app, /els\.activeClassSelect\.addEventListener\("change", \(\) => \{[\s\S]{0,200}!canDiscardManualExam\(\)/);
  assert.match(app, /els\.manualClass\.addEventListener\("change", \(\) => \{\s*if \(!finishClassEditing\(\) \|\| !canDiscardManualExam\(\)\)/);
  assert.match(app, /function selectClassFromPanel\(classId\) \{\s*if \([^\n]*!canDiscardManualExam\(\)\) return;/);
});

test('a second manual exam with the same name and date needs confirmation', () => {
  assert.match(app, /const duplicate = !existing && activeExams\(\)\.find\(exam => normalize\(exam\.name\) === normalize\(name\) && \(exam\.date \|\| ''\) === examDate\)/);
  assert.match(app, /if \(options\.automatic\) \{\s*els\.manualExamStatus\.textContent = 'Aynı ad ve tarihte/);
});

test('parent link hides rank when the teacher turned rankings off or the exam is individual', () => {
  assert.match(sql, /show_rank := coalesce\(e ->> 'showRankings', 'true'\) <> 'false' and coalesce\(e ->> 'category', ''\) <> 'individual'/);
  assert.match(sql, /if f -> 'rank' = 'true'::jsonb and show_rank then item := item \|\| jsonb_build_object\('rank'/);
});
