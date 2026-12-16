const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'agenda-reports-'));
const origin = 'http://agenda.test';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
  try {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, acceptDownloads: true });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (/^\/js\/(site|site-data|user-auth)\.js$/.test(url.pathname)) {
          return route.fulfill({ body: '', contentType: 'application/javascript' });
        }
        const file = path.resolve(root, '.' + url.pathname);
        if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
          return route.fulfill({ status: 404 });
        }
        await route.fulfill({ path: file });
      });
      await page.addInitScript(() => {
        if (window.top !== window) return;
        const counts = (d, y) => ({ d, y, b: 0, net: d, percent: d * 10 });
        const score = (d, m) => ({
          subjects: { 'TÜRKÇE': counts(d, 10 - d), 'MATEMATİK': counts(m, 10 - m) },
          total: { d: d + m, y: 20 - d - m, b: 0, net: d + m, questionCount: 20, percent: (d + m) * 5, score: (d + m) * 25, maxScore: 500 }
        });
        localStorage.setItem('kemalOgretmenAjandasi.v1', JSON.stringify({
          classes: [{ id: 'c', name: '8-A' }], activeClassId: 'c', teacher: { schoolName: 'Örnek Okul' },
          students: [
            { id: 's1', classId: 'c', firstName: 'Ada', lastName: 'Örnek' },
            { id: 's2', classId: 'c', firstName: 'Ege', lastName: 'Örnek' }
          ],
          exams: [0, 1, 2, 3].map(i => ({
            id: 'e' + i, classId: 'c', name: 'Genel Deneme ' + (i + 1), date: '2026-11-' + (10 + i), type: 'Deneme',
            showRankings: true, scoring: { maxScore: 500 }, subjects: ['TÜRKÇE', 'MATEMATİK'],
            results: i === 1 ? { s2: score(9, 8) } : { s1: score(6 + i, 9), s2: score(8, 7) }
          }))
        }));
      });
      await page.goto(origin + '/ogretmen-ajandasi/index.html');
      await page.locator('.nav [data-view="reportsView"]').click();
      const report = page.locator('#reportCard');
      await page.locator('#reportStudent').selectOption('s1');
      assert.equal(await report.locator('.analysis-subject-group').count(), 2);
      await report.locator('.analysis-subject-chart').screenshot({ path: path.join(folder, 'subjects-' + width + '.png') });
      await page.locator('#reportExam').selectOption('e0');
      await page.locator('#reportTopicBtn').click();
      await page.locator('[data-topic-name]').fill('Noktalama işaretleri');
      await page.locator('[data-topic-count="d"]').fill('1');
      await page.locator('[data-topic-count="y"]').fill('2');
      await page.locator('[data-topic-count="b"]').fill('0');
      await page.locator('#reportTopicForm button[type="submit"]').click();
      assert.equal(await page.locator('#reportTopicDialog').isVisible(), false);
      assert.match(await report.locator('.learning-goals').innerText(), /Noktalama işaretleri.*5 benzer sorudan/s);
      await report.locator('.learning-goals').screenshot({ path: path.join(folder, 'feedback-' + width + '.png') });
      if (width === 1440) {
        const pending = page.waitForEvent('download');
        await page.locator('#downloadPdfBtn').click();
        await (await pending).saveAs(path.join(folder, 'feedback.pdf'));
      }
      await page.locator('#reportExam').selectOption('__all__');
      await page.getByRole('tab', { name: 'Deneme Karşılaştırma' }).click();
      assert.equal(await report.locator('svg[aria-label="Tarihe göre deneme puanı"] .trend-dot').count(), 3);
      await report.locator('.chart-panel').first().screenshot({ path: path.join(folder, 'trend-' + width + '.png') });
      if (width === 1440) {
        const pending = page.waitForEvent('download');
        await page.locator('#downloadPdfBtn').click();
        await (await pending).saveAs(path.join(folder, 'comparison.pdf'));

        const exportPageCount = await page.evaluate(() => reportExportTargets().length);
        assert.ok(exportPageCount > 1, 'a long comparison should be divided into shareable pages');
        await page.evaluate(() => {
          Object.defineProperty(navigator, 'canShare', {
            configurable: true,
            value: ({ files }) => files?.length === 1 && files[0].type === 'application/pdf'
          });
          Object.defineProperty(navigator, 'share', {
            configurable: true,
            value: async ({ files }) => {
              const file = files[0];
              const bytes = new Uint8Array(await file.arrayBuffer());
              window.__agendaShareProbe = {
                fileName: file.name,
                type: file.type,
                size: file.size,
                header: new TextDecoder().decode(bytes.slice(0, 5))
              };
            }
          });
        });
        await page.locator('#shareWhatsappBtn').click();
        await page.waitForFunction(() => Boolean(window.__agendaShareProbe));
        const shared = await page.evaluate(() => window.__agendaShareProbe);
        assert.equal(shared.type, 'application/pdf');
        assert.equal(shared.header, '%PDF-');
        assert.ok(shared.size > 10000, 'the shared PDF contains the rendered report pages');
        assert.match(shared.fileName, /\.pdf$/);
      }
      await page.locator('#reportSubjectDetails').uncheck();
      assert.equal(await report.locator('.subject-matrix').count(), 0);
      await page.getByRole('tab', { name: 'Sıralama' }).click();
      await page.locator('#rankingExam').selectOption('__trial_average__');
      assert.equal(await page.locator('#rankingScope').isVisible(), false);
      assert.equal(await report.locator('.trial-ranking-table tbody tr').count(), 2);
      assert.ok(await report.locator('.trial-ranking-table').evaluate(table => table.scrollWidth <= table.parentElement.clientWidth + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await report.screenshot({ path: path.join(folder, 'ranking-' + width + '.png') });
      if (width === 1440) {
        const pending = page.waitForEvent('download');
        await page.locator('#downloadPdfBtn').click();
        await (await pending).saveAs(path.join(folder, 'ranking.pdf'));
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log(folder);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
