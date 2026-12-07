const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createViewReader}=require('../js/akvaryum-parent-access.js');
const config={supabaseUrl:'https://fixture.invalid',supabaseAnonKey:'fixture'},token='11111111-1111-4111-8111-111111111111',view={students:[{id:'my-child'}]},tick=()=>new Promise(r=>setImmediate(r));
function fixture(fetcher,extra={}){
 const timers=new Map();let id=0,calls=0,request;
 const reader=createViewReader({config,token,child:true,checkpoint:false,fetcher(...args){calls++;request=args;return fetcher(...args);},setTimer(fn,ms){timers.set(++id,{fn,ms});return id;},clearTimer:id=>timers.delete(id),...extra});
 return {reader,timers,get calls(){return calls;},get request(){return request;},expire(){assert.equal(timers.size,1);[...timers.values()][0].fn();}};
}
test('visitor reads share a single request, use no login tokens and accept responses beyond the former eight-second limit',async()=>{
 let done;const f=fixture(()=>new Promise(r=>done=r));const first=f.reader.read(),second=f.reader.read();assert.equal(first,second);assert.equal(f.calls,1);assert.equal([...f.timers.values()][0].ms,15000);
 assert.equal(f.request[0],config.supabaseUrl+'/rest/v1/rpc/view_aquarium_child');assert.deepEqual(JSON.parse(f.request[1].body),{p_token:token});assert.equal(f.request[1].headers.Authorization,undefined);assert.equal(f.request[1].cache,'no-store');
 done({ok:true,json:async()=>view});assert.deepEqual(await first,view);assert.equal(f.timers.size,0);
});
test('deadline includes a stalled JSON body, aborts the network and ignores its late completion',async()=>{
 let body;const f=fixture(async()=>({ok:true,json:()=>new Promise(r=>body=r)}));const result=f.reader.read();await tick();f.expire();
 await assert.rejects(result,e=>e.retryable===true&&e.code==='timeout'&&!e.message.includes('signal'));assert.equal(f.request[1].signal.aborted,true);assert.equal(f.timers.size,0);
 body(view);await tick();assert.equal(f.calls,1);
});
test('mobile abort text and transport failures are translated and leave the reader ready to reconnect',async()=>{
 for(const error of [Object.assign(Error('signal is aborted without reason'),{name:'AbortError'}),TypeError('Failed to fetch'),SyntaxError('Unexpected EOF')]){
  let fail=true;const f=fixture(async()=>{if(fail)throw error;return{ok:true,json:async()=>view};});
  await assert.rejects(f.reader.read(),e=>e.retryable===true&&!/signal|fetch|EOF/.test(e.message));assert.equal(f.timers.size,0);fail=false;assert.deepEqual(await f.reader.read(),view);assert.equal(f.calls,2);
 }
});
test('closed links and access failures are distinct from transient overload, with no cached fallback',async()=>{
 for(const status of [408,425,429,500,502,503,504]){const f=fixture(async()=>({ok:false,status}));await assert.rejects(f.reader.read(),e=>e.retryable===true&&e.code==='http-'+status);}
 for(const status of [400,401,403,404]){const f=fixture(async()=>({ok:false,status}));await assert.rejects(f.reader.read(),e=>e.retryable===false);}
 const closed=fixture(async()=>({ok:true,json:async()=>null}));await assert.rejects(closed.reader.read(),e=>e.retryable===false&&e.code==='closed-link');
 const badBody=fixture(async()=>({ok:true,json:async()=>({error:'private server detail'})}));await assert.rejects(badBody.reader.read(),e=>e.retryable===true&&e.code==='invalid-response'&&!e.message.includes('private'));
});
test('offline devices and invalid codes never send a database request',async()=>{
 const offline=fixture(()=>{throw Error('must not fetch');},{online:()=>false});await assert.rejects(offline.reader.read(),e=>e.code==='offline'&&e.retryable===true);assert.equal(offline.calls,0);
 const invalid=fixture(()=>{throw Error('must not fetch');},{token:'bad'});await assert.rejects(invalid.reader.read(),e=>e.code==='invalid-link'&&e.retryable===false);assert.equal(invalid.calls,0);
});
function bootFixture(outcomes){
 const source=fs.readFileSync('js/akvaryum.js','utf8'),start=source.indexOf('  function lockView(error)'),end=source.indexOf('  function viewState(data)',start),timers=new Map(),events=new Map(),docEvents=new Map(),nodes=new Map(),messages=[];let next=0,reads=0;
 const context={retryViewer:null,document:{hidden:false,addEventListener:(name,fn)=>docEvents.set(name,fn),removeEventListener:(name,fn)=>{if(docEvents.get(name)===fn)docEvents.delete(name);}},window:{AquariumStartup:{phase(){}},addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:(name,fn)=>{if(events.get(name)===fn)events.delete(name);}},$:id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);},setTimeout(fn,delay){timers.set(++next,{fn,delay});return next;},clearTimeout:id=>timers.delete(id),Number,Math,lockAccess:message=>messages.push(message),async readView(){reads++;const value=outcomes.shift();if(value instanceof Error)throw value;return value;}};
 vm.createContext(context);vm.runInContext(source.slice(start,end),context);
 return {context,timers,events,docEvents,nodes,messages,get reads(){return reads;},start:()=>vm.runInContext('openVisitorView()',context),expire(){const [id,timer]=[...timers][0];timers.delete(id);timer.fn();}};
}
test('first-open network failures resume the same bootstrap automatically without reloading or logging in',async()=>{
 const f=bootFixture([Object.assign(Error('geçici'),{retryable:true}),view]);const opened=f.start();await tick();assert.equal(f.reads,1);assert.equal(f.nodes.get('accessRetry').hidden,false);assert.equal([...f.timers.values()][0].delay,1500);
 f.expire();assert.deepEqual(await opened,view);assert.equal(f.reads,2);assert.equal(f.nodes.get('accessRetry').hidden,true);assert.equal(f.events.size,0);assert.equal(f.docEvents.size,0);
});
test('initial retries back off, stop hidden-tab requests and wake once when connectivity returns',async()=>{
 const f=bootFixture([Object.assign(Error('geçici'),{retryable:true}),Object.assign(Error('yine geçici'),{retryable:true}),view]);const opened=f.start();await tick();f.expire();await tick();assert.equal([...f.timers.values()][0].delay,3000);
 f.context.document.hidden=true;f.expire();await tick();assert.equal(f.reads,2);f.context.document.hidden=false;f.docEvents.get('visibilitychange')();f.events.get('online')?.();assert.deepEqual(await opened,view);assert.equal(f.reads,3);assert.equal(f.timers.size,0);
});
test('authoritatively closed links do not poll and can only continue after an explicit retry or return event',async()=>{
 const f=bootFixture([Object.assign(Error('kapalı'),{retryable:false}),view]);const opened=f.start();await tick();assert.equal(f.timers.size,0);assert.equal(f.reads,1);f.context.retryViewer();assert.deepEqual(await opened,view);assert.equal(f.reads,2);
});
test('unchanged checkpoints reuse only the server-validated in-memory view and a changed version replaces it',async()=>{
 const args=[],v2={students:[{id:'my-child',points:20}]};let response={version:'v1-a',unchanged:false,data:view};
 const f=fixture(async(_url,options)=>{args.push(JSON.parse(options.body));return{ok:true,json:async()=>response};},{checkpoint:true});
 assert.deepEqual(await f.reader.read(),view);assert.equal(args[0].p_version,null);assert.equal(args[0].p_child,true);
 response={version:'v1-a',unchanged:true};assert.deepEqual(await f.reader.read(),view);assert.equal(args[1].p_version,'v1-a');
 response={version:'v1-b',unchanged:false,data:v2};assert.deepEqual(await f.reader.read(),v2);
 response=null;await assert.rejects(f.reader.read(),e=>e.code==='closed-link');
 response={version:'v1-b',unchanged:true};await assert.rejects(f.reader.read(),e=>e.code==='invalid-response');assert.equal(args.at(-1).p_version,null,'failed access checks discard the old cached authorization');
});
test('old servers fall back only for a missing checkpoint function and never for denied access or overload',async()=>{
 const urls=[];const f=fixture(async url=>{urls.push(url);return url.endsWith('aquarium_view_checkpoint')?{ok:false,status:404,json:async()=>({code:'PGRST202'})}:{ok:true,json:async()=>view};},{checkpoint:true});
 assert.deepEqual(await f.reader.read(),view);await f.reader.read();assert.equal(urls.filter(u=>u.endsWith('aquarium_view_checkpoint')).length,1);assert.equal(urls.length,3);
 for(const status of [401,403,429,503]){const failed=fixture(async()=>({ok:false,status}),{checkpoint:true});await assert.rejects(failed.reader.read());assert.equal(failed.calls,1);}
});
test('a timed-out checkpoint body cannot poison the newer view cache when its late body arrives',async()=>{
 let late,first=true;const bodies=[];const f=fixture(async(_url,options)=>{bodies.push(JSON.parse(options.body));return{ok:true,json:()=>first?(first=false,new Promise(r=>late=r)):Promise.resolve({version:'new',unchanged:false,data:view})};},{checkpoint:true});
 const stalled=f.reader.read();await tick();f.expire();await assert.rejects(stalled);assert.deepEqual(await f.reader.read(),view);
 late({version:'old',unchanged:false,data:{students:[]}});await tick();await f.reader.read();assert.equal(bodies.at(-1).p_version,'new');
});
