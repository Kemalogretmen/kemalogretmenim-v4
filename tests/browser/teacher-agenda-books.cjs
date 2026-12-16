const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const origin = 'http://agenda.test';
const screenshots = fs.mkdtempSync(path.join(os.tmpdir(), 'agenda-books-'));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
  try {
    for (const width of [1440, 390, 320]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, timezoneId: 'Europe/Istanbul', hasTouch: width < 1000 });
      page.setDefaultTimeout(6500);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('dialog', dialog => dialog.accept());
      await page.clock.setFixedTime(new Date('2026-12-07T12:35:00+03:00'));
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        if (url.pathname === '/.netlify/functions/agenda-weather') return route.fulfill({json:{temperature:9.4,symbol:'partlycloudy_day'}});
        if (/^\/js\/(site|site-data|user-auth)\.js$/.test(url.pathname)) return route.fulfill({body:'',contentType:'application/javascript'});
        const file = path.resolve(root, '.' + url.pathname);
        return file.startsWith(root + path.sep) && fs.statSync(file, {throwIfNoEntry:false})?.isFile()
          ? route.fulfill({path:file}) : route.fulfill({status:404});
      });
      await page.addInitScript(() => {
        if (window.top !== window) return;
        const key = 'kemalOgretmenAjandasi.v1';
        const teacher = {user:{id:'teacher'}, profile:{role:'teacher',active:true}};
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
          classes:[{id:'c1',name:'2-B'}],activeClassId:'c1',students:[
            {id:'s1',classId:'c1',schoolNo:'1',firstName:'Ada',lastName:'Örnek'},
            {id:'s2',classId:'c1',schoolNo:'2',firstName:'Efe',lastName:'Deniz'},
            {id:'s3',classId:'c1',schoolNo:'3',firstName:'Mina',lastName:'Yıldız'}
          ],
          exams:[{id:'academic1',classId:'c1',name:'Genel Deneme',type:'Deneme',category:'general',date:'2026-12-01',subjects:['TÜRKÇE'],results:{s1:{subjects:{TÜRKÇE:{d:4,y:6,b:0,net:4,percent:40}},total:{d:4,y:6,b:0,net:4,percent:40}}}}],
          calendarEvents:[{id:'cal',classId:'c1',date:'2026-12-07',time:'14:00',type:'note',title:'Kütüphane ziyareti',note:'Okuma defterleri.'}]
        }));
        localStorage.setItem(key+'.owner','teacher');
        window.shared = [];
        const client = {
          from() {
            let payload;
            const query = {select:()=>query,eq:()=>query,insert:p=>{payload=p;return query;},update:p=>{payload=p;return query;},
              maybeSingle:async()=>({data:{agenda_state:payload?.agenda_state || JSON.parse(localStorage.getItem(key)),updated_at:'r1',lesson_planner_state:null}})};
            return query;
          },
          rpc:async(name,args)=>{
            if(name==='agenda_family_publish'){window.shared.push(args);return {data:{published:1,recipients:1}};}
            return {data:{links:[{id:'mother',student_id:'s1',status:'active',allowed:true,relationship:'mother',parent_name:'Veli 1'},
              {id:'father',student_id:'s1',status:'active',allowed:true,relationship:'father',parent_name:'Veli 2'}],reports:[]}};
          }
        };
        window.kemalUserAuth = {ready:async()=>teacher,refresh:async()=>teacher,getState:()=>teacher,getClient:()=>client};
      });
      await page.goto(origin + '/ogretmen-ajandasi/index.html');
      await page.waitForFunction(() => cloudSync.ready && agendaAccess.started);
      assert.match(await page.locator('#agendaDayNote').innerText(), /14:00.*Kütüphane ziyareti.*Okuma defterleri/);
      assert.equal(await page.locator('#agendaMorningTime').innerText(),'12:35');
      await page.locator('#agendaWeatherCity').selectOption('Ankara');
      await page.getByText('9 °C · Parçalı bulutlu',{exact:true}).waitFor();
      assert.ok(await page.locator('.agenda-shortcuts button').evaluateAll(buttons => buttons.every(button => button.scrollWidth <= button.clientWidth + 1)));
      const menu = page.locator('#agendaMenuToggle');
      if (width >= 1021) {
        await page.locator('#agendaSidebar').hover();
        assert.equal(await menu.getAttribute('aria-expanded'),'true');
        await page.locator('#agendaMenuPin').click();
        await page.reload();
        await page.waitForFunction(() => cloudSync.ready);
        assert.equal(await page.locator('#agendaMenuPin').getAttribute('aria-pressed'),'true');
      } else {
        await menu.click();
        assert.equal(await menu.getAttribute('aria-expanded'),'true');
        await page.locator('#agendaMenuClose').click();
        assert.equal(await menu.getAttribute('aria-expanded'),'false');
      }
      await page.screenshot({path:path.join(screenshots,`today-${width}.png`)});
      await page.locator('#agendaBooksShortcut').click();
      const addBulk = async (title,date,marks,include) => {
        await page.locator('#addBookAssessment').click();
        await page.locator('#bookAssessmentName').fill(title);
        await page.locator('#bookAssessmentDate').fill(date);
        await page.locator('#bookAssessmentQuestions').fill('10');
        for (const [id,d,y] of Object.entries(marks)) {
          const row = page.locator(`[data-book-bulk-student="${id}"]`);
          await row.locator('[data-book-count="correct"]').fill(String(d));
          await row.locator('[data-book-count="wrong"]').fill(String(y));
        }
        assert.match(await page.locator('#bookAssessmentPreview').innerText(),/öğrenci için sonuç hazır/);
        if(include) await page.locator('#bookAssessmentInclude').check();
        await page.locator('#bookAssessmentDialog button[type="submit"]').click();
        await page.locator('#bookAssessmentDialog').waitFor({state:'hidden'});
      };
      const addSingle = async (title,date,d,y,include) => {
        await page.locator('#addBookAssessment').click();
        await page.locator('[data-book-mode="single"]').click();
        await page.locator('#bookAssessmentName').fill(title);
        await page.locator('#bookAssessmentDate').fill(date);
        await page.locator('#bookAssessmentQuestions').fill('10');
        await page.locator('#bookAssessmentStudent').selectOption('s1');
        await page.locator('#bookAssessmentCorrect').fill(String(d));
        await page.locator('#bookAssessmentWrong').fill(String(y));
        if(include) await page.locator('#bookAssessmentInclude').check();
        await page.locator('#bookAssessmentDialog button[type="submit"]').click();
        await page.locator('#bookAssessmentDialog').waitFor({state:'hidden'});
      };
      await addBulk('Küçük Bulut','2026-12-01',{s1:[4,5],s2:[7,2]},true);
      await addBulk('Uzak Bahçe','2026-12-07',{s1:[8,1],s2:[8,1],s3:[4,6]},true);
      await addSingle('Karne Dışı','2026-12-07',0,0,false);
      assert.equal(await page.locator('#bookAssessmentHistory [data-book-point]').count(),5);
      assert.match(await page.locator('#bookAssessmentHistory .exam-row').filter({hasText:'Uzak Bahçe'}).innerText(),/Sınıf ort\. %66,7 · Sıra 1\/3/);
      const first = page.locator('#bookAssessmentHistory .exam-row').filter({hasText:'Uzak Bahçe'});
      await first.getByRole('button',{name:'Veliyle Paylaş'}).click();
      await page.locator('[data-family-publish]').waitFor();
      const checked = await page.locator('[data-family-exam]:checked').evaluateAll(items=>items.map(item=>item.parentElement.textContent));
      assert.equal(checked.length,1);
      assert.match(checked[0],/Kitap · Uzak Bahçe/);
      await page.locator('[data-family-recipient][value="father"]').uncheck();
      await page.locator('[data-family-publish]').click();
      await page.waitForFunction(()=>window.shared.length===1);
      const payload = await page.evaluate(()=>window.shared[0]);
      assert.deepEqual(payload.p_link_ids,['mother']);
      assert.deepEqual(payload.p_student_ids,['s1']);
      await page.locator('[data-family-close]').click();
      if (width < 1021) await menu.click();
      await page.locator('.nav [data-view="reportsView"]').click();
      await page.locator('#reportType').selectOption('academic');
      await page.locator('#reportBookMode').selectOption('combined');
      assert.match(await page.locator('.book-report-parent').innerText(), /%40,0.*%80,0/);
      assert.match(await page.locator('.book-report-parent').innerText(), /Sınıf ortalaması %66,7; 1\/3/);
      assert.equal(await page.locator('#reportCard [data-book-section] [data-book-point]').count(),4);
      assert.doesNotMatch(await page.locator('#reportCard').innerText(),/Karne Dışı/);
      assert.equal(await page.locator('#reportExam option').filter({hasText:'Uzak Bahçe'}).count(),0);
      await page.locator('#reportBookMode').selectOption('books');
      assert.equal(await page.locator('#reportCard [data-book-section] [data-book-point]').count(),5);
      assert.match(await page.locator('#reportCard').innerText(),/OKUMA KURDU KARNESİ/);
      assert.equal(await page.locator('#reportCard .report-kpis').count(),0);
      if (width === 1440) {
        await page.evaluate(() => {
          window.sharedReportPayload = null;
          window.reportDownloadCount = 0;
          Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
          Object.defineProperty(navigator,'share',{configurable:true,value:async payload=>{window.sharedReportPayload={keys:Object.keys(payload),fileCount:payload.files?.length};}});
          HTMLAnchorElement.prototype.click = function(){ if(this.download) window.reportDownloadCount++; };
        });
        await page.locator('#shareWhatsappBtn').click();
        await page.waitForFunction(()=>window.sharedReportPayload);
        const share = await page.evaluate(()=>({payload:window.sharedReportPayload,downloads:window.reportDownloadCount}));
        assert.deepEqual(share.payload.keys,['files']);
        assert.equal(share.payload.fileCount,1);
        assert.equal(share.downloads,0);
      }
      await page.locator('#reportCard [data-book-section]').screenshot({path:path.join(screenshots,`books-${width}.png`)});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log(screenshots);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
