const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const moduleRef={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname,'../src/platform/agendaDeviceStorage.ts'),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText,{module:moduleRef,exports:moduleRef.exports,require:()=>({}),Promise,console});
function fixture() {
  const records=new Map();let finish;
  const store={getAllKeys:async()=>[...records.keys()],getItem:async key=>records.get(key)||null,multiRemove:async keys=>keys.forEach(k=>records.delete(k)),
    async setItem(k,v){if(finish)await new Promise(resolve=>finish.resolve=resolve);records.set(k,v);}};
  const device=moduleRef.exports.createAgendaDeviceStorage(store);
  return{device,records,delay:()=>{finish={};return()=>finish.resolve();}};
}
test('native logout drains in-flight writes, invalidates queued writes, and removes account archives',async()=>{
  const h=fixture();h.device.activate('a');h.records.set('theme','dark');h.records.set('kemal.mobile.account.old.backup','private');
  const release=h.delay();const write=h.device.write('a','kemal.mobile.agenda.v2.a.cache','private');
  await Promise.resolve();await Promise.resolve();
  const queued=h.device.write('a','kemal.mobile.agenda.v2.a.pending','["private"]');
  const clear=h.device.clear();release();await write;assert.equal(await queued,false);await clear;
  assert.deepEqual([...h.records],[['theme','dark']]);
  assert.equal(await h.device.write('a','kemal.mobile.agenda.v2.a.cache','late'),false);
});
test('a new account write waits until the previous cleanup completes',async()=>{
  const h=fixture();h.device.activate('a');h.records.set('kemal.mobile.agenda.v2.a.cache','old');
  const clear=h.device.clear();h.device.activate('b');const next=h.device.write('b','kemal.mobile.agenda.v2.b.cache','new');
  await clear;assert.equal(await next,true);assert.equal(h.records.get('kemal.mobile.agenda.v2.b.cache'),'new');assert.equal(h.records.has('kemal.mobile.agenda.v2.a.cache'),false);
});
test('unsent changes, including unreadable queues, block destructive logout',async()=>{
  const h=fixture();h.device.activate('a');
  assert.equal(await h.device.hasPending('a'),false);
  for(const raw of ['[{"id":"op"}]','broken','{}']){h.records.set('kemal.mobile.agenda.v2.a.pending',raw);assert.equal(await h.device.hasPending('a'),true);}
  h.records.set('kemal.mobile.agenda.v2.a.pending','[]');assert.equal(await h.device.hasPending('a'),false);
});
