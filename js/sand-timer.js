(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SandTimer=api;
})(typeof window==='object'?window:this,function(){
  'use strict';
  const clamp=x=>Math.max(0,Math.min(1,Number(x)||0));
  function radius(y){return 7+87*Math.pow(Math.sin(Math.max(0,Math.min(1,(202-y)/154))*Math.PI/2),.8);}
  const upperRows=Array.from({length:155},(_,i)=>({y:48+i,r:radius(48+i)}));
  const capacity=upperRows.filter(row=>row.y>=65).reduce((sum,row)=>sum+2*row.r,0);
  function polygon(rows){
    if(!rows.length)return '';
    return 'M'+rows.map(row=>(150-row.r).toFixed(2)+' '+row.y.toFixed(2)).join(' L')+' L'+rows.slice().reverse().map(row=>(150+row.r).toFixed(2)+' '+row.y.toFixed(2)).join(' L')+' Z';
  }
  function geometry(remaining){
    const ratio=clamp(remaining),target=capacity*ratio;
    let area=0,cut=203;
    for(let i=upperRows.length-1;i>=0;i--){area+=2*upperRows[i].r;if(area>=target){cut=upperRows[i].y;break;}}
    const upper=ratio===0?'':polygon(upperRows.filter(row=>row.y>=cut));
    const bottomTarget=capacity*(1-ratio);
    let low=200,high=368;
    for(let step=0;step<20;step++){
      const apex=(low+high)/2;
      let volume=0;
      for(let y=214;y<=368;y++)volume+=2*Math.min(radius(416-y),Math.max(0,(y-apex)/.52));
      if(volume>bottomTarget)low=apex;else high=apex;
    }
    const apex=(low+high)/2;
    const rows=[];
    for(let y=214;y<=368;y++){const r=Math.min(radius(416-y),Math.max(0,(y-apex)/.52));if(r>0)rows.push({y,r});}
    return {upper,lower:bottomTarget===0?'':polygon(rows),apex,remaining:ratio};
  }
  const glassPath='M56 48 Q46 92 67 132 C83 160 139 186 143 202 L143 214 C137 242 82 260 67 292 Q46 330 56 368 L244 368 Q254 330 233 292 C217 260 163 236 157 214 L157 202 C161 184 217 160 233 132 Q254 92 244 48 Z';
  const random=i=>{const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n);};
  function wallRows(){
    const points=[];
    function curve(p,quadratic){
      for(let i=0;i<=240;i++){
        const t=i/240,u=1-t;
        const weights=quadratic?[u*u,2*u*t,t*t]:[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
        points.push({x:p.reduce((sum,v,j)=>sum+v[0]*weights[j],0),y:p.reduce((sum,v,j)=>sum+v[1]*weights[j],0)});
      }
    }
    curve([[244,48],[254,92],[233,132]],true);
    curve([[233,132],[217,160],[161,184],[157,202]],false);
    points.push({x:157,y:214});
    curve([[157,214],[163,236],[217,260],[233,292]],false);
    curve([[233,292],[254,330],[244,368]],true);
    points.sort((a,b)=>a.y-b.y);
    return Array.from({length:321},(_,i)=>{
      const y=i+48;let j=0;while(j<points.length-2&&points[j+1].y<y)j++;
      const a=points[j],b=points[j+1],t=(y-a.y)/Math.max(.00001,b.y-a.y);
      return {y,r:a.x+(b.x-a.x)*t-150-1};
    });
  }
  const walls=wallRows(),dx=.85,dy=.62;
  function columns(start,end){
    return Array.from({length:237},(_,i)=>{
      const x=49+i*dx,rows=walls.filter(row=>row.y>=start&&row.y<=end&&Math.abs(x-150)<row.r);
      return {x,top:rows.length?rows[0].y:400,bottom:rows.length?rows.at(-1).y:0};
    });
  }
  const topColumns=columns(65,202),bottomColumns=columns(214,367);
  const grainCount=Math.floor(topColumns.reduce((sum,c)=>sum+Math.max(0,c.bottom-c.top),0)/dy);
  let sharedBed;
  function granularBed(){
    if(sharedBed)return sharedBed;
    const surface=bottomColumns.map(c=>c.bottom),grains=[];
    // Each deposited grain rolls downhill until neighbouring support reaches its repose slope.
    for(let i=0;i<grainCount;i++){
      let c=119+Math.floor(random(i)*7)-3;
      for(let step=0;step<237;step++){
        const left=c-1,right=c+1;
        const choices=[left,right].filter(j=>j>=0&&j<237&&surface[j]-dy>=bottomColumns[j].top);
        if(random(i+step+777)>.5)choices.reverse();
        const next=choices.sort((a,b)=>surface[b]-surface[a])[0];
        if(next===undefined||surface[next]<=surface[c]+dy*.8)break;
        c=next;
      }
      if(surface[c]-dy<bottomColumns[c].top){
        c=surface.reduce((best,y,j)=>y-dy>=bottomColumns[j].top&&(best<0||y>surface[best])?j:best,-1);
        if(c<0)break;
      }
      surface[c]-=dy;
      grains.push({column:c,x:bottomColumns[c].x+(random(i+43)-.5)*dx,y:surface[c]+dy*.35,seed:i});
    }
    sharedBed={grains,columns:bottomColumns,dx,dy};return sharedBed;
  }
  function upperSurface(remaining){
    const ratio=clamp(remaining),depth=ratio>0&&ratio<1?9*Math.sin(Math.PI*ratio):0;
    let lo=48,hi=203;
    function level(c,cut){return Math.max(c.top,cut+depth*Math.exp(-Math.pow((c.x-150)/24,2)));}
    const full=topColumns.reduce((sum,c)=>sum+Math.max(0,c.bottom-c.top),0);
    for(let i=0;i<18;i++){
      const cut=(lo+hi)/2,volume=topColumns.reduce((sum,c)=>sum+Math.max(0,c.bottom-level(c,cut)),0);
      if(volume>full*ratio)lo=cut;else hi=cut;
    }
    return topColumns.map(c=>({x:c.x,y:Math.min(c.bottom,level(c,(lo+hi)/2)),bottom:c.bottom}));
  }
  function streamGrains(seconds,impact,count=90){
    const gravity=520,height=Math.max(1,impact-211),flight=Math.sqrt(2*height/gravity);
    return Array.from({length:count},(_,i)=>{
      const age=((seconds+random(i+500)*flight)%flight+flight)%flight;
      return {x:150+(random(i+700)-.5)*(1.8+age*4)+Math.sin(age*8+i)*.25,y:211+gravity*age*age/2,seed:i};
    });
  }
  function grainColor(hex,mode,t,seed){
    const n=parseInt(hex.slice(1),16),base=[n>>16,(n>>8)&255,n&255];
    const variance=.76+random(seed+901)*.42;
    if(mode==='single')return 'rgb('+base.map(v=>Math.min(255,Math.round(v*variance))).join(',')+')';
    const max=Math.max(...base)/255,min=Math.min(...base)/255,d=max-min;
    let hue=d===0?.1:max===base[0]/255?((base[1]-base[2])/255/d)%6:max===base[1]/255?(base[2]-base[0])/255/d+2:(base[0]-base[1])/255/d+4;
    if(d)hue/=6;
    const wave=Math.sin(t*22)*.035+Math.sin(t*61)*.008;
    hue=((hue+(mode==='rainbow'?t*.82:Math.sin(t*19)*.13))%1+1)%1;
    return 'hsl('+(hue*360).toFixed(1)+' '+(mode==='rainbow'?60:48)+'% '+(53+wave*100+(random(seed+333)-.5)*22).toFixed(1)+'%)';
  }
  function particleRenderer(host,canvas){
    if(!canvas||!canvas.getContext)return null;
    let ctx;try{ctx=canvas.getContext('2d');}catch(error){return null;}
    if(!ctx)return null;
    const doc=host.ownerDocument,scale=2.5,bed=granularBed();
    function layer(){const c=doc.createElement('canvas');c.width=750;c.height=1050;return c;}
    const upper=layer(),lower=layer(),topCtx=upper.getContext('2d'),bottomCtx=lower.getContext('2d');
    canvas.width=750;canvas.height=1050;ctx.scale(scale,scale);
    topCtx.scale(scale,scale);bottomCtx.scale(scale,scale);
    host.dataset.sandRenderer='particles';
    let appearance='',painted=0,surface=bed.columns.map(c=>c.bottom),colors=[],lastFrame='',profile=[];
    function paint(context,x,y,seed,t){
      const color=colors[Math.floor(clamp(t)*255)*12+seed%12];
      context.fillStyle=color;
      context.fillRect(x,y,.58+random(seed+23)*.49,.43+random(seed+77)*.33);
    }
    function rebuild(color,mode){
      colors=[];
      for(let i=0;i<256;i++)for(let s=0;s<12;s++)colors.push(grainColor(color,mode,i/255,s));
      topCtx.clearRect(0,0,300,420);bottomCtx.clearRect(0,0,300,420);painted=0;surface=bed.columns.map(c=>c.bottom);
      let seed=0;
      for(const c of topColumns)for(let y=c.top;y<c.bottom;y+=dy){
        paint(topCtx,c.x+(random(seed+13)-.5)*dx,y,seed++,1-(y-65)/138);
      }
    }
    return {render(ratio,flowing,phase){
      const color=/^#[0-9a-f]{6}$/i.test(host.dataset.sandColor||'')?host.dataset.sandColor:'#dda948';
      const mode=['single','layered','rainbow'].includes(host.dataset.sandPalette)?host.dataset.sandPalette:'single';
      const nextAppearance=color+mode;
      if(appearance!==nextAppearance){appearance=nextAppearance;rebuild(color,mode);lastFrame='';}
      const target=Math.floor((1-ratio)*bed.grains.length),key=target+':'+(flowing?Math.floor(phase/24):'still');
      if(key===lastFrame)return;lastFrame=key;
      if(target<painted){bottomCtx.clearRect(0,0,300,420);painted=0;surface=bed.columns.map(c=>c.bottom);}
      for(;painted<target;painted++){
        const p=bed.grains[painted];paint(bottomCtx,p.x,p.y,p.seed,painted/bed.grains.length);surface[p.column]=p.y;
      }
      profile=upperSurface(ratio);ctx.clearRect(0,0,300,420);ctx.save();
      if(typeof Path2D!=='undefined')ctx.clip(new Path2D(glassPath));
      if(ratio>0){
        ctx.save();ctx.beginPath();
        profile.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});
        ctx.lineTo(251,204);ctx.lineTo(49,204);ctx.closePath();ctx.clip();ctx.drawImage(upper,0,0,300,420);ctx.restore();
      }
      ctx.drawImage(lower,0,0,300,420);
      if(flowing){
        const seconds=phase/1000,impact=surface[119],progress=1-ratio;
        const duration=progress>.00001?seconds/progress:300,rate=bed.grains.length/Math.max(1,duration);
        for(const p of streamGrains(seconds,impact,Math.max(35,Math.min(180,Math.round(rate*.65)))))paint(ctx,p.x,p.y,p.seed,progress);
        // Rebounding grains settle onto the mound and roll down its two flanks.
        for(let i=0;i<25;i++){
          const age=(seconds*.95+random(i+111))%.52,side=i%2?1:-1;
          const x=150+side*(age*20+age*age*25),column=Math.max(0,Math.min(236,Math.round((x-49)/dx)));
          const y=Math.min(surface[column],impact-age*(10+random(i)*24)+190*age*age);
          paint(ctx,x,y,i+700,progress);
        }
        for(let i=0;i<22;i++){
          const age=(seconds*.7+random(i+881))%1,c=119+Math.round((i%2?1:-1)*(1-age)*33);
          const p=profile[c];if(p.y<p.bottom-2)paint(ctx,p.x,p.y-.4,i+800,progress);
        }
      }
      ctx.restore();
    }};
  }
  function markup(){return `<svg viewBox="0 0 300 420" class="sand-glass" role="img" aria-label="Kum saati">
    <defs>
      <linearGradient id="sandFrame"><stop stop-color="#493226"/><stop offset=".2" stop-color="var(--sand-frame-light,#d3aa70)"/><stop offset=".5" stop-color="var(--sand-frame,#88603f)"/><stop offset=".8" stop-color="var(--sand-frame-light,#d3aa70)"/><stop offset="1" stop-color="#493226"/></linearGradient>
      <linearGradient id="sandGlass"><stop stop-color="#b1dbf640"/><stop offset=".25" stop-color="#ffffff09"/><stop offset=".7" stop-color="#a1dcf516"/><stop offset="1" stop-color="#b1dbf650"/></linearGradient>
      <linearGradient id="sandFill" x1="0" y1="0" x2="1" y2="0"><stop stop-color="var(--sand-color,#dda948)" stop-opacity=".65"/><stop offset=".3" stop-color="var(--sand-color,#dda948)"/><stop offset=".8" stop-color="var(--sand-color,#dda948)"/><stop offset="1" stop-color="var(--sand-color,#dda948)" stop-opacity=".6"/></linearGradient>
      <filter id="sandNoise"><feTurbulence baseFrequency="1.7" numOctaves="2" seed="7" result="noise"/><feComposite in="noise" in2="SourceGraphic" operator="in"/></filter>
      <clipPath id="sandInterior"><path d="M56 48 Q46 92 67 132 C83 160 139 186 143 202 L143 214 C137 242 82 260 67 292 Q46 330 56 368 L244 368 Q254 330 233 292 C217 260 163 236 157 214 L157 202 C161 184 217 160 233 132 Q254 92 244 48 Z"/></clipPath>
    </defs>
    <ellipse cx="150" cy="399" rx="123" ry="10" fill="#0b19241a"/>
    <g class="sand-frame"><rect x="22" y="31" width="12" height="352" rx="6" fill="url(#sandFrame)"/><rect x="266" y="31" width="12" height="352" rx="6" fill="url(#sandFrame)"/><rect x="12" y="18" width="276" height="27" rx="10" fill="url(#sandFrame)"/><rect x="12" y="373" width="276" height="27" rx="10" fill="url(#sandFrame)"/><path d="M28 24 H272 M28 380 H272" stroke="#fff" stroke-opacity=".33" stroke-linecap="round"/></g>
    <path d="M56 48 Q46 92 67 132 C83 160 139 186 143 202 L143 214 C137 242 82 260 67 292 Q46 330 56 368 L244 368 Q254 330 233 292 C217 260 163 236 157 214 L157 202 C161 184 217 160 233 132 Q254 92 244 48 Z" fill="url(#sandGlass)" stroke="#97baca" stroke-width="2"/>
    <g clip-path="url(#sandInterior)">
      <path id="sandUpper" fill="url(#sandFill)"/><path id="sandLower" fill="url(#sandFill)"/>
      <path id="sandUpperGrain" fill="#fff" opacity=".2" filter="url(#sandNoise)"/><path id="sandLowerGrain" fill="#fff" opacity=".2" filter="url(#sandNoise)"/>
      <path id="sandStream" d="M150 200 V365" fill="none" stroke="var(--sand-color,#dda948)" stroke-width="2" stroke-linecap="round"/>
      <g id="sandParticles" fill="var(--sand-color,#dda948)"></g>
    </g>
    <path d="M66 58 Q60 99 80 129 M220 286 Q241 328 233 357" fill="none" stroke="white" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>
    <path d="M76 61 Q70 94 81 112 M225 61 Q230 101 217 128" fill="none" stroke="white" stroke-opacity=".23" stroke-width="9" stroke-linecap="round"/>
  </svg><canvas class="sand-grain-canvas" aria-hidden="true"></canvas>
  <svg viewBox="0 0 300 420" class="sand-glass-front" aria-hidden="true"><path d="${glassPath}" fill="none" stroke="#92b3c3" stroke-opacity=".65" stroke-width="1.3"/>
    <path d="M62 58 Q56 98 77 130 M223 285 Q243 327 235 358" fill="none" stroke="white" stroke-opacity=".58" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M72 58 Q65 96 81 122 M226 59 Q232 100 217 129" fill="none" stroke="white" stroke-opacity=".19" stroke-width="8" stroke-linecap="round"/>
  </svg>`;}
  function create(host){
    host.innerHTML=markup();
    const q=id=>host.querySelector('#'+id);
    let renderer;
    let last='',lastProgress=-1;
    return {update(remaining,running,phase){
      if(renderer===undefined)renderer=particleRenderer(host,host.querySelector('canvas'));
      const ratio=clamp(remaining),key=Math.round(ratio*1000);
      if(key!==lastProgress){
        const g=geometry(ratio);lastProgress=key;
        for(const suffix of ['','Grain']){q('sandUpper'+suffix).setAttribute('d',g.upper);q('sandLower'+suffix).setAttribute('d',g.lower);}
        q('sandStream').setAttribute('d','M150 201 V'+Math.max(217,g.apex+3).toFixed(2));
        host.dataset.remaining=ratio.toFixed(4);
      }
      const flowing=running&&ratio>0&&ratio<1,frame=flowing?Math.floor(phase/90):0,frameKey=flowing+':'+frame+':'+key;
      if(renderer)renderer.render(ratio,flowing,phase);
      q('sandStream').style.display=flowing?'':'none';
      if(frameKey!==last){
        last=frameKey;
        q('sandParticles').innerHTML=flowing?Array.from({length:10},(_,i)=>'<circle cx="'+(150+Math.sin(i*5.3+frame)*2).toFixed(2)+'" cy="'+(215+(i*14+frame*7)%130)+'" r="'+(i%2?.9:1.25)+'"/>').join(''):'';
      }
    }};
  }
  return {geometry,create,granularBed,upperSurface,streamGrains,grainColor};
});
