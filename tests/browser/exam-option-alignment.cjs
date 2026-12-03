const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const root = path.resolve(__dirname, '../..');
const origin = 'http://exam.test';
const fixtures = [
  { width: 1868, height: 1128 },
  { width: 700, height: 1400 },
  { width: 1600, height: 450 }
];
const positions = { A: { x: .58, y: .22 }, B: { x: .58, y: .32 }, C: { x: .58, y: .42 } };
const exam = { id: 'alignment', title: 'Şık konum kontrolü', subject: 'Türkçe', grade: 2, optionCount: 3, questionCount: 3, duration: 0 };
const questionRows = fixtures.map((fixture, order) => ({ id: 'q' + order, order, examId: exam.id, correctAnswer: 'A', imageUrl: origin + '/question-' + order + '.svg' }));
let savedQuestions = [];
const auth = `const getAuth=()=>({}),onAuthStateChanged=()=>{};`;
const database = () => `const app={},db={},collection=(_db,table)=>table,doc=(_db,table,id)=>({table,id}),query=()=>{},where=()=>{},orderBy=()=>{},
  getDoc=async()=>({exists:()=>true,id:'alignment',data:()=>(${JSON.stringify(exam)})}),
  getDocs=async()=>({docs:${JSON.stringify(savedQuestions)}.map(row=>({id:row.id,data:()=>row}))}),serverTimestamp=()=>null,addDoc=async()=>({id:'example-result'});`;
function html(file, appendix = '') {
  return fs.readFileSync(path.join(root, file), 'utf8').replace(/<script type="module">([\s\S]*?)<\/script>/, (_, code) =>
    '<script type="module">' + database() + auth + code.replace(/^import[\s\S]*?from\s+"[^"]+";\s*/gm, '') + appendix + '</script>');
}
function adminHtml() {
  return html('sinav_sitesi/admin.html', `
    authReady=true;currentUser={uid:'admin'};currentUserIsAdmin=true;currentAdminAccessProfile={isOwner:true};
    A.page='create';A.step=3;A.grade=2;A.grades=[2];A.subject='Türkçe';A.examName='Konum testi';A.optionCount=3;
    A.questions=${JSON.stringify(questionRows)}.map(row=>({...row,img:row.imageUrl,ans:'A'}));render();
  `);
}
function image(index) {
  const { width, height } = fixtures[index];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="white"/><rect x="${width * .03}" y="${height * .03}" width="${width * .44}" height="${height * .88}" rx="18" fill="#dbeafe"/>
    <text x="${width * .06}" y="${height * .1}" font-size="${width * .02}">Ortak okuma metni</text>
    ${Object.entries(positions).map(([letter, point]) => `<text x="${point.x * width}" y="${point.y * height}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="${Math.min(width, height) * .032}">${letter})</text>`).join('')}
  </svg>`;
}
async function frames(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function assertAlignment(page, phase, expectedPositions) {
  const measurements = await page.evaluate(positions => {
    const image = document.getElementById('qImg');
    const rect = image.getBoundingClientRect();
    const scale = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
    const left = rect.left + (rect.width - width) / 2, top = rect.top + (rect.height - height) / 2;
    const overlay = document.getElementById('examOptionOverlay').getBoundingClientRect();
    return { image: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      overlay: { left: overlay.left, top: overlay.top, width: overlay.width, height: overlay.height },
      points: Object.entries(positions).map(([letter, point]) => {
        const target = document.querySelector(`[data-image-answer="${letter}"]`).getBoundingClientRect();
        const expected = { x: left + point.x * width, y: top + point.y * height };
        return { letter, expected, x: target.left + target.width / 2, y: target.top + target.height / 2 };
      }) };
  }, expectedPositions);
  for (const point of measurements.points) {
    assert.ok(Math.abs(point.x - point.expected.x) < 1.5 && Math.abs(point.y - point.expected.y) < 1.5,
      phase + ' ' + JSON.stringify(measurements));
  }
}
async function run(engine, name) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(7000);
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/sinav_sitesi/admin.html') return route.fulfill({ body: adminHtml(), contentType: 'text/html; charset=utf-8' });
      if (url.pathname === '/sinav_sitesi/sinav.html') return route.fulfill({ body: html('sinav_sitesi/sinav.html'), contentType: 'text/html; charset=utf-8' });
      if (/^\/question-\d\.svg$/.test(url.pathname)) return route.fulfill({ body: image(Number(url.pathname.match(/\d/)[0])), contentType: 'image/svg+xml' });
      if (['/js/admin-auth.js', '/js/admin-shell.js', '/js/site-data.js', '/js/site-adsense.js', '/js/site-release-notes.js'].includes(url.pathname)) return route.fulfill({ body: '', contentType: 'application/javascript' });
      if (url.pathname === '/js/user-auth.js') return route.fulfill({ body: `window.kemalUserAuth={ready:async()=>{},getState:()=>({user:{id:'student'},profile:{role:'student'}})};`, contentType: 'application/javascript' });
      const file = path.join(root, url.pathname.slice(1));
      if (file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
      return route.abort();
    });
    await page.addInitScript(() => {
      sessionStorage.setItem('sinav_examId', 'alignment');
      sessionStorage.setItem('sinav_student', JSON.stringify({ firstName: 'Örnek', lastName: 'Öğrenci', grade: 2, sube: 'A', accountUid: 'student' }));
      window.Chart = class { destroy() {} };
    });
    await page.goto(origin + '/sinav_sitesi/admin.html');
    const actualPositions = [], clickedPositions = [];
    for (let i = 0; i < fixtures.length; i++) {
      await page.getByRole('button', { name: 'Şık konumları', exact: true }).nth(i).click();
      const dialog = page.getByRole('dialog', { name: 'Şık konumları', exact: true });
      const img = dialog.locator('.exam-layout-stage img');
      await img.evaluate(image => image.decode());
      await img.evaluate(image => image.addEventListener('pointerdown', event => {
        const rect = image.getBoundingClientRect();
        window.alignmentClick = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
      }));
      await dialog.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
      const geometry = await img.evaluate(image => {
        const box = element => { const r = element.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
        return { image: box(image), stage: box(image.parentElement) };
      });
      if (process.env.EXAM_ALIGNMENT_DEBUG) console.log(name, i, geometry);
      const clicked = {};
      for (const [letter, point] of Object.entries(positions)) {
        await dialog.getByRole('button', { name: new RegExp('^' + letter + ' şıkkı,') }).click();
        const rect = await img.boundingBox();
        await page.mouse.click(rect.x + point.x * rect.width, rect.y + point.y * rect.height);
        // WebKit rounds native pointer coordinates to whole CSS pixels.
        clicked[letter] = await page.evaluate(() => window.alignmentClick);
        assert.ok(Math.abs(clicked[letter].x - point.x) * rect.width < 1.1);
        assert.ok(Math.abs(clicked[letter].y - point.y) * rect.height < 1.1);
      }
      clickedPositions.push(clicked);
      for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 600 }]) {
        await page.setViewportSize(viewport);
        await frames(page);
        const offsets = await dialog.evaluate((dialog, clicked) => {
          const image = dialog.querySelector('.exam-layout-stage img').getBoundingClientRect();
          return Object.entries(clicked).map(([letter, point]) => {
            const marker = dialog.querySelector(`[aria-label^="${letter} işaretçisi"]`).getBoundingClientRect();
            return { x: marker.left + marker.width / 2 - image.left - point.x * image.width,
              y: marker.top + marker.height / 2 - image.top - point.y * image.height };
          });
        }, clicked);
        assert.ok(offsets.every(point => Math.abs(point.x) < 1 && Math.abs(point.y) < 1), 'Admin preview must track the image after resizing ' + JSON.stringify(offsets));
      }
      await dialog.getByRole('button', { name: 'Konumları kaydet' }).click();
      actualPositions.push(await page.evaluate(i => A.questions[i].optionPositions, i));
    }
    actualPositions.forEach((points, index) => Object.keys(positions).forEach(letter => {
      assert.ok(Math.abs(points[letter].x - clickedPositions[index][letter].x) < .0001 && Math.abs(points[letter].y - clickedPositions[index][letter].y) < .0001,
        'Admin must save positions relative to the image ' + JSON.stringify(points));
    }));
    savedQuestions = questionRows.map((row, i) => ({ ...row, optionPositions: actualPositions[i] }));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(origin + '/sinav_sitesi/sinav.html');
    try { await page.getByRole('button', { name: /BAŞLAT/ }).click(); }
    catch (error) { console.error(errors, await page.locator('#screenLoad').textContent()); throw error; }
    for (let i = 0; i < fixtures.length; i++) {
      await page.evaluate(i => window.goQ(i), i);
      await page.waitForFunction(index => document.getElementById('qImg')?.currentSrc.endsWith('question-' + index + '.svg') && document.getElementById('stageWorkspace').getAttribute('aria-busy') === 'false', i);
      await frames(page);
      await assertAlignment(page, name + ' image ' + i, clickedPositions[i]);
      await page.evaluate(() => window.pickAns('B'));
      await page.locator('#mediaStage').screenshot({ path: '/tmp/exam-option-alignment-' + name + '-' + i + '.png', animations: 'disabled' });
      for (const zoom of [50, 125, 180, 100]) {
        await page.evaluate(zoom => window.setQuestionZoom(zoom), zoom);
        await frames(page);
        await assertAlignment(page, name + ' image ' + i + ' zoom ' + zoom, clickedPositions[i]);
      }
    }
    await page.evaluate(() => window.goQ(0));
    for (const viewport of [{ width: 390, height: 844 }, { width: 667, height: 375 }, { width: 768, height: 1024 }, { width: 1280, height: 600 }]) {
      await page.setViewportSize(viewport);
      await frames(page);
      await assertAlignment(page, name + ' viewport ' + JSON.stringify(viewport), clickedPositions[0]);
    }
    await page.locator('#examFullscreenButton').click();
    await frames(page);
    await assertAlignment(page, name + ' fullscreen', clickedPositions[0]);
    assert.deepEqual(errors, []);
    console.log('PASS', name, 'admin save → exam placement, three image shapes, zoom, resize, fullscreen');
  } finally { await browser.close(); }
}
(async () => { await run(chromium, 'Chromium'); await run(webkit, 'WebKit'); })().catch(error => { console.error(error); process.exitCode = 1; });
