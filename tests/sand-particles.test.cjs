const {test}=require('node:test');
const assert=require('node:assert/strict');
const sand=require('../js/sand-timer');

test('sand bed deposits individual supported grains inside the glass',()=>{
  const bed=sand.granularBed(),heights=bed.columns.map(c=>c.bottom);
  assert.ok(bed.grains.length>20000);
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
  for(const p of grains){assert.ok(p.y>=sand.NECK&&p.y<=320);assert.ok(Math.abs(p.x-150)<6);}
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
    scale(){},translate(){},rotate(){},fill(){},clearRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},
    fillRect(){assert.match(this.fillStyle,/^(rgb|hsl)\(/);fills++;},drawImage(){draws++;}
  };};
  const host=document.getElementById('sand');host.dataset.sandPalette='rainbow';
  const timer=sand.create(host);timer.update(1,false);
  assert.equal(host.dataset.sandRenderer,'particles');assert.ok(fills>20000);
  timer.update(.5,true);const playing=fills;assert.ok(draws>0);
  timer.update(.5,false);const paused=fills;
  timer.update(.5,false);assert.equal(fills,paused);assert.ok(paused>=playing);
  timer.update(1,false);assert.equal(host.dataset.remaining,'1.0000');
  host.dataset.sandColor='#4499bb';timer.update(1,false);assert.ok(fills>paused);
});
test('sand reaches the neck without a gap and the stream leaves at full neck width',()=>{
  for(const ratio of [1,.5,.05]){
    const middle=sand.upperSurface(ratio)[119];
    assert.ok(middle.y<middle.bottom);assert.ok(sand.NECK-middle.bottom<1);
  }
  assert.ok(sand.streamRadius(sand.NECK)>=sand.radius(sand.NECK)-1);
  assert.ok(sand.streamRadius(sand.NECK+100)<sand.streamRadius(sand.NECK));
  assert.equal(sand.streamGrains(0,320,400).some(p=>p.y<sand.NECK+4),true);
});
test('turning the glass keeps the sand inside, preserves its amount and ends as a full upper bulb',()=>{
  const area=points=>Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y;},0)/2);
  const start=area(sand.flipOutline(0));
  for(const progress of [0,.25,.5,.75,1]){
    const outline=sand.flipOutline(progress);
    for(const p of outline)assert.ok(Math.abs(p.x-150)<=sand.radius(p.y)+.01&&p.y>=sand.NECK-.01&&p.y<=sand.BOTTOM+.01);
    assert.ok(Math.abs(area(outline)/start-1)<.05,'progress '+progress);
  }
  // 180° sonunda kum boğaza yaslanır; yüzey, dolu üst haznenin seviyesindedir.
  const deepest=Math.max(...sand.flipOutline(1).map(p=>p.y));
  assert.ok(Math.abs((2*sand.NECK-deepest)-sand.FULL_LEVEL)<3);
});
test('restarting an empty timer turns the glass; a mid-run reset or a reopened view does not',()=>{
  const {parseHTML}=require('linkedom'),{document,window}=parseHTML('<div id="sand"></div>');
  let now=0,next=null;
  window.performance={now:()=>now};window.requestAnimationFrame=fn=>{next=fn;return 1;};
  Object.defineProperty(document,'defaultView',{configurable:true,value:window});Object.defineProperty(document,'hidden',{configurable:true,value:false});
  const states=[],host=document.getElementById('sand'),timer=sand.create(host);
  timer.setSolid({draw:state=>states.push(state)});
  const last=()=>states.at(-1),frame=ms=>{now+=ms;const fn=next;next=null;if(fn)fn();};
  timer.update(1,true);assert.equal(timer.flipDelay(),0);assert.equal(last().flip,null);
  now+=5000;timer.update(.5,true);timer.update(1,false);assert.equal(last().flip,null);
  timer.update(0,false);assert.equal(timer.flipDelay(),sand.FLIP_MS);
  timer.update(1,true);assert.equal(last().flip,0);
  frame(sand.FLIP_MS/2);assert.ok(last().flip>.4&&last().flip<.6);assert.equal(last().flowing,false);
  frame(sand.FLIP_MS);assert.equal(last().flip,null);assert.equal(last().flowing,true);
  timer.update(0,false);timer.snap();assert.equal(timer.flipDelay(),0);
  timer.update(1,false);assert.equal(last().flip,null);
});
test('3D sections conserve sand volume and stay inside the glass',()=>{
  const solid=require('../js/sand-timer-3d.js');
  const volume=rings=>Math.abs(rings.reduce((sum,p,i)=>{const q=rings[(i+1)%rings.length];return sum+(p[0]*p[0]+p[0]*q[0]+q[0]*q[0])/3*(q[1]-p[1]);},0));
  for(const ratio of [1,.75,.5,.25,.1]){
    const upper=solid.upperSection(ratio),lower=solid.lowerSection(1-ratio);
    for(const section of [upper,lower]){
      const rings=section.wall.concat(section.face,[[0,section.wall[0][1]]]);
      for(const [d,y] of rings)assert.ok(d<=sand.radius(y)+.01);
      assert.ok(Math.abs(volume(rings)/solid.upperVolume/ratio-1)<.06,ratio+': '+volume(rings)/solid.upperVolume);
    }
  }
});
