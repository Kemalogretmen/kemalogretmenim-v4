const {test}=require('node:test');
const assert=require('node:assert/strict');
const sand=require('../js/sand-timer');

test('sand bed deposits individual supported grains inside the glass',()=>{
  const bed=sand.granularBed(),heights=bed.columns.map(c=>c.bottom);
  assert.ok(bed.grains.length>30000);
  assert.equal(sand.granularBed(),bed);
  for(const grain of bed.grains){
    const column=bed.columns[grain.column];
    assert.ok(Number.isFinite(grain.x)&&Number.isFinite(grain.y));
    assert.ok(grain.y>=column.top&&grain.y<=column.bottom);
    assert.ok(Math.abs(heights[grain.column]-grain.y-bed.dy*.65)<.001);
    heights[grain.column]=grain.y-bed.dy*.35;
  }
});
test('upper hopper volume follows remaining time with a shallow central funnel',()=>{
  const full=sand.upperSurface(1),volume=profile=>profile.reduce((sum,c)=>sum+Math.max(0,c.bottom-c.y),0);
  for(const ratio of [.9,.5,.1,0]){
    const profile=sand.upperSurface(ratio);
    assert.ok(Math.abs(volume(profile)/volume(full)-ratio)<.0001);
    for(const [i,p] of profile.entries())assert.ok(p.y>=full[i].y-.001);
  }
  const half=sand.upperSurface(.5);
  assert.ok(half[119].y>half[99].y);
});
test('falling particles use gravity, remain in the stream, and never pass through the pile',()=>{
  const grains=sand.streamGrains(1.5,320,160);
  assert.equal(grains.length,160);
  for(const p of grains){assert.ok(p.y>=211&&p.y<=320);assert.ok(Math.abs(p.x-150)<5);}
  const y=seconds=>sand.streamGrains(seconds,367,1)[0].y;
  let accelerated=false;
  for(let t=0;t<.5;t+=.01){
    const a=y(t),b=y(t+.01),c=y(t+.02);
    if(b>a&&c>b){assert.ok(c-b>b-a);accelerated=true;}
  }
  assert.ok(accelerated);
});
test('particle renderer uses non-repeating grains, freezes on pause and rebuilds after reset',()=>{
  const {parseHTML}=require('linkedom'),{document,window}=parseHTML('<div id="sand"></div>');
  let fills=0,draws=0;
  window.HTMLCanvasElement.prototype.getContext=function(){return {
    scale(){},clearRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},
    fillRect(){assert.match(this.fillStyle,/^(rgb|hsl)\(/);fills++;},drawImage(){draws++;}
  };};
  const host=document.getElementById('sand');host.dataset.sandPalette='rainbow';
  const timer=sand.create(host);timer.update(1,false,0);
  assert.equal(host.dataset.sandRenderer,'particles');assert.ok(fills>30000);
  timer.update(.5,true,5000);const playing=fills;assert.ok(draws>0);
  timer.update(.5,false,5000);const paused=fills;
  timer.update(.5,false,9000);assert.equal(fills,paused);assert.ok(paused>=playing);
  timer.update(1,false,0);assert.equal(host.dataset.remaining,'1.0000');
  host.dataset.sandColor='#4499bb';timer.update(1,false,0);assert.ok(fills>paused);
});
