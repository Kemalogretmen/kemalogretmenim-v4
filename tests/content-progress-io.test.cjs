const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const tick=()=>new Promise(r=>setImmediate(r));
async function fixture({rows=[],seed={},write,read}={}){
 const values=new Map(Object.entries(seed)),events=new Map(),delayed=[];let uid='user-a',reads=0,writes=[];
 const storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
 const client={from:()=>({select:()=>{let owner;const q={eq(_key,id){owner=id;return q;},neq(){return q;},order(){return q;},async limit(){reads++;return read?read(owner):{data:rows.filter(r=>r.user_id===owner)};}};return q;},async upsert(row){writes.push(row);return write?write(row):{error:null};}})};
 const window={location:{origin:'https://fixture.invalid'},kemalUserAuth:{getState:()=>({user:uid?{id:uid}:null,profile:{role:'student'}}),getClient:()=>client,ready:async()=>{}},addEventListener:(name,fn)=>events.set(name,fn),dispatchEvent(){},setTimeout:fn=>delayed.push(fn)};
 vm.runInNewContext(fs.readFileSync('js/content-progress.js','utf8'),{window,localStorage:storage,URL,Date,Map,Promise,CustomEvent:class{}});await tick();await tick();
 return {api:window.kemalContentProgress,events,values,writes,delayed,get reads(){return reads;},setUser(id){uid=id;events.get('kemal-user-auth-changed')?.();},readStore(id='user-a'){return JSON.parse(values.get('kemal_content_progress_v1_user_'+id)||'{"records":{}}');}};
}
const row=i=>({user_id:'user-a',content_id:'r'+i,content_type:'reading',title:'Okuma '+i,status:'completed',updated_at:'2026-12-01T00:00:00.000Z',detail_json:{meta:{accountUid:'user-a'}}});
test('opening a page with five hundred remote progress rows makes no echo upserts and duplicate auth events share one read',async()=>{
 const f=await fixture({rows:Array.from({length:500},(_,i)=>row(i))});assert.equal(f.reads,1);assert.equal(f.writes.length,0);assert.equal(f.api.listRecords().length,500);
 f.events.get('kemal-user-auth-ready')();f.events.get('kemal-user-auth-changed')();f.delayed.forEach(fn=>fn());await tick();assert.equal(f.reads,1);assert.equal(f.writes.length,0);
 await f.api.syncRemote(true);assert.equal(f.reads,2);assert.equal(f.writes.length,0);
});
test('only unsent local progress is written; its acknowledgement survives reload and result errors stay pending',async()=>{
 const record={key:'reading:new',type:'reading',id:'new',title:'Yeni',status:'completed',updatedAt:'2026-12-02T00:00:00.000Z',meta:{accountUid:'user-a'}};
 const f=await fixture({rows:[row(0)],seed:{kemal_content_progress_v1_user_user_a:''},write:async()=>({error:{code:'offline'}})});
 f.values.set('kemal_content_progress_v1_user_user-a',JSON.stringify({version:1,records:{[record.key]:record}}));await f.api.syncRemote(true);assert.equal(f.writes.length,1);assert.ok(!f.readStore().records[record.key].remoteSyncedAt);
 const good=await fixture({rows:[row(0)],seed:Object.fromEntries(f.values)});assert.equal(good.writes.length,1);assert.equal(good.readStore().records[record.key].remoteSyncedAt,record.updatedAt);
 const restored=await fixture({rows:[row(0)],seed:Object.fromEntries(good.values)});assert.equal(restored.writes.length,0,'acknowledged rows outside the remote first page are not rewritten');
});
test('newer local edits queue behind older writes and the older acknowledgement cannot swallow the pending edit',async()=>{
 let release;const f=await fixture({write:row=>row.detail_json.meta.page===1?new Promise(r=>release=r):Promise.resolve({error:null})});const item={type:'ebook',id:'book',title:'Kitap'};
 f.api.upsertRecord(item,{status:'read',updatedAt:'2026-12-02T00:00:01.000Z',meta:{page:1}});await tick();
 f.api.upsertRecord(item,{status:'read',updatedAt:'2026-12-02T00:00:02.000Z',meta:{page:2}});await tick();assert.equal(f.writes.length,1);assert.ok(!f.readStore().records['ebook:book'].remoteSyncedAt);
 release({error:null});await tick();await tick();assert.deepEqual(f.writes.map(r=>r.detail_json.meta.page),[1,2]);assert.equal(f.readStore().records['ebook:book'].remoteSyncedAt,'2026-12-02T00:00:02.000Z');
});
test('a late progress read after an account switch cannot import or send the former account data',async()=>{
 let release;const f=await fixture({read:owner=>owner==='user-a'?new Promise(r=>release=r):Promise.resolve({data:[]})});f.setUser('user-b');release({data:[row(1)]});await tick();await tick();assert.equal(f.reads,2);assert.equal(f.api.listRecords().length,0);assert.equal(f.writes.length,0);
});
