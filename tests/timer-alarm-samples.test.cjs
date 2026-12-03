const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const samples=require('../js/timer-alarm-samples');
function context(){
  const nodes=[];
  return {currentTime:10,destination:{},nodes,decodeAudioData:async bytes=>({duration:6,bytes}),
    createBufferSource(){const source={connect(){},disconnect(){},start(at){this.at=at;},stop(at){this.stopped=at===undefined?'now':at;}};nodes.push(source);return source;},
    createGain:()=>({gain:{value:0},connect(){},disconnect(){}})};
}
test('all three supplied MP3 files are present and decoded only once per choice',async()=>{
  const ctx=context(),requests=[];
  const player=samples.create(ctx,async url=>{
    requests.push(url);const file=fs.readFileSync('.'+url);assert.ok(file.length>100000);
    return {ok:true,arrayBuffer:async()=>file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength)};
  });
  for(const voice of Object.keys(samples.sources)){
    const buffer=await player.load(voice);assert.equal(await player.load(voice),buffer);assert.ok(buffer.bytes.byteLength>100000);
  }
  assert.equal(requests.length,3);await assert.rejects(player.load('missing'));
});
test('recordings loop at the audio deadline until closed; previews are limited to four seconds',()=>{
  const ctx=context(),player=samples.create(ctx),buffer={duration:6};
  const [alarm]=player.schedule(buffer,30,false);
  assert.equal(alarm.buffer,buffer);assert.equal(alarm.at,30);assert.equal(alarm.loop,true);assert.equal(alarm.stopped,undefined);
  alarm.stop();assert.equal(alarm.stopped,'now');
  const [preview]=player.schedule(buffer,10,true);assert.equal(preview.loop,false);assert.equal(preview.stopped,14);
  const [short]=player.schedule({duration:1},9,true);assert.equal(short.at,10);assert.equal(short.stopped,11);
});
test('a failed recording load can be retried rather than caching a broken promise',async()=>{
  let attempts=0;const player=samples.create(context(),async()=>({ok:++attempts>1,arrayBuffer:async()=>new ArrayBuffer(4)}));
  await assert.rejects(player.load('sample-clock'));assert.ok(await player.load('sample-clock'));assert.equal(attempts,2);
});
