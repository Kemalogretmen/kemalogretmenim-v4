// Local mocked network only. Exercises the actual page bootstrap and refresh
// without any Supabase account, production traffic, or private pupil data.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright'),root=process.cwd(),origin='http://127.0.0.1:8768',token='11111111-1111-4111-8111-111111111111';
const data={name:'Örnek veli sınıfı',theme:'reef',viewScope:'child',settings:{names:true,points:true,motion:true},students:[{id:'my-child',name:'Ada',species:'clown',mood:'happy',points:15,appearance:{scale:1}}],selfEdit:{allowed:false}};
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});try{
 for(const mode of ['network','slow','timeout','closed','refresh','offline']){
  const context=await browser.newContext({viewport:{width:390,height:844}});let calls=0,held,phase='open';const errors=[],rpc=[];
  await context.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.pathname.endsWith('/rpc/aquarium_view_checkpoint'))return r.fulfill({status:404,contentType:'application/json',body:JSON.stringify({code:'PGRST202'})});
   if(url.pathname.endsWith('/rpc/view_aquarium_child')){
    rpc.push(url.pathname);calls++;
    if(mode==='network'&&calls===1)return r.abort('failed');
    if(['slow','timeout'].includes(mode)&&calls===1){held=r;return;}
    if(mode==='closed'&&calls===1)return r.fulfill({contentType:'application/json',body:'null'});
    if(mode==='refresh'&&phase==='fail')return r.fulfill({status:503,contentType:'application/json',body:'{}'});
    return r.fulfill({contentType:'application/json',body:JSON.stringify(data)});
   }
   if(url.origin!==origin)return r.abort();
   if(r.request().method()!=='GET')throw Error('Unexpected mutation '+url.pathname);
   const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))return r.abort();
   try{return r.fulfill({body:await fs.readFile(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream'});}catch(_){return r.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.install();await page.goto(origin+'/ogretmen/akvaryum.html?cocuk='+token,{waitUntil:'domcontentloaded'});
  if(mode==='slow'){
   await page.waitForFunction(()=>document.querySelector('#accessMessage').textContent.includes('kontrol ediliyor'));
   await page.clock.fastForward(9000);assert.equal(calls,1);assert.equal(await page.locator('#accessRetry').isVisible(),false);
   await held.fulfill({contentType:'application/json',body:JSON.stringify(data)});
  }
  if(mode==='timeout')await page.clock.fastForward(15001);
  if(['network','timeout'].includes(mode)){
   await page.locator('#accessRetry:visible').waitFor();assert(!/signal|aborted/i.test(await page.locator('#accessMessage').textContent()));
   await page.clock.fastForward(1501);
  }
  if(mode==='closed'){
   await page.locator('#accessRetry:visible').waitFor();await page.clock.fastForward(120000);assert.equal(calls,1);assert.equal(await page.locator('.fish').count(),0);
   await page.locator('#accessRetry').dispatchEvent('click');
  }
  await page.locator('.fish.parent-child').waitFor();assert.equal(await page.locator('#accessGate').isVisible(),false);
  if(mode==='refresh'){
   phase='fail';await page.clock.fastForward(3001);await page.locator('#accessRetry:visible').waitFor();assert.equal(await page.locator('.fish').count(),0,'failed access checks immediately hide all pupil information');
   const n=calls;await page.clock.fastForward(3000);assert.equal(calls,n,'failed polls back off');phase='open';await page.evaluate(()=>window.dispatchEvent(new Event('online')));await page.locator('.fish.parent-child').waitFor();
  }
  if(mode==='offline'){
   const n=calls;await context.setOffline(true);await page.clock.fastForward(3001);await page.locator('#accessRetry:visible').waitFor();assert.equal(calls,n,'known offline devices do not query the database');assert.equal(await page.locator('.fish').count(),0);
   await context.setOffline(false);await page.locator('.fish.parent-child').waitFor();
  }
  assert(rpc.every(x=>x.endsWith('/view_aquarium_child')));assert.deepEqual(errors,[]);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('PASS '+mode+': recovery without reload/login, safe access gate, no mutation requests or script errors');
  await context.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
