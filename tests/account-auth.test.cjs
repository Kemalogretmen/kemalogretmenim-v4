const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');
const tick=()=>new Promise(r=>setImmediate(r));
const teacher={id:'teacher-1',role:'teacher',approval_status:'active',active:true,email:'teacher@example.com',full_name:'Test Teacher'};
function authHarness({sdkMissing=false}={}) {
  const {window:dom,document}=parseHTML('<html><head></head><body></body></html>');
  const window={CustomEvent:dom.CustomEvent,addEventListener:dom.addEventListener.bind(dom),dispatchEvent:dom.dispatchEvent.bind(dom)};
  let session={user:{id:teacher.id,email:teacher.email,user_metadata:{role:'student'}}}, profile={...teacher}, error=null, callback, creates=0;
  const writes=[], timers=[], deadlines=new Map(), cancelled=new Set(), signouts=[];let timerId=0,subscriptions=0,reads=0,sessionReads=0,now=Date.now(),clientOptions;
  const client={auth:{getSession:async()=>{sessionReads++;return{data:{session},error:null};},async signOut(options){signouts.push(options);session=null;callback?.('SIGNED_OUT',null);return{error:null};},onAuthStateChange(fn){subscriptions++;callback=fn;return{data:{subscription:{}}};}},from(table){
    const query={select(){return this;},eq(){return this;},ilike(){return this;},upsert(value,options){writes.push({value,options});return this;},async maybeSingle(){
      if(table!=='admin_users')reads++;
      return table==='admin_users'?{data:null,error:null}:{data:profile,error};
    }};return query;
  }};
  const sdk={createClient(url,key,options){creates++;clientOptions=options;return client;}};if(!sdkMissing)window.supabase=sdk;
  window.kemalSiteStore={getConfig:()=>({supabaseUrl:'https://test.invalid',supabaseAnonKey:'key'})};
  window.setTimeout=(fn,delay=0)=>{const id=++timerId;if(delay===8000){deadlines.set(id,fn);return id;}const task=()=>{if(!cancelled.has(id)){cancelled.add(id);fn();}};task.delay=delay;timers.push(task);return id;}; window.clearTimeout=id=>{deadlines.delete(id);cancelled.add(id);};
  window.setInterval=()=>1;window.clearInterval=()=>{};
  const context={window,document,CustomEvent:window.CustomEvent,console,Date:class extends Date{static now(){return now;}},localStorage:{getItem:()=>null,setItem(){}},setTimeout:window.setTimeout,clearTimeout(){}};
  vm.runInNewContext(fs.readFileSync('js/user-auth.js','utf8'),context);
  return {api:window.kemalUserAuth,writes,timers,signouts,get reads(){return reads;},get sessionReads(){return sessionReads;},get clientOptions(){return clientOptions;},advance:ms=>now+=ms,setProfile:v=>profile=v,setError:v=>error=v,emit:(event,next)=>{session=next;callback(event,next);},runTimers:delay=>timers.filter(t=>t.delay===delay).forEach(t=>t()),client,getCreates:()=>creates,getSubscriptions:()=>subscriptions,installSdk:()=>{window.supabase=sdk;},document,expire:()=>{const entry=[...deadlines].at(-1);assert.ok(entry,'expected a live deadline');deadlines.delete(entry[0]);entry[1]();}};
}

test('profile lookup failures never recreate or overwrite a registered teacher',async()=>{
  const h=authHarness();await h.api.ready();
  h.setError({message:'temporary network failure'});
  await assert.rejects(h.api.refresh());
  assert.equal(h.writes.length,0);
  assert.equal(h.api.getProfile().role,'teacher');assert.equal(h.api.getProfile().approval_status,'active');
  assert.ok(h.api.getState().error);
  h.setError(null);await h.api.refresh();assert.equal(h.api.getState().error,'');assert.equal(h.getCreates(),1);
});

test('initial profile error is recoverable without redirect or profile mutation',async()=>{
  const h=authHarness();h.setError({message:'503'});await h.api.ready();
  assert.ok(h.api.getState().error);assert.equal(h.writes.length,0);
  assert.equal(h.api.getUser().id,teacher.id,'a temporary profile outage must not discard the stored auth session');
  h.setError(null);await h.api.retry();assert.equal(h.api.getProfile().role,'teacher');assert.equal(h.api.getState().error,'');
});

test('simultaneous account checks share one session/profile read and leave persistence enabled',async()=>{
 const h=authHarness();await h.api.ready();const sessions=h.sessionReads,profiles=h.reads;
 const work=Array.from({length:12},()=>h.api.refresh());assert.ok(work.every(p=>p===work[0]));await Promise.all(work);
 assert.equal(h.sessionReads,sessions+1);assert.equal(h.reads,profiles+1);
 assert.equal(h.clientOptions.auth.persistSession,true);assert.equal(h.clientOptions.auth.autoRefreshToken,true);assert.deepEqual(h.signouts,[]);
});
test('a temporary boot failure retries in the background with a strict three-attempt budget, then recovers without logging in',async()=>{
 const h=authHarness();h.setError({message:'503'});await h.api.ready();assert.equal(h.reads,1);
 for(const [i,delay] of [3000,10000,30000].entries()){h.runTimers(delay);await tick();assert.equal(h.reads,i+2);assert.ok(h.api.getState().error);}
 for(const delay of [3000,10000,30000])h.runTimers(delay);await tick();assert.equal(h.reads,4,'no endless request loop');assert.deepEqual(h.signouts,[]);
 h.setError(null);await h.api.retry();assert.equal(h.api.getUser().id,teacher.id);assert.equal(h.api.getState().error,'');assert.equal(h.getSubscriptions(),1);
});
test('a queued recovery succeeds without another password, and hidden pages do not spend requests',async()=>{
 const h=authHarness();h.setError({message:'503'});await h.api.ready();h.document.hidden=true;
 h.runTimers(3000);await tick();assert.equal(h.reads,1);
 h.document.hidden=false;h.document.dispatchEvent(new h.document.defaultView.Event('visibilitychange'));
 h.setError(null);h.runTimers(3000);await tick();assert.equal(h.api.getProfile().approval_status,'active');assert.equal(h.api.getState().error,'');assert.deepEqual(h.signouts,[]);
});
test('repeated focus/token events share a recent profile but still recheck changed or older account permissions',async()=>{
 const h=authHarness();await h.api.ready();const fresh={access_token:'fresh',user:{id:teacher.id,email:teacher.email}};
 for(let i=0;i<15;i++)h.emit(i%2?'SIGNED_IN':'TOKEN_REFRESHED',fresh);
 h.runTimers(0);await tick();assert.equal(h.reads,1);assert.equal(h.api.getState().session.access_token,'fresh');
 h.advance(61000);h.setProfile({...teacher,active:false});h.emit('TOKEN_REFRESHED',fresh);h.runTimers(0);await tick();assert.equal(h.reads,2);assert.equal(h.api.getProfile().active,false);
 h.setProfile({...teacher,active:true});h.emit('USER_UPDATED',fresh);h.runTimers(0);await tick();assert.equal(h.api.getProfile().active,true);
});
test('explicit sign-out revokes only this device and a late lookup cannot restore the user',async()=>{
 const h=authHarness();await h.api.ready();let finish;
 h.client.from=()=>({select(){return this;},eq(){return this;},maybeSingle:()=>new Promise(r=>finish=r)});
 const work=h.api.refresh();await tick();await h.api.signOut();assert.deepEqual(JSON.parse(JSON.stringify(h.signouts)),[{scope:'local'}]);
 finish({data:teacher});await work;assert.equal(h.api.getUser(),null);assert.equal(h.api.getProfile(),null);assert.equal(h.api.getState().session,null);
});

test('a refreshed Supabase token is retained immediately while the profile refresh is deferred',async()=>{
  const h=authHarness();await h.api.ready();
  const fresh={access_token:'fresh-token',user:{id:teacher.id,email:teacher.email,user_metadata:{role:'student'}}};
  h.emit('TOKEN_REFRESHED',fresh);
  assert.equal(h.api.getState().session.access_token,'fresh-token');
  h.runTimers(0);await tick();assert.equal(h.api.getState().session.access_token,'fresh-token');assert.equal(h.reads,1,'a token rotation does not immediately reload the verified profile');
});

test('auth callbacks defer API calls and discard an old user after sign-out',async()=>{
  const h=authHarness();await h.api.ready();let calls=0;
  h.client.auth.getSession=async()=>{calls++;return{data:{session:null}};};
  h.emit('SIGNED_OUT',null);
  assert.equal(calls,0);assert.equal(h.api.getUser(),null);assert.equal(h.api.getProfile(),null);
  h.runTimers(0);await tick();assert.equal(calls,0);assert.equal(h.api.getUser(),null);
});

async function loginHarness(profile,error,authState) {
  const listeners=[];let profileReads=0;
  const {document}=parseHTML(fs.readFileSync('giris.html','utf8')); const window={addEventListener(name,fn){if(name==='kemal-user-auth-changed')listeners.push(fn);}};
  window.location={href:'/giris.html',search:''};
  const client={auth:{getSession:async()=>({data:{session:{user:{id:'teacher-1',email:'teacher@example.com'}}}})},from(table){return{select(){return this;},eq(){return this;},maybeSingle:async()=>{if(table==='admin_users')return{data:null};profileReads++;return{data:profile,error};}};}};
  window.kemalUserAuth={getClient:()=>client,ready:async()=>{},getState:()=>authState||{}};
  vm.runInNewContext(fs.readFileSync('js/giris.js','utf8'),{window,document,URLSearchParams,console});await tick();await tick();
  return {window,document,get profileReads(){return profileReads;},recover(next){authState=next;listeners.forEach(fn=>fn());}};
}

test('login does not interpret a profile query failure as a new registration',async()=>{
  const h=await loginHarness(null,{message:'network'});assert.equal(h.window.location.href,'/giris.html');
  assert.match(h.document.getElementById('loginMessage').textContent,/yeniden deneyin/);
});
test('existing active and pending teachers route to their teacher panel',async()=>{
  for(const status of ['active','pending']){const h=await loginHarness({...teacher,approval_status:status},null);assert.equal(h.window.location.href,'/ogretmen-paneli.html');}
});
test('inactive accounts stay on login rather than bouncing between screens',async()=>{
  const h=await loginHarness({...teacher,active:false},null);assert.equal(h.window.location.href,'/giris.html');assert.match(h.document.getElementById('loginMessage').textContent,/pasif/);
});
test('reopening login reuses the just-verified stored account instead of repeating the profile query',async()=>{
 const session={user:{id:teacher.id,email:teacher.email}},auth={ready:true,error:'',session,user:session.user,profile:teacher};
 const h=await loginHarness(null,{message:'should not be requested twice'},auth);
 assert.equal(h.window.location.href,'/ogretmen-paneli.html');assert.equal(h.profileReads,0);
});
test('login resumes a stored session automatically when a temporary profile outage recovers',async()=>{
 const session={user:{id:teacher.id,email:teacher.email}};
 const h=await loginHarness(null,null,{ready:true,error:'temporary connection failure',session,user:session.user,profile:null});
 assert.equal(h.window.location.href,'/giris.html');
 h.recover({ready:true,error:'',session,user:session.user,profile:teacher});await tick();
 assert.equal(h.window.location.href,'/ogretmen-paneli.html');assert.equal(h.profileReads,0);
});

async function registerHarness(profile,error) {
  const {document}=parseHTML(fs.readFileSync('kayit.html','utf8'));
  const writes=[];
  const window={location:{search:'?profil=tamamla',href:'/kayit.html?profil=tamamla',replace(url){this.href=url;}},setTimeout,clearTimeout};
  const client={auth:{getSession:async()=>({data:{session:{user:{id:teacher.id,email:teacher.email,user_metadata:{role:'student'}}}}})},from(){return{select(){return this;},eq(){return this;},maybeSingle:async()=>({data:profile,error}),upsert(v){writes.push(v);return Promise.resolve({error:null});}};}};
  window.kemalUserAuth={getClient:()=>client,ready:async()=>{},getState:()=>({}),getPanelHref:p=>p.role==='teacher'?'/ogretmen-paneli.html':'/ogrenci-paneli.html'};
  vm.runInNewContext(fs.readFileSync('js/kayit.js','utf8'),{window,document,URLSearchParams,console,fetch:async()=>({ok:true,json:async()=>[]})});
  await tick();await tick();return {window,document,writes};
}
test('registration recognizes an existing teacher and never downgrades their role or approval',async()=>{
  const h=await registerHarness(teacher,null);assert.equal(h.window.location.href,'/ogretmen-paneli.html');assert.equal(h.writes.length,0);
});
test('registration profile failure keeps the user in place with an actionable error',async()=>{
  const h=await registerHarness(null,{message:'503'});assert.equal(h.window.location.href,'/kayit.html?profil=tamamla');assert.equal(h.writes.length,0);assert.match(h.document.getElementById('registerMessage').textContent,/yüklenemedi/);
});

async function panelHarness(profile,error,authError) {
  const {document}=parseHTML(fs.readFileSync('ogretmen-paneli.html','utf8'));
  const filters=[];
  const window={location:{href:'/ogretmen-paneli.html',origin:'https://test.invalid'},setTimeout:()=>1,clearTimeout(){},addEventListener(){}};
  const client={auth:{getSession:async()=>({data:{session:authError?.name==='AuthSessionMissingError'?null:{user:{id:teacher.id}}}}),getUser:async()=>({data:{user:{id:teacher.id,email:'CHANGED@example.com'}},error:authError})},from(table){return{select(){return this;},eq(key,value){filters.push({table,key,value});return this;},maybeSingle:async()=>({data:profile,error}),order:async()=>({data:[],error:null})};}};
  window.kemalUserAuth={getClient:()=>client,ready:async()=>{},getState:()=>({})};
  vm.runInNewContext(fs.readFileSync('js/ogretmen-paneli.js','utf8'),{window,document,URL,console,localStorage:{getItem:()=>null},setTimeout:window.setTimeout});
  await tick();await tick();return {window,document,filters};
}
test('teacher panel queries stable user id and retains active or pending teachers without registration redirects',async()=>{
  for(const status of ['active','pending']) {
    const h=await panelHarness({...teacher,approval_status:status},null);
    assert.equal(h.window.location.href,'/ogretmen-paneli.html');
    assert.ok(h.filters.some(f=>f.table==='user_profiles'&&f.key==='id'&&f.value===teacher.id));
    assert.equal(h.document.querySelector('.teacher-shell').classList.contains('teacher-loading'),false);
    assert.equal(h.document.querySelector('.teacher-shell').classList.contains('teacher-access-error'),false);
    assert.match(h.document.getElementById('teacherStatus').textContent,status==='active'?/Aktif öğretmen/:/onayı bekliyor/);
  }
});
test('teacher panel connection failure keeps a retry screen instead of a registration redirect',async()=>{
  const h=await panelHarness(null,{message:'temporary connection error'});
  assert.equal(h.window.location.href,'/ogretmen-paneli.html');
  assert.equal(h.document.querySelector('.teacher-shell').classList.contains('teacher-access-error'),true);
  assert.match(h.document.getElementById('teacherIntro').textContent,/Yenile/);
});
test('teacher panel distinguishes a missing session from a temporary auth outage',async()=>{
  const signedOut=await panelHarness(null,null,{name:'AuthSessionMissingError'});
  assert.equal(signedOut.window.location.href,'/giris.html');
  const outage=await panelHarness(null,null,{name:'AuthRetryableFetchError'});
  assert.equal(outage.window.location.href,'/ogretmen-paneli.html');
  assert.match(outage.document.getElementById('teacherIntro').textContent,/Yenile/);
});

test('a stalled getSession times out without clearing the saved user or profile and retry stays recoverable',async()=>{
 const h=authHarness();await h.api.ready();const original=h.client.auth.getSession;h.client.auth.getSession=()=>new Promise(()=>{});
 const refresh=h.api.refresh();await tick();h.expire();await assert.rejects(refresh,/zaman aşımı/);
 assert.equal(h.api.getUser().id,teacher.id);assert.equal(h.api.getProfile().role,'teacher');assert.ok(h.api.getState().error);assert.equal(h.writes.length,0);
 h.client.auth.getSession=original;await h.api.retry();assert.equal(h.api.getState().error,'');assert.equal(h.getSubscriptions(),1,'retry must reuse the existing auth subscription');
});
test('a late profile response after timeout cannot create a replacement profile or erase teacher approval',async()=>{
 const h=authHarness();await h.api.ready();const from=h.client.from;let finish;
 h.client.from=()=>({select(){return this;},eq(){return this;},maybeSingle:()=>new Promise(resolve=>finish=resolve)});
 const refresh=h.api.refresh();await tick();h.expire();await assert.rejects(refresh,/zaman aşımı/);
 finish({data:null,error:null});await tick();assert.equal(h.writes.length,0);assert.equal(h.api.getProfile().approval_status,'active');
 h.client.from=from;await h.api.retry();assert.equal(h.api.getState().error,'');
});
test('blocked SDK loading has a deadline and can be retried after the library becomes available',async()=>{
 const h=authHarness({sdkMissing:true}),ready=h.api.ready();assert.ok(h.document.querySelector('script'));h.expire();await ready;
 assert.ok(h.api.getState().error);assert.equal(h.document.querySelector('script'),null);assert.equal(h.writes.length,0);
 h.installSdk();await h.api.retry();assert.equal(h.api.getState().error,'');assert.equal(h.api.getUser().id,teacher.id);
});
