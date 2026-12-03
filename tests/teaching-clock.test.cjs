const {test}=require('node:test');
const assert=require('node:assert/strict');
const clock=require('../js/teaching-clock');
const sand=require('../js/sand-timer');
test('minute hand moves the hour hand continuously and crosses noon and midnight',()=>{
  const noon=clock.moveHand(11*60+55,'minute',60);
  assert.equal(noon,725);
  assert.equal(clock.parts(noon).hour,12);
  assert.equal(clock.parts(noon).period,'pm');
  assert.equal(clock.parts(noon).hourAngle,2.5);
  assert.equal(clock.parts(clock.moveHand(23*60+59,'minute',6)).hour,0);
  assert.equal(clock.parts(clock.moveHand(0,'minute',-6)).hour,23);
});
test('pointer angular seam is smooth and period selection preserves clock face',()=>{
  assert.equal(clock.angleDelta(359,1),2);
  assert.equal(clock.angleDelta(1,359),-2);
  assert.equal(clock.parts(clock.moveHand(540,'hour',30)).hour,10);
  assert.equal(clock.setPeriod(9*60+25,'pm'),21*60+25);
  assert.equal(clock.setPeriod(12*60,'am'),0);
});
test('sand paths have bounded states and a rising lower pile',()=>{
  const full=sand.geometry(1),half=sand.geometry(.5),empty=sand.geometry(0);
  assert.equal(full.lower,'');assert.notEqual(full.upper,'');
  assert.equal(empty.upper,'');assert.notEqual(empty.lower,'');
  assert.ok(full.apex>half.apex&&half.apex>empty.apex);
  assert.equal(sand.geometry(-20).remaining,0);
  assert.equal(sand.geometry(20).remaining,1);
});
test('minute hints and digital readout can be hidden without changing the teaching time',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),{parseHTML}=require('linkedom');
  const {window,document}=parseHTML(fs.readFileSync('ogretmen/saat-ogretimi.html','utf8'));
  for(const select of document.querySelectorAll('select'))Object.defineProperty(select,'value',{writable:true,value:select.querySelector('option').value});
  const context={window,document,localStorage:{getItem:()=>null,setItem(){}},requestAnimationFrame:()=>1,cancelAnimationFrame(){},setTimeout:()=>1};
  vm.createContext(context);vm.runInContext(fs.readFileSync('js/teaching-clock.js','utf8'),context);
  const hints=document.getElementById('showMinuteHints'),digital=document.getElementById('showClockDigital');
  for(const input of [hints,digital]){input.checked=false;input.dispatchEvent(new window.Event('change'));}
  assert.equal(document.getElementById('minuteHints').hasAttribute('hidden'),true);
  assert.equal(document.getElementById('clockDigital').hidden,true);
  assert.equal(document.getElementById('clockDigital').textContent,'09:00');
  hints.checked=true;hints.dispatchEvent(new window.Event('change'));
  assert.equal(document.getElementById('minuteHints').hasAttribute('hidden'),false);
});
