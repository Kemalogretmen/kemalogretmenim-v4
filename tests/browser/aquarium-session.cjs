// Uses the real bundled Supabase SDK and a disposable browser profile. All
// account endpoints are mocked; no production account/session is accessed.
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
const {chromium}=require('playwright');
const origin=process.env.AQUARIUM_ORIGIN||'http://127.0.0.1:8768';
const project='https://session-fixture.invalid',key='sb-session-fixture-auth-token';
const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'teacher@example.invalid',user_metadata:{},app_metadata:{provider:'email'},created_at:'2026-01-01T00:00:00Z'};
const profile={id:user.id,email:user.email,role:'teacher',approval_status:'active',active:true,full_name:'Test Öğretmen'};
const token=expires=>['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',Buffer.from(JSON.stringify({iss:project+'/auth/v1',sub:user.id,aud:'authenticated',role:'authenticated',exp:expires,iat:expires-3600})).toString('base64url'),'fixture'].join('.');
const session=expires=>({access_token:token(expires),refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,expires_at:expires,user});
(async()=>{
 const directory=await fs.mkdtemp('/private/tmp/kemal-aquarium-session-');let context;
 const requests=[],errors=[];
 async function open(){
  context=await chromium.launchPersistentContext(directory,{headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),userAgent:'Mozilla/5.0 SinifAkvaryumu/1.1.0 Android'});
  await context.route('**/*',async r=>{
   const url=new URL(r.request().url());
   if(url.origin===project){
    requests.push({path:url.pathname,query:url.search,method:r.request().method()});
    const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS','content-type':'application/json'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:200,headers,body:'{}'});
    if(url.pathname==='/rest/v1/user_profiles')return r.fulfill({status:200,headers,body:JSON.stringify(profile)});
    if(url.pathname==='/auth/v1/token')return r.fulfill({status:200,headers,body:JSON.stringify(session(Math.floor(Date.now()/1000)+3600))});
    if(url.pathname==='/auth/v1/logout')return r.fulfill({status:204,headers,body:''});
    throw new Error('Unexpected account request: '+url.pathname);
   }
   if(url.origin!==origin)return r.abort();
   if(url.pathname==='/tests/session-fixture')return r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><script>window.kemalSiteStore={getConfig:()=>({supabaseUrl:'+JSON.stringify(project)+',supabaseAnonKey:"fixture"})}</script><script src="/js/vendor/supabase-2.118.0.min.js"></script><script src="/js/user-auth.js"></script></head><body></body></html>'});
   if(url.pathname==='/gorseller/logo.png')return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated storage origin</title>'});
   if(['/js/vendor/supabase-2.118.0.min.js','/js/user-auth.js'].includes(url.pathname))return r.fulfill({contentType:'application/javascript',body:await fs.readFile('.'+url.pathname,'utf8')});
   return r.fulfill({status:404,body:''});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));return page;
 }
 async function check(page){
  await page.goto(origin+'/tests/session-fixture');
  await page.waitForFunction(()=>window.kemalUserAuth?.getState().ready);
  const result=await page.evaluate(()=>{const s=window.kemalUserAuth.getState();return {id:s.user?.id,error:s.error,approved:s.profile?.approval_status};});
  assert.deepEqual(result,{id:user.id,error:'',approved:'active'});
 }
 try{
  let page=await open();await page.goto(origin+'/gorseller/logo.png');
  await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key,value:JSON.stringify(session(Math.floor(Date.now()/1000)+3600))});
  await check(page);await page.reload();await page.waitForFunction(()=>window.kemalUserAuth?.getState().profile?.approval_status==='active');
  await context.close();context=null;
  page=await open();await check(page);
  assert.equal(requests.filter(r=>r.path.startsWith('/auth/')).length,0,'opening/reopening must not send login, logout or token calls for a valid saved session');
  assert.equal(requests.filter(r=>r.path==='/rest/v1/user_profiles').length,3,'one permission check per opening');
  await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key,value:JSON.stringify(session(Math.floor(Date.now()/1000)-120))});
  await context.close();context=null;page=await open();await check(page);
  assert.equal(requests.filter(r=>r.path==='/auth/v1/token').length,1,'an expired access token resumes with a single refresh, without a password');
  assert.equal(requests.filter(r=>r.query.includes('grant_type=password')).length,0);
  await page.evaluate(()=>window.kemalUserAuth.signOut());
  const logout=requests.filter(r=>r.path==='/auth/v1/logout');assert.equal(logout.length,1);assert.equal(logout[0].query,'?scope=local');
  await context.close();context=null;page=await open();await page.goto(origin+'/tests/session-fixture');await page.waitForFunction(()=>window.kemalUserAuth?.getState().ready);
  assert.equal(await page.evaluate(()=>window.kemalUserAuth.getState().user),null,'explicit logout survives reopening and never resurrects old tokens');
  assert.deepEqual(errors,[]);console.log('PASS: reload + full browser restart retain the session; no repeated login/logout; one expired-token refresh; explicit device-only logout persists.');
 }finally{await context?.close();await fs.rm(directory,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
