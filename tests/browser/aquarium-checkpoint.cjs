// Local checkpoint protocol with privacy, immediate changes and revocation.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{chromium}=require('playwright');
const root=process.cwd(),origin='http://127.0.0.1:8768',token='11111111-1111-4111-8111-111111111111';
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});try{
 const context=await browser.newContext({viewport:{width:390,height:844}});let version='v1-one',enabled=true,points=15,checks=0,full=0,newsChecks=0,lastBody;const errors=[];
 const data=()=>({name:'Sınıf',viewScope:'class',settings:{names:true,points:true,motion:true},students:[{id:'my-child',name:'Ada',species:'clown',mood:'happy',points,appearance:{scale:1}},{id:'peer',name:'Ece',species:'betta',mood:'happy',points:null,appearance:{scale:1}}],selfEdit:{allowed:false}});
 await context.route('**/*',async r=>{const url=new URL(r.request().url());
  if(url.pathname.endsWith('/rpc/aquarium_view_checkpoint')){checks++;lastBody=r.request().postDataJSON();assert.equal(lastBody.p_token,token);assert.equal(lastBody.p_child,true);let response=null;if(enabled){const unchanged=lastBody.p_version===version;response=unchanged?{version,unchanged:true}:{version,unchanged:false,data:data()};if(!unchanged)full++;}return r.fulfill({contentType:'application/json',body:JSON.stringify(response)});}
  if(url.pathname.endsWith('/rpc/view_aquarium_child_newspaper')){newsChecks++;return r.fulfill({contentType:'application/json',body:JSON.stringify({available:false,publishedWeeks:[]})});}
  if(url.pathname.includes('/rpc/'))throw Error('Unexpected heavy RPC '+url.pathname);
  if(url.origin!==origin)return r.abort();const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))return r.abort();
  try{return r.fulfill({body:await fs.readFile(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream'});}catch(_){return r.fulfill({status:404,body:''});}
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.install();await page.goto(origin+'/ogretmen/akvaryum.html?cocuk='+token,{waitUntil:'domcontentloaded'});await page.locator('.fish.parent-child').waitFor();assert.equal(full,1);
 for(let i=0;i<20;i++){const before=checks;await page.clock.fastForward(3001);await page.waitForFunction(()=>!document.body.classList.contains('access-pending'));await page.waitForTimeout(15);assert.equal(checks,before+1);}
 assert.ok(newsChecks<=3,'closed newspaper does not rebuild a report every fifteen seconds');assert.equal(full,1,'twenty unchanged checks do not rebuild the projection');assert.equal(await page.locator('.fish:not(.parent-child) .fish-points:not([hidden])').count(),0);
 version='v1-two';points=20;await page.clock.fastForward(3001);await page.waitForFunction(()=>document.querySelector('.parent-child .fish-points').textContent==='★ 20');assert.equal(full,2);
 enabled=false;await page.clock.fastForward(3001);await page.locator('#accessRetry:visible').waitFor();assert.equal(await page.locator('.fish').count(),0);const stopped=checks;await page.clock.fastForward(60000);assert.equal(checks,stopped,'revoked codes stop background polling');
 enabled=true;version='v1-three';await page.locator('#accessRetry').dispatchEvent('click');await page.locator('.fish.parent-child').waitFor();assert.equal(lastBody.p_version,null);assert.equal(full,3);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({checks,full,newsChecks,points,privacy:true,revocation:true,recovery:true,errors}));await context.close();
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
