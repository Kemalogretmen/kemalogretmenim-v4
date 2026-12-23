const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {parseHTML} = require('linkedom');

function storage(entries = []) {
  const items = new Map(entries);
  return {items, get length() { return items.size; }, key: i => [...items.keys()][i] ?? null,
    getItem: k => items.get(k) ?? null, setItem: (k,v) => items.set(k,String(v)), removeItem: k => items.delete(k)};
}
async function harness({blocked = false, confirm = true, pathname = '/privacy-fixture.html'} = {}) {
  const {window: dom,document} = parseHTML('<html><head></head><body></body></html>');
  const local = storage([
    ['kemalOgretmenAjandasi.v1','private students'], ['kemalOgretmenAjandasi.v1.base.a','revision'],
    ['kemalOgretmenAjandasi.v1.owner','a'], ['ogretmen_plan_v2','private lessons'],
    ['kemal.mobile.account.old.seed-backup.latest','old private snapshot'],
    ['kemal_exam_admin_karne_result_v1','private results'],
    ['kemalAgendaUygulama.dirty',''], ['sanal_optik_sync_state_v1','private sync state'],
    ['theme','dark'], ['sb-project-auth-token','SDK owns this key'], ['unrelated-record','keep']
  ]);
  const sessionStore = storage([['okuma_kullanici','private pupil'],['okuma_son_oturum','private report'],['unrelated','keep']]);
  let callback, session = {user:{id:'a',email:'a@example.invalid'}}, signouts = 0, cleanupEvents = 0;
  const timers = new Map(); let nextTimer = 0;
  const deleted = [];
  const window = {localStorage:local,sessionStorage:sessionStore,CustomEvent:dom.CustomEvent,location:{pathname},
    addEventListener:dom.addEventListener.bind(dom),dispatchEvent:dom.dispatchEvent.bind(dom),confirm:()=>confirm,
    setTimeout(fn) { const id=++nextTimer;timers.set(id,fn);return id; },clearTimeout:id=>timers.delete(id),setInterval:()=>0,clearInterval() {},
    kemalSiteStore:{getConfig:()=>({supabaseUrl:'https://project.invalid',supabaseAnonKey:'anon'})},
    indexedDB:{deleteDatabase(name) {deleted.push(name);const request={};if(!blocked)queueMicrotask(()=>request.onsuccess?.());return request;}}
  };
  const client = {auth:{getSession:async()=>({data:{session}}),onAuthStateChange(fn){callback=fn;},async signOut(){signouts++;session=null;callback('SIGNED_OUT',null);return{};}},
    from(table) { return {select(){return this;},eq(){return this;},ilike(){return this;},maybeSingle:async()=>({data:table==='user_profiles'?{id:'a',role:'teacher',active:true,approval_status:'active'}:null})}; }};
  window.supabase={createClient:()=>client};
  window.addEventListener('kemal-agenda-session-ending',()=>cleanupEvents++);
  vm.runInNewContext(fs.readFileSync('js/user-auth.js','utf8'),{window,document,CustomEvent:dom.CustomEvent,console:{warn(){}},Date,Set,Promise});
  await window.kemalUserAuth.ready();
  return {api:window.kemalUserAuth,local,sessionStore,deleted,timers,window,document,
    emit:(event,value)=>callback(event,value),get signouts(){return signouts;},get cleanupEvents(){return cleanupEvents;}};
}

test('successful device sign-out removes agenda, planner, legacy archives, report buffers and recovery database only',async()=>{
  const h=await harness();await h.api.signOut();
  assert.deepEqual([...h.local.items.keys()].sort(),['kemal.agenda.session-ended.v1','sb-project-auth-token','theme','unrelated-record'].sort());
  assert.deepEqual([...h.sessionStore.items.keys()],['unrelated']);
  assert.deepEqual([...new Set(h.deleted)].sort(),['kemal-ogretmen-ajandasi-recovery','sanal_optik_ajanda_db']);
  assert.equal(h.api.getUser(),null);assert.ok(h.cleanupEvents);
});
test('a sign-out cancelled by an unsaved-edit guard does not clear records or close the session',async()=>{
  const h=await harness();h.api.registerSignOutGuard(()=>false);
  await assert.rejects(h.api.signOut(),{code:'AUTH_SIGNOUT_CANCELLED'});
  assert.equal(h.signouts,0);assert.equal(h.cleanupEvents,0);assert.equal(h.local.getItem('kemalOgretmenAjandasi.v1'),'private students');
});
test('sign-out from a different page also warns for durable unsynced agenda changes',async()=>{
  const h=await harness({confirm:false});h.local.setItem('kemalOgretmenAjandasi.v1.dirty','1');
  await assert.rejects(h.api.signOut(),{code:'AUTH_SIGNOUT_CANCELLED'});assert.equal(h.signouts,0);assert.equal(h.deleted.length,0);
});
test('sign-out from another page also warns for unsaved changes of the optical and private lesson part',async()=>{
  const h=await harness({confirm:false});h.local.setItem('kemalOgretmenAjandasi.v1.synced','x');h.local.setItem('kemalAgendaUygulama.dirty','1');
  await assert.rejects(h.api.signOut(),{code:'AUTH_SIGNOUT_CANCELLED'});assert.equal(h.signouts,0);assert.equal(h.deleted.length,0);
});
test('expired sessions and cross-tab exit notices clear their tab-local reading buffers',async()=>{
  const h=await harness();h.emit('SIGNED_OUT',null);await Promise.resolve();
  assert.equal(h.local.getItem('kemalOgretmenAjandasi.v1'),null);assert.equal(h.sessionStore.getItem('okuma_kullanici'),null);
  h.sessionStore.setItem('okuma_son_oturum','stale');
  const event=new h.window.CustomEvent('storage');event.key='kemal.agenda.session-ended.v1';event.newValue='different';
  h.window.dispatchEvent(event);await Promise.resolve();assert.equal(h.sessionStore.getItem('okuma_son_oturum'),null);
});
test('a blocked recovery deletion is never reported as successful cleanup',async()=>{
  const h=await harness({blocked:true});const work=h.api.signOut();
  for(let i=0;i<10;i++)await Promise.resolve();
  for(const fn of [...h.timers.values()])fn();
  await assert.rejects(work,/temizlenemedi/);
});
test('token renewal leaves the active account agenda and offline changes untouched',async()=>{
  const h=await harness();h.emit('TOKEN_REFRESHED',{user:{id:'a'},access_token:'new'});
  assert.equal(h.cleanupEvents,0);assert.equal(h.deleted.length,0);assert.equal(h.local.getItem('kemalOgretmenAjandasi.v1'),'private students');
});
test('legacy local data without a sync receipt also requires consent before deletion',async()=>{
  const h=await harness({confirm:false});
  await assert.rejects(h.api.signOut(),{code:'AUTH_SIGNOUT_CANCELLED'});
  assert.equal(h.local.getItem('kemalOgretmenAjandasi.v1'),'private students');assert.equal(h.signouts,0);
});
test('already-open private panels and report pages lose their previous rendered contents on sign-out',async()=>{
  for(const pathname of ['/ogretmen-paneli.html','/ogrenci-paneli','/veli-paneli.html','/hizli-okuma/karne.html','/sinav_sitesi/ogrenci-karne.html']) {
    const h=await harness({pathname});h.document.body.textContent='Private pupil details';
    await h.api.signOut();
    assert.equal(h.document.body.textContent.includes('Private pupil'),false);
    assert.ok(h.document.getElementById('kemalSignedOutNotice'));
    assert.ok(h.document.documentElement.hasAttribute('data-kemal-account-locked'));
  }
});
test('changing authenticated accounts invalidates the previous account cache without altering roles',async()=>{
  const h=await harness();h.emit('SIGNED_IN',{user:{id:'b'},access_token:'different-account'});await Promise.resolve();
  assert.equal(h.local.getItem('kemalOgretmenAjandasi.v1'),null);
  assert.equal(h.api.getUser().id,'b');assert.equal(h.api.getProfile(),null);
});
