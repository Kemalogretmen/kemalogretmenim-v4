const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const origin = 'http://agenda.test';
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'agenda-manual-exam-'));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('dialog', dialog => dialog.accept());
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (/^\/js\/(site|site-data|user-auth)\.js$/.test(url.pathname)) return route.fulfill({body:'',contentType:'application/javascript'});
        const file = path.resolve(root, '.' + url.pathname);
        return file.startsWith(root + path.sep) && fs.statSync(file, {throwIfNoEntry:false})?.isFile()
          ? route.fulfill({path:file}) : route.fulfill({status:404});
      });
      await page.addInitScript(() => {
        if (window.top !== window || localStorage.getItem('kemalOgretmenAjandasi.v1')) return;
        localStorage.setItem('kemalOgretmenAjandasi.v1', JSON.stringify({
          classes: [{id:'c',name:'2-B'}], activeClassId:'c', exams:[],
          students: [{id:'s1',classId:'c',firstName:'Ada',lastName:'Örnek'}, {id:'s2',classId:'c',firstName:'Ege',lastName:'Örnek'}]
        }));
      });
      await page.goto(origin + '/ogretmen-ajandasi/index.html');
      const openExams = () => page.locator('.nav [data-view="examsView"]').click();
      await openExams();
      await page.getByRole('button', {name:'Optik Sınav Oluştur'}).click();
      assert.equal(await page.locator('#manualOpticalStudentsBtn').isDisabled(), true);
      await page.locator('#manualExamCategory').selectOption('bilsem');
      assert.match(await page.locator('#manualSubjects').inputValue(), /BİLSEM/);
      await page.locator('#manualExamName').fill('BİLSEM Örnek');
      await page.locator('#manualPenaltyRule').selectOption('4');
      await page.locator('[data-manual-answer-count]').fill('4');
      await page.locator('[data-manual-answer-count]').press('Tab');
      const mark = (grid, question, choice) => page.locator(`[data-answer-grid="${grid}"] [data-question="${question}"] [data-answer-choice="${choice}"]`).click();
      for (const [index, choice] of [...'ABCD'].entries()) await mark('key', index, choice);
      await page.getByRole('button', {name:'Cevap Anahtarını Kaydet ve Optiği Aç'}).click();
      assert.equal(await page.locator('#manualOpticalStudentsBtn').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#manualExamSettings').isHidden(), true);
      await page.getByRole('button', {name:/Ada Örnek/}).click();
      await mark('student', 0, 'A');
      assert.equal(await page.locator('[data-answer-grid="student"] [data-question="0"] [data-answer-choice="A"]').getAttribute('aria-pressed'),'true');
      assert.equal(await page.getByRole('button', {name:'Öğrenci Sonucunu Kaydet'}).isDisabled(), true);
      await page.getByRole('button', {name:/Ege Örnek/}).click();
      await mark('student', 1, 'B');
      await page.getByRole('button', {name:/Ada Örnek/}).click();
      assert.equal(await page.locator('[data-answer-grid="student"] [data-question="0"] [data-answer-choice="A"]').getAttribute('aria-pressed'),'true');
      for (const [index, choice] of [[1,'A'],[2,'-'],[3,'D']]) await mark('student', index, choice);
      assert.match(await page.locator('.manual-results-summary').innerText(), /2 doğru · 1 yanlış · 1 boş · 1,75 net/);
      const keyGrid = page.locator('[data-answer-grid="student"]');
      assert.ok(await keyGrid.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      await page.locator('.optical-workspace').screenshot({path:path.join(folder,'answers-' + width + '.png')});
      await page.getByRole('button', {name:'Kaydet ve Sonraki Öğrenci'}).click();
      assert.match(await page.locator('[data-optical-sheet-heading]').innerText(), /Ege Örnek/);
      assert.equal(await page.locator('[data-optical-status="s1"]').innerText(), 'Kaydedildi');
      assert.equal(await page.locator('[data-optical-status="s2"]').innerText(), 'Taslak');
      assert.equal(await page.locator('[data-answer-grid="student"] [data-question="1"] [data-answer-choice="B"]').getAttribute('aria-pressed'),'true');
      await page.locator('[data-answer-blanks]').click();
      assert.match(await page.locator('.manual-results-summary').innerText(), /1 doğru · 0 yanlış · 3 boş/);
      await page.getByRole('button', {name:'Öğrenci Sonucunu Kaydet'}).click();
      await page.reload();
      await openExams();
      await page.locator('#examCategoryFilter').selectOption('bilsem');
      await page.getByRole('button', {name:'Optik İşaretle'}).click();
      assert.equal(await page.locator('#manualStudent').inputValue(), 's1');
      assert.match(await page.locator('.manual-results-summary').innerText(), /1,75 net/);
      assert.equal(await page.locator('[data-optical-status="s2"]').innerText(), 'Kaydedildi');
      await page.getByRole('button', {name:'Doğru / Yanlış / Boş Girişi'}).click();
      await page.locator('#manualExamCategory').selectOption('individual');
      await page.locator('#manualExamName').fill('Bireysel Örnek');
      await page.locator('#manualSubjects').fill('Türkçe');
      await page.locator('#manualStudent').selectOption('s2');
      await page.locator('[data-kind="d"]').fill('8');
      await page.locator('[data-kind="y"]').fill('1');
      await page.locator('[data-kind="b"]').fill('1');
      assert.match(await page.locator('.manual-results-summary').innerText(), /^1 öğrenci/, await page.evaluate(() =>
        JSON.stringify({ id:manualDraftClassId, selection:els.manualStudent.value, countInputs:[...document.querySelectorAll('[data-kind]')].map(input=>[input.value,input.dataset.subject]), draft:manualDraft })));
      await page.locator('#saveManualExamBtn').click();
      await page.locator('#examCategoryFilter').selectOption('individual');
      assert.equal(await page.locator('[data-exam-report]').count(), 1, await page.evaluate(() =>
        JSON.stringify({exams:state.exams.map(exam=>[exam.name,exam.category]), name:els.manualExamName.value, summary:els.manualExamEntry.textContent.slice(-160),toast:document.getElementById('toast').textContent})));
      assert.equal(await page.locator('[data-exam-ranking]').count(), 0);
      await page.locator('[data-exam-report]').click();
      assert.match(await page.locator('#reportCard .report-header').innerText(), /Ege Örnek/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log(folder);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
