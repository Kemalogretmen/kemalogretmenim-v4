(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else { root.TeachingClock=api; api.mount(); }
})(typeof window==='object'?window:this,function(){
  'use strict';
  const wrap=(value,base)=>((value%base)+base)%base;
  function parts(minutes){const total=wrap(Math.round(minutes),1440);return {hour:Math.floor(total/60),minute:total%60,period:total>=720?'pm':'am',hourAngle:wrap(minutes,720)/2,minuteAngle:wrap(minutes,60)*6};}
  function angleDelta(from,to){return wrap(to-from+180,360)-180;}
  function moveHand(minutes,hand,delta){return minutes+delta*(hand==='minute'?1/6:2);}
  function setPeriod(minutes,period){return wrap(Math.round(minutes),720)+(period==='pm'?720:0);}
  const pad=n=>String(n).padStart(2,'0');
  function mount(){
    if(typeof document==='undefined'||!document.getElementById('teachingClock'))return;
    const el=id=>document.getElementById(id), svg=el('teachingClock');
    let state={minutes:9*60,numerals:'numbers',hints:true,theme:'classic',digital:true},drag=null,playing=false,frame=0,anchor=0,base=0;
    try {const saved=JSON.parse(localStorage.getItem('kemal_teaching_clock_v1'))||{};for(const key of ['minutes','numerals','hints','theme','digital'])if(typeof saved[key]===typeof state[key])state[key]=saved[key];}catch(error){}
    if(!Number.isFinite(state.minutes))state.minutes=540;
    if(!['numbers','roman','ticks','dots'].includes(state.numerals))state.numerals='numbers';
    if(!['classic','sunshine','owl','space'].includes(state.theme))state.theme='classic';
    function save(){try{localStorage.setItem('kemal_teaching_clock_v1',JSON.stringify(state));}catch(error){}}
    function render(){
      const p=parts(state.minutes), time=pad(p.hour)+':'+pad(p.minute);
      el('hourHand').setAttribute('transform','rotate('+p.hourAngle+' 220 220)');
      el('minuteHand').setAttribute('transform','rotate('+p.minuteAngle+' 220 220)');
      svg.setAttribute('aria-label','Saat '+time+'. Akrep ve yelkovanı sürükleyin.');
      for(const [id,value,max] of [['hourHand',p.hour%12,11],['minuteHand',p.minute,59]]){
        const hand=el(id);hand.setAttribute('aria-valuenow',value);hand.setAttribute('aria-valuemax',max);hand.setAttribute('aria-valuetext',time);
      }
      el('clockDigital').textContent=time;el('clockDigital').hidden=!state.digital;
      el('clockPeriod').value=p.period;el('clockTheme').value=state.theme;el('clockNumerals').value=state.numerals;
      el('showClockDigital').checked=state.digital;el('showMinuteHints').checked=state.hints;
      el('clockPeriodName').textContent=p.period==='pm'?'Öğleden sonra':'Öğleden önce';
      el('clockScene').dataset.clockTheme=state.theme;
      el('minuteHints').toggleAttribute('hidden',!state.hints);
    }
    function drawDial(){
      const roman=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
      let dial='',hints='',ticks='';
      for(let i=0;i<60;i++){
        const a=i*Math.PI/30,major=i%5===0;
        ticks+='<line x1="'+(220+Math.sin(a)*(major?166:174))+'" y1="'+(220-Math.cos(a)*(major?166:174))+'" x2="'+(220+Math.sin(a)*180)+'" y2="'+(220-Math.cos(a)*180)+'" class="'+(major?'major-tick':'minor-tick')+'"/>';
      }
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,x=220+Math.sin(a)*145,y=220-Math.cos(a)*145;
        if(state.numerals==='numbers'||state.numerals==='roman')dial+='<text x="'+x+'" y="'+y+'">'+(state.numerals==='roman'?roman[i]:(i||12))+'</text>';
        if(state.numerals==='dots')dial+='<circle cx="'+x+'" cy="'+y+'" r="4"/>';
        hints+='<text x="'+(220+Math.sin(a)*201)+'" y="'+(220-Math.cos(a)*201)+'">'+(i===0?'00':pad(i*5))+'</text>';
      }
      el('clockTicks').innerHTML=ticks;el('clockNumbers').innerHTML=dial;el('minuteHints').innerHTML=hints;
    }
    function stop(){playing=false;cancelAnimationFrame(frame);el('clockAdvance').textContent='Zamanı ilerlet';el('clockAdvance').setAttribute('aria-pressed','false');save();}
    function change(value){stop();state.minutes=value;render();save();}
    function pointerAngle(evt){const r=svg.getBoundingClientRect();return Math.atan2(evt.clientX-r.left-r.width/2,-(evt.clientY-r.top-r.height/2))*180/Math.PI;}
    for(const [id,hand] of [['hourHand','hour'],['minuteHand','minute']]){
      const handle=el(id);
      handle.addEventListener('pointerdown',evt=>{
        if(evt.button>0||drag)return;evt.preventDefault();stop();drag={id:evt.pointerId,hand,angle:pointerAngle(evt),minutes:state.minutes};
        handle.setPointerCapture(evt.pointerId);handle.classList.add('is-dragging');
      });
      handle.addEventListener('pointermove',evt=>{
        if(!drag||drag.id!==evt.pointerId)return;evt.preventDefault();
        const next=pointerAngle(evt);drag.minutes=moveHand(drag.minutes,drag.hand,angleDelta(drag.angle,next));drag.angle=next;
        state.minutes=Math.round(drag.minutes);render();
      });
      function release(evt){if(!drag||evt.pointerId!==drag.id)return;drag=null;handle.classList.remove('is-dragging');save();try{handle.releasePointerCapture(evt.pointerId);}catch(error){}}
      handle.addEventListener('pointerup',release);handle.addEventListener('pointercancel',release);
      handle.addEventListener('lostpointercapture',release);
      handle.addEventListener('keydown',evt=>{
        const direction={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[evt.key];if(!direction)return;
        evt.preventDefault();change(state.minutes+direction*(hand==='hour'?60:evt.shiftKey?5:1));
      });
    }
    svg.addEventListener('contextmenu',evt=>evt.preventDefault());
    document.querySelectorAll('[data-clock-step]').forEach(btn=>btn.addEventListener('click',()=>change(state.minutes+Number(btn.dataset.clockStep))));
    el('clockPeriod').addEventListener('change',evt=>change(setPeriod(state.minutes,evt.target.value)));
    el('clockNumerals').addEventListener('change',evt=>{state.numerals=evt.target.value;drawDial();render();save();});
    el('clockTheme').addEventListener('change',evt=>{state.theme=evt.target.value;render();save();});
    for(const [id,key] of [['showClockDigital','digital'],['showMinuteHints','hints']])el(id).addEventListener('change',evt=>{state[key]=evt.target.checked;render();save();});
    el('clockReset').addEventListener('click',()=>change(540));
    el('clockAdvance').addEventListener('click',()=>{
      if(playing){stop();return;}
      playing=true;anchor=Date.now();base=state.minutes;el('clockAdvance').textContent='İlerlemeyi durdur';el('clockAdvance').setAttribute('aria-pressed','true');
      function advance(){if(!playing)return;state.minutes=Math.round(base+(Date.now()-anchor)/1000);render();frame=requestAnimationFrame(advance);}
      frame=requestAnimationFrame(advance);
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stop();});
    window.addEventListener('pagehide',stop);
    el('clockFullscreen').addEventListener('click',async()=>{
      const stage=el('teachingWorkspace');
      if(document.fullscreenElement){await document.exitFullscreen();return;}
      if(stage.classList.contains('clock-presentation')){stage.classList.remove('clock-presentation');return;}
      try{if(stage.requestFullscreen){await stage.requestFullscreen();return;}}catch(error){}
      stage.classList.add('clock-presentation');
    });
    function fullscreenLabel(){const active=document.fullscreenElement||el('teachingWorkspace').classList.contains('clock-presentation');el('clockFullscreen').textContent=active?'Küçült':'Tam ekran';}
    document.addEventListener('fullscreenchange',fullscreenLabel);
    el('clockFullscreen').addEventListener('click',()=>setTimeout(fullscreenLabel,100));
    document.addEventListener('keydown',evt=>{if(evt.key==='Escape'){el('teachingWorkspace').classList.remove('clock-presentation');fullscreenLabel();}});
    drawDial();render();
  }
  return {parts,angleDelta,moveHand,setPeriod,mount};
});
