const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
function harness({network=false,denied=false,privacy=null}={}){
 const {window,document}=parseHTML('<html><head></head><body></body></html>');
 const session={user:{id:'admin-fixture',email:'admin@example.invalid'}},signouts=[];
 const client={auth:{getSession:async()=>({data:{session}}),signInWithPassword:async()=>({data:{session}}),signOut:async options=>{signouts.push(options);return{error:null};}},from:table=>({select(){return this;},eq(){return this;},async maybeSingle(){return{data:null};},async order(){return network?{error:new Error('temporary server failure')}:{data:[{id:'fixture',email:denied?'other@example.invalid':session.user.email,active:true,is_owner:true,permissions:{site_admin_dashboard:true}}]};}})};
 window.supabase={createClient:()=>client};window.location={pathname:'/admin/index.html'};
 window.kemalUserAuth=privacy;
 window.kemalSiteStore={getConfig:()=>({supabaseUrl:'https://fixture.invalid',supabaseAnonKey:'fixture'})};
 vm.runInNewContext(fs.readFileSync('js/admin-auth.js','utf8'),{window,document,console,URL});
 return{auth:window.kemalAdminAuth,signouts};
}
test('a transient admin permission failure denies access without signing out any device',async()=>{
 const h=harness({network:true});await assert.rejects(h.auth.getSession(),/temporary server failure/);assert.deepEqual(h.signouts,[]);
 await assert.rejects(h.auth.signIn('admin@example.invalid','fixture'),/temporary server failure/);assert.deepEqual(h.signouts,[]);
});
test('an unauthorized admin panel stays denied while preserving the ordinary site account',async()=>{
 const h=harness({denied:true});await assert.rejects(h.auth.getSession(),/yönetici erişimi/);assert.deepEqual(h.signouts,[]);
});
test('explicit admin sign-out affects only the current device',async()=>{
 const h=harness();await h.auth.signOut();assert.deepEqual(JSON.parse(JSON.stringify(h.signouts)),[{scope:'local'}]);
});
test('admin device sign-out uses the same unsent-edit guard and awaits agenda cleanup',async()=>{
 const calls=[];const h=harness({privacy:{prepareDeviceSignOut:async()=>calls.push('prepare'),clearAgendaDeviceData:async()=>calls.push('clean')}});
 await h.auth.signOut();assert.deepEqual(calls,['prepare','clean']);assert.equal(h.signouts.length,1);
 const cancelled=harness({privacy:{prepareDeviceSignOut:async()=>{throw new Error('cancelled');},clearAgendaDeviceData:async()=>assert.fail('must not clear')}});
 await assert.rejects(cancelled.auth.signOut(),/cancelled/);assert.deepEqual(cancelled.signouts,[]);
});
test('a single transient permission failure is retried before the login screen appears',async()=>{
 const {window,document}=parseHTML('<html><head></head><body></body></html>');
 const session={user:{id:'admin-fixture',email:'admin@example.invalid'}};let orders=0;
 const client={auth:{getSession:async()=>({data:{session}})},from:()=>({select(){return this;},eq(){return this;},async maybeSingle(){return{data:null};},async order(){orders++;return orders===1?{error:new Error('temporary server failure')}:{data:[{email:session.user.email,active:true,is_owner:true,permissions:{}}]};}})};
 window.supabase={createClient:()=>client};window.location={pathname:'/admin/index.html'};
 window.kemalSiteStore={getConfig:()=>({supabaseUrl:'https://fixture.invalid',supabaseAnonKey:'fixture'})};
 let released=0;window.kemalAdminAuthGate={release:()=>{released++;}};
 vm.runInNewContext(fs.readFileSync('js/admin-auth.js','utf8'),{window,document,console,URL,setTimeout});
 const result=await window.kemalAdminAuth.getSession();assert.equal(result,session);assert.equal(orders,2);assert.equal(released,0);
 await window.kemalAdminAuth.ensureCurrentPageAccess(session);assert.equal(orders,2,'fresh access result is reused on the same page load');
});
test('a missing admin session releases the login gate so the form can be shown',async()=>{
 const {window,document}=parseHTML('<html><head></head><body></body></html>');
 window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}})}})};window.location={pathname:'/admin/index.html'};
 window.kemalSiteStore={getConfig:()=>({supabaseUrl:'https://fixture.invalid',supabaseAnonKey:'fixture'})};
 let released=0;window.kemalAdminAuthGate={release:()=>{released++;}};
 vm.runInNewContext(fs.readFileSync('js/admin-auth.js','utf8'),{window,document,console,URL});
 assert.equal(await window.kemalAdminAuth.getSession(),null);assert.equal(released,1);
});
test('every admin page with a login form hides it until the session check finishes',()=>{
 for(const page of ['calisma-kagidi-editor','dokuman-yonetimi','e-kitap-sonuclari','e-kitap-yonetimi','index','menu-yonetimi','okuma-editor','okuma-karne','okuma-sonuclari','oyunlar-admin']){
  const html=fs.readFileSync('admin/'+page+'.html','utf8');
  const gate=html.indexOf('/js/admin-auth-gate.js'),form=html.indexOf('id="loginScreen"');
  assert.ok(gate>0&&gate<form,page+' must load the login gate before the login form');
 }
});
