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
