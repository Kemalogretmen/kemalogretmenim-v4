// Local demo, isolated browser; remote requests blocked, no account writes.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright'),root=process.cwd(),origin='http://127.0.0.1:8768';
const kinds=['blobfish','cloudlet','captainotter','coralchef','pearljelly'];
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});try{
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<700,isMobile:width<700});
  await context.route('**/*',async r=>{const url=new URL(r.request().url());if(url.origin!==origin)return r.abort();
   const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))return r.abort();
   try{return r.fulfill({body:await fs.readFile(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream'});}catch(_){return r.fulfill({status:404,body:''});}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();
  await page.goto(origin+'/ogretmen/akvaryum.html?demo=1&yeniler=2');await page.locator('.fish[data-species="blobfish"]').waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('.fish-body-image')].every(i=>i.complete&&i.naturalWidth));await page.clock.runFor(300);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'tmp/reef-preview-20261207/akvaryum-'+width+'.png'});
  for(const id of kinds){
   const fish=page.locator('.fish[data-species="'+id+'"]');assert.equal(await fish.count(),1);assert(await fish.evaluate(f=>f.classList.contains('has-expressive-surface')));
   const canvas=fish.locator('.expressive-surface'),a=await canvas.evaluate(c=>c.toDataURL());await page.clock.runFor(300);const b=await canvas.evaluate(c=>c.toDataURL());assert.notEqual(a,b,id+' has normal swimming movement');
   await fish.dispatchEvent('click');await page.locator('.behavior-choice').first().click();await page.clock.runFor(1250);
   assert(await fish.evaluate(f=>f.classList.contains('is-rewarding')));
   assert(await fish.locator('.expressive-effects').evaluate(c=>c.classList.contains('visible')&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)));
   await fish.screenshot({path:'tmp/reef-preview-20261207/'+id+'-'+width+'.png'});
   await page.clock.runFor(6000);assert.equal(await fish.evaluate(f=>f.classList.contains('is-rewarding')),false);
  }
  assert.deepEqual(errors,[]);console.log('PASS '+width+': five new creatures, loaded alpha assets, animated whole bodies, transient rewards and no overflow/script errors');await context.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
