const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const V=require('../js/agenda-family-view.js');

async function harness({selectedStudent='s1',empty=false}={}){
  const {window,document}=parseHTML('<html><body><button id="familyShareBtn">Veliyle Paylaş</button></body></html>');
  Object.defineProperty(window.HTMLInputElement.prototype,'checked',{
    configurable:true,get(){return this.hasAttribute('checked');},set(value){this.toggleAttribute('checked',Boolean(value));}
  });
  window.HTMLElement.prototype.showModal=function(){this.open=true;};
  window.HTMLElement.prototype.close=function(){this.open=false;};
  window.KemalFamilyView=V;window.setInterval=()=>0;
  const calls=[];
  const overview={links:[
    {id:'p1',student_id:'s1',status:'active',allowed:true,parent_name:'Fixture Parent A',email:'a@example.invalid'},
    {id:'p2',student_id:'s2',status:'active',allowed:true,parent_name:'Fixture Parent B',email:'b@example.invalid'},
    {id:'pending',student_id:'s3',status:'pending',allowed:false},
    {id:'foreign',student_id:'not-in-this-class',status:'active',allowed:true}
  ],reports:[]};
  const context={userId:'teacher',classId:'c1',className:'Fixture Class',selectedStudent,selectedExams:['e1'],
    students:empty?[]:[{id:'s1',name:'Fixture Student A'},{id:'s2',name:'Fixture Student B'},{id:'s3',name:'Fixture Student C'}],
    exams:empty?[]:[{id:'e1',name:'Fixture Exam A'},{id:'e2',name:'Fixture Exam B'}],
    client:{rpc:async(name,args)=>{calls.push({name,args});return{data:overview};}}};
  vm.runInNewContext(fs.readFileSync('ogretmen-ajandasi/veli-paylasim.js','utf8'),{window,document,console,Map});
  window.KemalAgendaFamily.mount({context:()=>context,save:async()=>true});
  document.getElementById('familyShareBtn').click();await new Promise(setImmediate);
  const $=selector=>document.querySelector(selector);
  function check(selector,checked){const input=$(selector);input.checked=checked;input.dispatchEvent(new window.Event('change',{bubbles:true}));}
  const chosen=kind=>Array.from(document.querySelectorAll(`[data-family-${kind}]:checked`),x=>x.value);
  return{$,check,chosen,calls,document};
}

test('student master checkbox supports all, none and a partial individual selection with accurate counts',async()=>{
  const h=await harness();
  assert.equal(h.$('[data-family-select-all="student"]').indeterminate,true);
  assert.equal(h.$('[data-family-selection-count="student"]').textContent,'1 / 3 seçili');
  h.check('[data-family-select-all="student"]',true);
  assert.deepEqual(h.chosen('student'),['s1','s2','s3']);assert.equal(h.$('[data-family-select-all="student"]').indeterminate,false);
  h.check('[data-family-student][value="s2"]',false);
  assert.deepEqual(h.chosen('student'),['s1','s3']);assert.equal(h.$('[data-family-select-all="student"]').checked,false);assert.equal(h.$('[data-family-select-all="student"]').indeterminate,true);
  h.check('[data-family-select-all="student"]',false);
  assert.deepEqual(h.chosen('student'),[]);assert.equal(h.$('[data-family-selection-count="student"]').textContent,'0 / 3 seçili');
  h.check('[data-family-student][value="s2"]',true);assert.deepEqual(h.chosen('student'),['s2']);
  assert.deepEqual(h.calls.map(x=>x.name),['agenda_family_teacher'],'selection alone never publishes or approves');
});
test('bulk student selection uses only approved recipients and preserves a manually excluded parent',async()=>{
  const h=await harness();h.check('[data-family-recipient][value="p1"]',false);
  h.check('[data-family-select-all="student"]',true);
  assert.deepEqual(h.chosen('recipient'),['p2']);
  assert.equal(h.$('[data-family-recipient][value="pending"]'),null);assert.equal(h.$('[data-family-recipient][value="foreign"]'),null);
  h.check('[data-family-select-all="student"]',false);assert.deepEqual(h.chosen('recipient'),[]);
  h.check('[data-family-student][value="s1"]',true);assert.equal(h.$('[data-family-recipient][value="p1"]').checked,false);
});
test('exam bulk selection is independent from students and supports individual exclusions',async()=>{
  const h=await harness();h.check('[data-family-select-all="exam"]',true);
  assert.deepEqual(h.chosen('exam'),['e1','e2']);assert.equal(h.$('[data-family-selection-count="exam"]').textContent,'2 / 2 seçili');
  h.check('[data-family-exam][value="e1"]',false);assert.equal(h.$('[data-family-select-all="exam"]').indeterminate,true);
  h.check('[data-family-select-all="exam"]',false);assert.deepEqual(h.chosen('exam'),[]);assert.deepEqual(h.chosen('student'),['s1']);
});
test('all-student context initializes the master checkbox and empty lists disable bulk selection',async()=>{
  const all=await harness({selectedStudent:'__all__'});assert.equal(all.$('[data-family-select-all="student"]').checked,true);
  const empty=await harness({empty:true});
  for(const kind of ['student','exam']){assert.equal(empty.$(`[data-family-select-all="${kind}"]`).disabled,true);assert.equal(empty.$(`[data-family-selection-count="${kind}"]`).textContent,'0 / 0 seçili');}
});
