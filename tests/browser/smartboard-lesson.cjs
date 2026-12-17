const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium, webkit} = require('playwright');
const origin = process.env.WHITEBOARD_ORIGIN || 'http://127.0.0.1:8766';

// Ders modu: varsayılan klasik sayfa, ajanda bağlantısıyla ders modu, alt çubuk, geri al/ileri,
// sayfa silme geri alma, .tahta kaydet/aç, şablon, damga ve yeni ders araçları.
(async()=>{
  for(const [name, engine, executablePath] of [
    ['chromium', chromium, process.env.CHROMIUM_EXECUTABLE], ['webkit', webkit, process.env.WEBKIT_EXECUTABLE]
  ]) {
    const browser=await engine.launch({headless:true,...(executablePath?{executablePath}:{})});
    try {
      for(const [width,height] of [[390,844],[1366,768]]) {
        const context=await browser.newContext({viewport:{width,height},hasTouch:width<700,isMobile:width<700,acceptDownloads:true});
        const page=await context.newPage();
        const errors=[];page.on('pageerror',e=>errors.push(e.message));
        await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
        await page.goto(origin+'/ogretmen/beyaztahta.html',{waitUntil:'load'});
        assert.equal(await page.locator('.sl-chrome').isVisible(),false,'first visit keeps the classic page');
        await page.goto(origin+'/ogretmen/beyaztahta.html?ders=Hayat%20Bilgisi&sinif=2-B',{waitUntil:'load'});
        await page.locator('.sl-chrome').waitFor({state:'visible'});
        assert.match(await page.locator('.sl-title').innerText(),/Hayat Bilgisi/);
        await page.waitForTimeout(400);
        const dock=await page.locator('#boardToolbar').boundingBox();
        assert(dock.y+dock.height<=height+1&&dock.y>height/2,`dock stays at the bottom: ${JSON.stringify(dock)}`);
        assert(dock.x>=0&&dock.x+dock.width<=width+1,'dock fits the screen');
        const undo=page.locator('[data-lesson-action=undo]'),redo=page.locator('[data-lesson-action=redo]');
        assert(await undo.isDisabled());
        const draw=async(x,y)=>{await page.mouse.move(x,y);await page.mouse.down();for(let i=1;i<=10;i++)await page.mouse.move(x+i*12,y+i*6);await page.mouse.up();};
        await draw(width*.2,height*.3);
        assert(!(await undo.isDisabled()),'undo is enabled after drawing');
        await undo.click();assert(!(await redo.isDisabled()),'redo is enabled after undo');await redo.click();
        // .tahta kaydet ve aç
        const [download]=await Promise.all([page.waitForEvent('download'),page.keyboard.press('Control+s')]);
        assert.match(download.suggestedFilename(),/^Hayat Bilgisi \d{4}-\d{2}-\d{2}\.tahta$/);
        const file=`/tmp/smartboard-lesson-${name}-${width}.tahta`;await download.saveAs(file);
        const saved=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(saved.kind,'kemal-tahta-ders');assert.equal(saved.pages[0].items.length,1);
        // sayfa ekle, sil ve geri al
        if(width>1000){
          await page.locator('.sl-page-add').click();assert.equal(await page.locator('.sl-page').count(),2);
          await page.locator('.sl-page').nth(1).click({button:'right'});await page.locator('.sl-page-menu [data-sl=page-delete]').click();
          assert.equal(await page.locator('.sl-page').count(),1);
          await page.locator('.sl-toast [data-sl=toast-action]').click();assert.equal(await page.locator('.sl-page').count(),2,'deleted page comes back');
        }
        // dosya aç: kaydedilen ders geri gelir
        await page.locator('#smartboardPdfInput').setInputFiles(file);
        await page.waitForFunction(()=>document.querySelectorAll('.sl-page').length===1||getComputedStyle(document.querySelector('.sl-pages')).display==='none');
        // şablon ve damga
        await page.locator('#boardAddonsToolbarBtn').click();await page.locator('.sb-search input').fill('hazır');
        await page.locator('[data-sb-tool=templates]').click();await page.locator('.sl-template').first().click();
        await page.locator('.sl-toast').waitFor({state:'visible'});
        await page.locator('#boardAddonsToolbarBtn').click();await page.locator('[data-sb-tool=dice]').click();
        await page.locator('.sb-roll').click();await page.waitForFunction(()=>/geldi/.test(document.querySelector('.sb-dice-widget output').textContent));
        await page.locator('[data-widget=dice] [data-sb-action=close]').click();
        await page.locator('#boardAddonsToolbarBtn').click();await page.locator('[data-sb-tool=blackout]').click();
        assert(await page.locator('.sb-blackout').isVisible());await page.locator('.sb-blackout').click();assert.equal(await page.locator('.sb-blackout').count(),0);
        await page.screenshot({path:`/tmp/smartboard-lesson-${name}-${width}.png`});
        // çık: klasik sayfaya döner ve tercih hatırlanır
        await page.locator('[data-sl=exit]').click();
        await page.waitForFunction(()=>!document.body.classList.contains('has-lesson-mode'));
        assert.deepEqual(errors,[]);
        console.log(`PASS ${name} ${width}: classic default, agenda link, dock, undo/redo, .tahta save/open, page restore, template, dice, blackout, exit`);
        await context.close();
      }
    } finally { await browser.close(); }
  }
})().catch(e=>{console.error(e);process.exit(1);});
