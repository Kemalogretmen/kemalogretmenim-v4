const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
function harness(sampleLoad) {
 const html=fs.readFileSync('ogretmen/kronometre.html','utf8');
 const source=html.slice(html.indexOf('    function getActx()'),html.indexOf('    /* ── SEKMELER / TAM EKRAN'));
 let now=1000,frameId=0,rendered=0;const nodes=[],frames=new Map(),banner=new Set();
 class AudioContext {
  constructor(){this.currentTime=10;this.destination={};}
  resume(){return this.pending || Promise.resolve();}
  createOscillator(){const n={frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(at){this.startAt=at;},stop(at){if(at===undefined)this.cancelled=true;else this.stopAt=at;}};nodes.push(n);return n;}
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}
  createBufferSource(){const n={connect(){},disconnect(){},start(at){this.startAt=at;},stop(at){if(at===undefined)this.cancelled=true;else this.stopAt=at;}};nodes.push(n);return n;}
 }
 const S={mode:'countdown',running:false,alarmOn:true,alarmVoice:'bell',cdTarget:10000,dispMs:10000,pausedAt:0,startedAt:0,frame:null,alarmIds:[],alarmNodes:[],alarmGeneration:0,alarmScheduled:false,alarmPreviewGeneration:0,alarmPreviewNodes:[]};
 const E={alarmBanner:{classList:{add:c=>banner.add(c),remove:c=>banner.delete(c)}},modeTabs:[]};
 const document={hidden:false,getElementById:()=>({textContent:''})};
 const samples=require('../js/timer-alarm-samples');
 const TimerAlarmSamples=sampleLoad?{has:samples.has,create:context=>Object.assign(samples.create(context),{load:sampleLoad})}:undefined;
 const ctx={S,E,document,studio:{},window:{AudioContext,TimerAlarmSamples},Date:{now:()=>now},Math,Promise,
  getInputMs:()=>10000,render:()=>rendered++,syncSteppers(){},clearTimeout(){},
  requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId;},cancelAnimationFrame:id=>frames.delete(id)};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {...ctx,nodes,frames,banner,advance:ms=>{now+=ms;},renders:()=>rendered};
}
test('countdown schedules its alarm before hiding and finishes without any animation frame',async()=>{
 const h=harness();h.startTimer();await Promise.resolve();
 assert.equal(h.nodes.length,15);assert.equal(h.nodes[0].startAt,20);assert.equal(h.nodes.at(-1).startAt,21.46);
 h.document.hidden=true;h.syncTimerVisibility();assert.equal(h.frames.size,0);assert.equal(h.S.running,true);
 h.advance(4000);h.updateTimerState();assert.equal(h.S.dispMs,6000);
 h.advance(8000);h.updateTimerState();await Promise.resolve();
 assert.equal(h.S.running,false);assert.equal(h.S.dispMs,0);assert.ok(h.banner.has('show'));assert.equal(h.nodes.length,15);
 h.document.hidden=false;h.syncTimerVisibility();assert.equal(h.nodes.length,15);assert.equal(h.frames.size,0);
});
test('pause cancels the old alarm; resume schedules only the actual remaining time',async()=>{
 const h=harness();h.startTimer();await Promise.resolve();h.advance(3200);h.pauseTimer();
 assert.equal(h.S.dispMs,6800);assert.ok(h.nodes.every(n=>n.cancelled));
 h.advance(60000);h.document.hidden=true;h.updateTimerState();assert.equal(h.S.dispMs,6800);
 h.startTimer();await Promise.resolve();assert.equal(h.nodes.length,30);assert.equal(h.nodes[15].startAt,16.8);
 h.resetTimer();assert.ok(h.nodes.every(n=>n.cancelled));assert.equal(h.S.running,false);assert.equal(h.S.dispMs,10000);
});
test('muted completion still shows the banner without audio and stopwatch includes hidden elapsed time',async()=>{
 const h=harness();h.S.alarmOn=false;h.startTimer();h.document.hidden=true;h.advance(15000);h.updateTimerState();
 assert.equal(h.nodes.length,0);assert.ok(h.banner.has('show'));
 h.setMode('stopwatch');h.startTimer();h.advance(125000);h.updateTimerState();
 assert.equal(h.S.dispMs,125000);assert.equal(h.S.running,true);h.pauseTimer();h.advance(20000);h.updateTimerState();assert.equal(h.S.dispMs,125000);
});
test('late audio permission resolution cannot revive a paused or reset alarm',async()=>{
 const h=harness();const ctx=h.getActx();let resolve;ctx.pending=new Promise(r=>resolve=r);
 h.startTimer();h.pauseTimer();resolve();await Promise.resolve();assert.equal(h.nodes.length,0);
});
test('changing a running preset cancels its former deadline and starts the new duration cleanly',async()=>{
 const h=harness();h.startTimer();await Promise.resolve();h.advance(3000);h.setPreset(30);
 assert.equal(h.S.running,false);assert.equal(h.S.dispMs,30000);assert.equal(h.S.pausedAt,0);assert.ok(h.nodes.every(n=>n.cancelled));
 h.startTimer();await Promise.resolve();assert.equal(h.nodes[15].startAt,40);
});
test('switching to the siren reschedules the same deadline and stop silences it after completion',async()=>{
 const h=harness();h.startTimer();await Promise.resolve();
 h.S.alarmVoice='siren';h.prepareTimerAlarm();await Promise.resolve();
 assert.ok(h.nodes.slice(0,15).every(n=>n.cancelled));
 assert.equal(h.nodes[15].startAt,20);
 assert.equal(h.nodes[15].type,'triangle');
 h.advance(10000);h.updateTimerState();h.stopTimer();
 assert.ok(h.nodes.every(n=>n.cancelled));
 assert.equal(h.banner.has('show'),false);
});
for(const [voice,count,wave] of [['mechanical',96,'sine'],['alarm',12,'square']]) {
 test(voice+' alarm starts at the deadline and stops on cancellation',async()=>{
  const h=harness();h.S.alarmVoice=voice;h.startTimer();await Promise.resolve();
  assert.equal(h.nodes.length,count);assert.equal(h.nodes[0].startAt,20);assert.equal(h.nodes[0].type,wave);
  h.advance(10000);h.updateTimerState();assert.ok(h.banner.has('show'));
  assert.equal(h.nodes.length,count);h.stopTimer();assert.ok(h.nodes.every(n=>n.cancelled));
 });
}
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
for(const voice of ['sample-clock','sample-bedside','sample-classic']){
 test(voice+' schedules the actual recording once and stops it on reset',async()=>{
  const buffer={duration:6},h=harness(async selected=>{assert.equal(selected,voice);return buffer;});
  h.S.alarmVoice=voice;h.startTimer();await flush();
  assert.equal(h.nodes.length,1);assert.equal(h.nodes[0].buffer,buffer);assert.equal(h.nodes[0].startAt,20);assert.equal(h.nodes[0].loop,true);
  h.advance(10000);h.updateTimerState();await flush();assert.equal(h.nodes.length,1);
  h.resetTimer();assert.equal(h.nodes[0].cancelled,true);
 });
}
test('a recording decoded after pausing cannot start an old alarm',async()=>{
 let resolve;const pending=new Promise(r=>resolve=r),h=harness(()=>pending);h.S.alarmVoice='sample-clock';
 h.startTimer();await flush();h.pauseTimer();resolve({duration:6});await flush();assert.equal(h.nodes.length,0);
});
test('completion while a recording is loading queues only one alarm and starts it without a second deadline',async()=>{
 let resolve,loads=0;const pending=new Promise(r=>resolve=r),h=harness(()=>{loads++;return pending;});h.S.alarmVoice='sample-clock';
 h.startTimer();await flush();h.advance(12000);h.updateTimerState();await flush();
 assert.equal(loads,1);assert.ok(h.banner.has('show'));resolve({duration:6});await flush();
 assert.equal(h.nodes.length,1);assert.equal(h.nodes[0].startAt,10);
 h.stopTimer();assert.equal(h.nodes[0].cancelled,true);
});
test('an hourglass turn postpones both the countdown and its alarm by the same time',async()=>{
 const h=harness();h.studio.view='sand';h.studio.sand={flipDelay:()=>1700};h.startTimer();await Promise.resolve();
 assert.ok(Math.abs(h.nodes[0].startAt-21.7)<1e-9);
 h.advance(1700);h.updateTimerState();assert.equal(h.S.dispMs,10000);
 h.advance(10000);h.updateTimerState();assert.equal(h.S.dispMs,0);assert.ok(h.banner.has('show'));
});
