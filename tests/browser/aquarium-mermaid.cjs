// Local demo only: no login, account writes, or production requests.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin=process.env.AQUARIUM_ORIGIN||'http://127.0.0.1:8768';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<700,isMobile:width<700});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await page.clock.install();
   await page.goto(origin+'/ogretmen/akvaryum.html?demo=1&yeniler=1',{waitUntil:'load'});
   const mermaid=page.locator('.fish[data-species="mermaid"]'),piriltop=page.locator('.fish[data-species="piriltop"]');
   await mermaid.waitFor();assert.equal(await piriltop.count(),1);
   await page.waitForFunction(()=>[...document.querySelectorAll('.fish-body-image')].every(i=>i.complete&&i.naturalWidth));
   await page.clock.runFor(200);
   assert(await mermaid.evaluate(f=>f.classList.contains('has-expressive-surface')));
   await page.evaluate(()=>new Promise((resolve,reject)=>{const sheet=new Image();sheet.onload=resolve;sheet.onerror=reject;sheet.src='/assets/akvaryum/canlilar/pozlar/deniz-kizi.webp';}));
   await page.screenshot({path:'/private/tmp/akvaryum-masal-'+width+'.png'});
   await mermaid.dispatchEvent('click');
   await page.locator('.behavior-choice').first().click();
   await page.clock.runFor(1300);
   assert(await mermaid.evaluate(f=>f.classList.contains('is-rewarding')));
   const wave=await mermaid.locator('.expressive-surface').evaluate(c=>c.toDataURL());
   await mermaid.screenshot({path:'/private/tmp/deniz-kizi-selam-'+width+'.png'});
   await page.clock.runFor(2700);
   const kiss=await mermaid.locator('.expressive-surface').evaluate(c=>c.toDataURL());assert.notEqual(kiss,wave);
   assert(await mermaid.locator('.expressive-effects').evaluate(c=>c.classList.contains('visible')&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)));
   await mermaid.screenshot({path:'/private/tmp/deniz-kizi-opucuk-'+width+'.png'});
   await page.clock.runFor(2500);assert.equal(await mermaid.evaluate(f=>f.classList.contains('is-rewarding')),false);
   await piriltop.dispatchEvent('click');await page.locator('.behavior-choice').first().click();await page.clock.runFor(1200);
   assert(await piriltop.locator('.expressive-effects').evaluate(c=>c.classList.contains('visible')&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)));
   await piriltop.screenshot({path:'/private/tmp/piriltop-sevinc-'+width+'.png'});
   assert.deepEqual(errors,[]);console.log('PASS '+width+': natural swimming, viewer greeting, kiss hearts, Pırıltop sparkles, demo isolation, no script errors');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
