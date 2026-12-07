const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/akvaryum.js','utf8');
// Execute the production lifecycle handlers with fake browser events. No real
// account, database or wall-clock sleeps are needed to exercise tab transitions.
function fixture(){
 const win=new Map(),doc=new Map(),calls={start:0,stop:0,check:0,refresh:0},nodes=new Map();let time=10000,liveOptions;
 const cloud={getRevision:()=>4,isDirty:()=>false};
 const live={start(){calls.start++;},stop(){calls.stop++;},check(){calls.check++;}};
 const document={hidden:false,addEventListener:(event,fn)=>doc.set(event,fn)};
 const context={cloud,live:null,document,Date:{now:()=>time},window:{kemalUserAuth:{getClient:()=>({channel(){}}),getUser:()=>({id:'teacher'})},AquariumLive:{create(options){liveOptions=options;return live;}},addEventListener:(event,fn)=>win.set(event,fn)},$:id=>{if(!nodes.has(id))nodes.set(id,{textContent:''});return nodes.get(id);},setInterval(){},pollCloud(){},presentSharedPick(){},refreshCloud(){calls.refresh++;}};
 const start=source.indexOf('  if(cloud){\n    const client=');const end=source.indexOf('  setInterval(updateClock,1000);',start);assert.ok(start>0&&end>start);
 vm.runInNewContext(source.slice(start,end),context);
 return {calls,document,cloud,win,doc,advance(ms){time+=ms;},options:()=>liveOptions};
}
test('focus, pageshow and visibility events share one catch-up, while hidden tabs stop their realtime channel',()=>{
 const f=fixture();f.win.get('focus')();f.win.get('pageshow')();f.doc.get('visibilitychange')();assert.deepEqual(f.calls,{start:1,stop:0,check:1,refresh:1});
 f.document.hidden=true;f.doc.get('visibilitychange')();f.advance(2000);f.win.get('online')();assert.deepEqual(f.calls,{start:1,stop:1,check:1,refresh:1});
 f.document.hidden=false;f.doc.get('visibilitychange')();assert.deepEqual(f.calls,{start:2,stop:1,check:2,refresh:2});
 f.win.get('pagehide')();assert.equal(f.calls.stop,2);
});
test('incoming newer account revisions refresh immediately without waiting for the periodic check',()=>{
 const f=fixture();f.options().onRevision(4);assert.equal(f.calls.refresh,0);f.options().onRevision(5);assert.equal(f.calls.refresh,1);
 let prevented=false;f.cloud.isDirty=()=>true;f.win.get('beforeunload')({preventDefault(){prevented=true;}});assert.equal(prevented,true);
});

test('parent view errors back off, keep expired access hidden, and return to normal checks after recovery',async()=>{
 let time=0,reads=0,offline=true,refresh;const nodes=new Map(),swimmers=new Map([['fish',{el:{remove(){}}}]]);
 const context={viewing:true,childViewing:false,viewReader:null,parentHistoryLoading:false,viewSnapshot:{students:['old']},state:{students:['old']},swimmers,modal:{open:false},Date:{now:()=>time},Math,JSON,
 document:{hidden:false,fullscreenElement:null,body:{classList:{add(){},remove(){}}},addEventListener(){}},$:id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);},
 async readView(){reads++;if(offline)throw Error('Access unavailable');return {students:['current']};},viewState:data=>data,render(){},cancelNewspaper(){},closeModal(){},lockView(){},retryViewer:null,window:{addEventListener(){}},setInterval(fn){refresh=fn;}};
 const start=source.indexOf('  if (viewing) {\n    let loading=');const end=source.indexOf('  if(cloud){\n    const client=',start);assert.ok(start>0&&end>start);vm.runInNewContext(source.slice(start,end),context);
 for(const delay of [6000,12000,24000,48000,60000]){
  const before=reads;await refresh();assert.equal(reads,before+1);assert.equal(context.viewSnapshot,null);assert.equal(context.state.students.length,0);assert.equal(swimmers.size,0);
  time+=delay-1;await refresh();assert.equal(reads,before+1);time++;
 }
 offline=false;await refresh();assert.equal(context.viewSnapshot.students[0],'current');const before=reads;time+=3000;await refresh();assert.equal(reads,before+1);
});
