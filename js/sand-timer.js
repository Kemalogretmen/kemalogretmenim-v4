(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SandTimer=api;
})(typeof window==='object'?window:this,function(){
  'use strict';
  /* Çizim birimi: 300 x 416. Cam 48-368 arasında, boğaz tam ortada (208). Üst ve alt
     hazne birbirinin 180° dönmüş hâlidir; bu yüzden saat çevrilince görüntü kaymaz. */
  const TOP=48,NECK=208,BOTTOM=368,CENTER=150,FULL_LEVEL=94,REPOSE=.58;
  const FLIP_MS=1700,GRAVITY=900,PLUG=216,EXIT_SPEED=85;
  const clamp=x=>Math.max(0,Math.min(1,Number(x)||0));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const random=i=>{const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n);};
  const glassPath='M150 48 H214 C238 48 248 66 248 92 C248 142 154.8 162 154.8 208 C154.8 254 248 274 248 324 C248 350 238 368 214 368 H86 C62 368 52 350 52 324 C52 274 145.2 254 145.2 208 C145.2 162 52 142 52 92 C52 66 62 48 86 48 Z';
  const wallCurve=(function(){
    const points=[];
    [[[214,48],[238,48],[248,66],[248,92]],[[248,92],[248,142],[154.8,162],[154.8,208]]].forEach(p=>{
      for(let i=0;i<=400;i++){
        const t=i/400,u=1-t,w=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];
        points.push({x:p.reduce((s,v,j)=>s+v[0]*w[j],0),y:p.reduce((s,v,j)=>s+v[1]*w[j],0)});
      }
    });
    return points;
  })();
  const upperRadius=(function(){
    const table=[];let j=0;
    for(let i=0;i<=640;i++){
      const y=TOP+i*(NECK-TOP)/640;
      while(j<wallCurve.length-2&&wallCurve[j+1].y<y)j++;
      const a=wallCurve[j],b=wallCurve[j+1],t=clamp((y-a.y)/Math.max(.00001,b.y-a.y));
      table.push(a.x+(b.x-a.x)*t-CENTER);
    }
    return table;
  })();
  // Camın y yüksekliğindeki iç yarıçapı.
  function radius(y){
    const mirrored=y>NECK?2*NECK-y:y,p=Math.max(0,Math.min(640,(mirrored-TOP)/(NECK-TOP)*640)),i=Math.min(639,Math.floor(p));
    return upperRadius[i]+(upperRadius[i+1]-upperRadius[i])*(p-i);
  }
  const range=(from,to,step)=>Array.from({length:Math.round((to-from)/step)+1},(_,i)=>from+i*step);
  const upperRows=range(TOP,NECK,1).map(y=>({y,r:radius(y)}));
  const capacity=upperRows.filter(row=>row.y>=FULL_LEVEL).reduce((sum,row)=>sum+2*row.r,0);
  const bulbArea=upperRows.reduce((sum,row)=>sum+2*row.r,0);
  function polygon(rows){
    if(!rows.length)return '';
    return 'M'+rows.map(row=>(CENTER-row.r).toFixed(2)+' '+row.y.toFixed(2)).join(' L')+' L'+rows.slice().reverse().map(row=>(CENTER+row.r).toFixed(2)+' '+row.y.toFixed(2)).join(' L')+' Z';
  }
  // Canvas olmayan tarayıcılar için düz SVG yedeği.
  function geometry(remaining){
    const ratio=clamp(remaining),target=capacity*ratio;
    let area=0,cut=NECK;
    for(let i=upperRows.length-1;i>=0;i--){area+=2*upperRows[i].r;if(area>=target){cut=upperRows[i].y;break;}}
    const upper=ratio===0?'':polygon(upperRows.filter(row=>row.y>=cut).concat({y:NECK+3,r:radius(NECK)}));
    const bottomTarget=capacity*(1-ratio);
    const pile=apex=>range(NECK+1,BOTTOM,1).map(y=>({y,r:Math.min(radius(y),Math.max(0,(y-apex)/REPOSE))})).filter(row=>row.r>0);
    let low=NECK-60,high=BOTTOM;
    for(let step=0;step<22;step++){
      const apex=(low+high)/2;
      if(pile(apex).reduce((sum,row)=>sum+2*row.r,0)>bottomTarget)low=apex;else high=apex;
    }
    const apex=(low+high)/2;
    return {upper,lower:bottomTarget===0?'':polygon(pile(apex)),apex,remaining:ratio};
  }
  const dx=.85,dy=.62,COLUMNS=237,MIDDLE=119;
  const walls=range(TOP,BOTTOM,.5).map(y=>({y,r:radius(y)-.8}));
  function columns(start,end){
    return Array.from({length:COLUMNS},(_,i)=>{
      const x=49+i*dx,rows=walls.filter(row=>row.y>=start&&row.y<=end&&Math.abs(x-CENTER)<row.r);
      return {x,top:rows.length?rows[0].y:400,bottom:rows.length?rows.at(-1).y:0};
    });
  }
  const topColumns=columns(FULL_LEVEL,NECK),bottomColumns=columns(NECK,BOTTOM-1);
  const grainCount=Math.floor(topColumns.reduce((sum,c)=>sum+Math.max(0,c.bottom-c.top),0)/dy);
  let sharedBed;
  function granularBed(){
    if(sharedBed)return sharedBed;
    const surface=bottomColumns.map(c=>c.bottom),grains=[];
    // Each deposited grain rolls downhill until neighbouring support reaches its repose slope.
    for(let i=0;i<grainCount;i++){
      let c=MIDDLE+Math.floor(random(i)*7)-3;
      for(let step=0;step<COLUMNS;step++){
        const left=c-1,right=c+1;
        const choices=[left,right].filter(j=>j>=0&&j<COLUMNS&&surface[j]-dy>=bottomColumns[j].top);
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
  // Kum boğaza doğru aktıkça üst yüzeyin ortasında oluşan huni.
  function craterDepth(ratio){return 24*smooth((1-ratio)/.12)*smooth(ratio/.16);}
  function crater(distance){const v=1-(Math.sqrt(distance*distance+30)-5.4)/62;return v>.25?v:v<-.25?0:(v+.25)*(v+.25);}
  function upperSurface(remaining){
    const ratio=clamp(remaining),depth=craterDepth(ratio);
    let lo=TOP-40,hi=NECK+1;
    function level(c,cut){return Math.max(c.top,cut+depth*crater(c.x-CENTER));}
    const full=topColumns.reduce((sum,c)=>sum+Math.max(0,c.bottom-c.top),0);
    for(let i=0;i<20;i++){
      const cut=(lo+hi)/2,volume=topColumns.reduce((sum,c)=>sum+Math.max(0,c.bottom-level(c,cut)),0);
      if(volume>full*ratio)lo=cut;else hi=cut;
    }
    return topColumns.map(c=>({x:c.x,y:Math.min(c.bottom,level(c,(lo+hi)/2)),bottom:c.bottom}));
  }
  // Akan kum boğazı doldurarak çıkar, hızlandıkça incelir.
  function streamRadius(y){
    const speed=Math.sqrt(EXIT_SPEED*EXIT_SPEED+2*GRAVITY*Math.max(0,y-NECK));
    return Math.max(1.5,(radius(NECK)-.8)*Math.sqrt(EXIT_SPEED/speed));
  }
  function fallDistance(seconds){return EXIT_SPEED*seconds+GRAVITY*seconds*seconds/2;}
  function fallTime(distance){return (Math.sqrt(EXIT_SPEED*EXIT_SPEED+2*GRAVITY*Math.max(0,distance))-EXIT_SPEED)/GRAVITY;}
  function streamGrains(seconds,impact,count=90){
    const flight=Math.max(.02,fallTime(impact-NECK));
    return Array.from({length:count},(_,i)=>{
      const age=((seconds+random(i+500)*flight)%flight+flight)%flight,y=Math.min(impact,NECK+fallDistance(age));
      return {x:CENTER+(random(i+700)-.5)*2*(streamRadius(y)+age*1.6),y,seed:i};
    });
  }
  /* Saat çevrilirken alt haznedeki kum yerçekimine göre öteki uca kayar.
     Yüzey, hacmi koruyan bir düzlemdir; 2B'de alan, 3B'de hacim örneklenir. */
  function flipPose(progress){
    const u=clamp(progress),turn=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
    return {turn:turn*Math.PI,slope:Math.PI*smooth((u-.2)/.72),mound:1-smooth(u/.4),lift:Math.sin(Math.PI*turn),blend:smooth((u-.1)/.6)};
  }
  function settle(samples,fraction,pose){
    const gx=Math.sin(pose.slope),gy=Math.cos(pose.slope);
    // p: {x: eksene uzaklık (işaretli), y: boğazdan aşağı, d: eksene uzaklık}
    const height=p=>-(p.x*gx+p.y*gy)+pose.mound*REPOSE*p.d;
    const values=samples.map(height),sorted=values.slice().sort((a,b)=>a-b);
    const cut=sorted[Math.max(0,Math.min(sorted.length-1,Math.round(fraction*sorted.length)))];
    let n=0,x=0,y=0,z=0;
    samples.forEach((p,i)=>{if(values[i]<cut){n++;x+=p.x;y+=p.y;z+=p.z||0;}});
    const core={x:x/n,y:y/n,z:z/n};core.d=Math.hypot(core.x,core.z);
    return {
      cut,core,height,
      // Cam üzerindeki noktayı, kumun dışındaysa kum yüzeyine çeker.
      clampPoint(p){
        if(height(p)<=cut)return p;
        let lo=0,hi=1,point=core;
        for(let i=0;i<14;i++){
          const t=(lo+hi)/2,q={x:core.x+(p.x-core.x)*t,y:core.y+(p.y-core.y)*t,z:core.z+((p.z||0)-core.z)*t};
          q.d=Math.hypot(q.x,q.z);
          if(height(q)<=cut){lo=t;point=q;}else hi=t;
        }
        return point;
      }
    };
  }
  let areaSamples;
  function flipOutline(progress){
    if(!areaSamples){
      areaSamples=[];
      for(let y=1;y<BOTTOM-NECK;y+=3)for(let x=-99;x<=99;x+=3)if(Math.abs(x)<radius(NECK+y)-.8)areaSamples.push({x,y,d:Math.abs(x)});
    }
    const pose=flipPose(progress),body=settle(areaSamples,capacity/bulbArea,pose),edge=[];
    for(let y=0;y<=BOTTOM-NECK;y+=2)edge.push({x:radius(NECK+y),y,d:radius(NECK+y)});
    const side=edge.slice().reverse().map(p=>({x:-p.x,y:p.y,d:p.d}));
    const base=range(-60,60,6).reverse().map(x=>({x,y:BOTTOM-NECK,d:Math.abs(x)}));
    return edge.concat(base,side).map(body.clampPoint).map(p=>({x:CENTER+p.x,y:NECK+p.y}));
  }
  function baseColor(hex,mode,t){
    const n=parseInt(hex.slice(1),16),base=[n>>16,(n>>8)&255,n&255];
    if(mode==='single')return base;
    const max=Math.max(...base)/255,min=Math.min(...base)/255,d=max-min;
    let hue=d===0?.1:max===base[0]/255?((base[1]-base[2])/255/d)%6:max===base[1]/255?(base[2]-base[0])/255/d+2:(base[0]-base[1])/255/d+4;
    if(d)hue/=6;
    const wave=Math.sin(t*22)*.035+Math.sin(t*61)*.008;
    hue=((hue+(mode==='rainbow'?t*.82:Math.sin(t*19)*.13))%1+1)%1;
    return {hue:hue*360,saturation:mode==='rainbow'?60:48,light:53+wave*100};
  }
  function grainColor(hex,mode,t,seed){
    const base=baseColor(hex,mode,t);
    if(!Array.isArray(base))return 'hsl('+base.hue.toFixed(1)+', '+base.saturation+'%, '+(base.light+(random(seed+333)-.5)*22).toFixed(1)+'%)';
    const sparkle=random(seed+901),variance=sparkle>.94?1.28:.76+sparkle*.4;
    return 'rgb('+base.map(v=>Math.min(255,Math.round(v*variance))).join(',')+')';
  }
  function appearanceOf(host){
    return {
      color:/^#[0-9a-f]{6}$/i.test(host.dataset.sandColor||'')?host.dataset.sandColor:'#dda948',
      mode:['single','layered','rainbow'].includes(host.dataset.sandPalette)?host.dataset.sandPalette:'single',
      style:['wood','brass','modern'].includes(host.dataset.sandStyle)?host.dataset.sandStyle:'wood'
    };
  }
  function particleRenderer(host,canvas){
    if(!canvas||!canvas.getContext)return null;
    let ctx;try{ctx=canvas.getContext('2d');}catch(error){return null;}
    if(!ctx)return null;
    const doc=host.ownerDocument,scale=2.5,bed=granularBed(),width=300,height=416;
    function layer(){const c=doc.createElement('canvas');c.width=width*scale;c.height=height*scale;return c;}
    const upper=layer(),lower=layer(),topCtx=upper.getContext('2d'),bottomCtx=lower.getContext('2d');
    canvas.width=width*scale;canvas.height=height*scale;ctx.scale(scale,scale);
    topCtx.scale(scale,scale);bottomCtx.scale(scale,scale);
    host.dataset.sandRenderer='particles';
    let appearance='',painted=0,surface=bed.columns.map(c=>c.bottom),colors=[],fills=[],lastFrame='',profile=[],profileRatio=-1,shade;
    function paint(context,x,y,seed,t){
      context.fillStyle=colors[Math.floor(clamp(t)*255)*12+seed%12];
      context.fillRect(x,y,.58+random(seed+23)*.49,.43+random(seed+77)*.33);
    }
    // Tanelerin altındaki dolgu; arka plan taneler arasından görünmez.
    function ground(context,x,y,t){
      context.fillStyle=fills[Math.floor(clamp(t)*255)];
      context.fillRect(x-dx*.54,y-dy*.4,dx*1.08,dy*1.08);
    }
    function rebuild(color,mode){
      colors=[];
      fills=Array.from({length:256},(_,i)=>{const c=baseColor(color,mode,i/255);return Array.isArray(c)?'rgb('+c.map(v=>Math.round(v*.9)).join(',')+')':'hsl('+c.hue.toFixed(1)+', '+c.saturation+'%, '+(c.light*.94).toFixed(1)+'%)';});
      for(let i=0;i<256;i++)for(let s=0;s<12;s++)colors.push(grainColor(color,mode,i/255,s));
      topCtx.clearRect(0,0,width,height);bottomCtx.clearRect(0,0,width,height);painted=0;surface=bed.columns.map(c=>c.bottom);
      // Üst katman bütün hazneyi ve boğazı doldurur; görünen kısmı yüzey çizgisi belirler.
      for(const base of [true,false])for(let i=0,seed=0;i<COLUMNS;i++){
        const x=49+i*dx,middle=Math.abs(x-CENTER)<radius(NECK);
        for(let y=TOP;y<(middle?PLUG:NECK);y+=dy){
          if(Math.abs(x-CENTER)>(y>NECK?streamRadius(y):radius(y)))continue;
          const t=1-(y-FULL_LEVEL)/(NECK-FULL_LEVEL);
          if(base)ground(topCtx,x,y,t);else paint(topCtx,x+(random(seed+13)-.5)*dx,y,seed++,t);
        }
      }
    }
    function bodyShade(){
      if(shade)return shade;
      if(!ctx.createLinearGradient)return null;
      shade=ctx.createLinearGradient(52,0,248,0);
      [[0,'rgba(58,30,6,.5)'],[.16,'rgba(58,30,6,.2)'],[.38,'rgba(255,246,214,.13)'],[.62,'rgba(255,246,214,.13)'],[.84,'rgba(58,30,6,.2)'],[1,'rgba(58,30,6,.5)']].forEach(stop=>shade.addColorStop(stop[0],stop[1]));
      return shade;
    }
    function shadeSand(){
      const fill=bodyShade();if(!fill)return;
      ctx.save();ctx.globalCompositeOperation='source-atop';ctx.fillStyle=fill;ctx.fillRect(0,0,width,height);ctx.restore();
    }
    function deposit(target){
      if(target<painted){bottomCtx.clearRect(0,0,width,height);painted=0;surface=bed.columns.map(c=>c.bottom);}
      for(;painted<target;painted++){
        const p=bed.grains[painted];ground(bottomCtx,bed.columns[p.column].x,p.y,painted/bed.grains.length);paint(bottomCtx,p.x,p.y,p.seed,painted/bed.grains.length);surface[p.column]=p.y;
      }
    }
    function trace(points){ctx.beginPath();points.forEach((p,i)=>{if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});}
    function drawFlip(progress){
      deposit(bed.grains.length);
      const blend=flipPose(progress).blend;
      ctx.save();trace(flipOutline(progress));ctx.closePath();ctx.clip();
      ctx.save();ctx.translate(width,2*NECK);ctx.rotate(Math.PI);ctx.drawImage(upper,0,0,width,height);ctx.restore();
      if(blend<1){ctx.globalAlpha=1-blend;ctx.drawImage(lower,0,0,width,height);ctx.globalAlpha=1;}
      ctx.restore();
    }
    function drawStream(state){
      const impact=surface[MIDDLE],top=Math.max(NECK,state.streamTop),bottom=Math.min(impact,state.streamBottom),progress=1-state.ratio;
      if(bottom<=top)return;
      const ys=range(0,1,1/16).map(t=>top+(bottom-top)*t);
      ctx.fillStyle=fills[Math.floor(clamp(progress)*255)];
      trace(ys.map(y=>({x:CENTER-streamRadius(y)*.82,y})).concat(ys.slice().reverse().map(y=>({x:CENTER+streamRadius(y)*.82,y}))));
      ctx.closePath();ctx.fill();
      for(const p of streamGrains(state.seconds,impact,420))if(p.y>=top&&p.y<=bottom)paint(ctx,p.x-.4,p.y,p.seed,progress);
      if(state.streamBottom<impact)return;
      // Rebounding grains settle onto the mound and roll down its two flanks.
      for(let i=0;i<46;i++){
        const age=(state.seconds*.95+random(i+111))%.52,side=i%2?1:-1;
        const x=CENTER+side*(age*(12+random(i+61)*22)+age*age*25),column=Math.max(0,Math.min(COLUMNS-1,Math.round((x-49)/dx)));
        paint(ctx,x,Math.min(surface[column],impact-age*(10+random(i)*34)+190*age*age),i+700,progress);
      }
    }
    function drawCreep(state){
      for(let i=0;i<34;i++){
        const age=(state.seconds*.7+random(i+881))%1,c=MIDDLE+Math.round((i%2?1:-1)*(1-age*age)*(18+random(i+5)*42)),p=profile[c];
        if(p&&p.y<p.bottom-2)paint(ctx,p.x,p.y-.5,i+800,1-state.ratio);
      }
    }
    return {draw(state){
      const look=appearanceOf(host),nextAppearance=look.color+look.mode;
      if(appearance!==nextAppearance){appearance=nextAppearance;rebuild(look.color,look.mode);lastFrame='';}
      const target=Math.floor((1-state.ratio)*bed.grains.length),moving=state.streamBottom>state.streamTop;
      const key=state.flip!==null?'flip'+state.flip:target+':'+(moving?state.seconds.toFixed(3):'still');
      if(key===lastFrame)return;lastFrame=key;
      ctx.clearRect(0,0,width,height);ctx.save();
      if(typeof Path2D!=='undefined')ctx.clip(new Path2D(glassPath));
      if(state.flip!==null){drawFlip(state.flip);shadeSand();ctx.restore();return;}
      deposit(target);
      if(profileRatio!==state.ratio){profile=upperSurface(state.ratio);profileRatio=state.ratio;}
      if(state.ratio>0){
        ctx.save();trace(profile);ctx.lineTo(251,PLUG);ctx.lineTo(49,PLUG);ctx.closePath();ctx.clip();ctx.drawImage(upper,0,0,width,height);ctx.restore();
      }
      ctx.drawImage(lower,0,0,width,height);
      if(moving){drawStream(state);if(state.flowing)drawCreep(state);}
      shadeSand();
      ctx.restore();
    }};
  }
  function markup(){
    const half=`<g id="sandFrameHalf">
      <path d="M22.5 42 H33.5 V60 Q37 66 33 72 Q31 100 31.8 140 Q32 170 35 196 Q36.5 203 36.5 208 H19.5 Q19.5 203 21 196 Q24 170 24.2 140 Q25 100 23 72 Q19 66 22.5 60 Z" fill="url(#sandPost)"/>
      <path d="M266.5 42 H277.5 V60 Q281 66 277 72 Q275 100 275.8 140 Q276 170 279 196 Q280.5 203 280.5 208 H263.5 Q263.5 203 265 196 Q268 170 268.2 140 Q269 100 267 72 Q263 66 266.5 60 Z" fill="url(#sandPost2)"/>
      <path d="M20 16 H280 Q289 16 289 23 Q289 29 283 30.5 Q290 32 290 37 Q290 44 280 44 H20 Q10 44 10 37 Q10 32 17 30.5 Q11 29 11 23 Q11 16 20 16 Z" fill="url(#sandFrame)"/>
      <path class="sand-frame-grain" d="M20 16 H280 Q289 16 289 23 Q289 29 283 30.5 Q290 32 290 37 Q290 44 280 44 H20 Q10 44 10 37 Q10 32 17 30.5 Q11 29 11 23 Q11 16 20 16 Z" filter="url(#sandWoodGrain)" opacity=".5"/>
      <path d="M17 30.5 H283" stroke="#2a170b" stroke-opacity=".45" stroke-width="1.3"/>
      <path d="M22 19.6 H278 M20 34 H280" stroke="#fff" stroke-opacity=".34" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M18 42.6 H282" stroke="#1d0f06" stroke-opacity=".35" stroke-width="1.6"/>
      <path d="M78 44 H222 L217 50.5 H83 Z" fill="url(#sandFrame)"/><path d="M78 44.6 H222" stroke="#1d0f06" stroke-opacity=".4" stroke-width="1.2"/>
    </g>`;
    const wood='<stop stop-color="var(--sand-frame-dark,#3d2415)"/><stop offset=".22" stop-color="var(--sand-frame,#88603f)"/><stop offset=".5" stop-color="var(--sand-frame-light,#d3aa70)"/><stop offset=".78" stop-color="var(--sand-frame,#88603f)"/><stop offset="1" stop-color="var(--sand-frame-dark,#3d2415)"/>';
    return `<div class="sand-ground" aria-hidden="true"></div><div class="sand-body"><svg viewBox="0 0 300 416" class="sand-glass" role="img" aria-label="Kum saati">
    <defs>
      <linearGradient id="sandFrame">${wood}</linearGradient>
      <linearGradient id="sandPost" gradientUnits="userSpaceOnUse" x1="19" x2="37">${wood}</linearGradient>
      <linearGradient id="sandPost2" gradientUnits="userSpaceOnUse" x1="263" x2="281">${wood}</linearGradient>
      <linearGradient id="sandGlass"><stop stop-color="#8fbdd2" stop-opacity=".42"/><stop offset=".14" stop-color="#c8e4f1" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset=".86" stop-color="#c8e4f1" stop-opacity=".16"/><stop offset="1" stop-color="#8fbdd2" stop-opacity=".42"/></linearGradient>
      <filter id="sandWoodGrain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".009 .34" numOctaves="3" seed="11"/><feColorMatrix values="0 0 0 0 .16  0 0 0 0 .07  0 0 0 0 .02  1.9 0 0 0 -.72"/><feComposite in2="SourceGraphic" operator="in"/></filter>
      <clipPath id="sandInterior"><path d="${glassPath}"/></clipPath>
    </defs>
    <g class="sand-frame">${half}<use href="#sandFrameHalf" transform="rotate(180 150 208)"/></g>
    <path d="${glassPath}" fill="url(#sandGlass)"/>
    <g clip-path="url(#sandInterior)" fill="var(--sand-color,#dda948)">
      <path id="sandUpper"/><path id="sandLower"/>
      <path id="sandStream" d="M150 208 V365" fill="none" stroke="var(--sand-color,#dda948)" stroke-width="4" stroke-linecap="round"/>
    </g>
  </svg><canvas class="sand-grain-canvas" aria-hidden="true"></canvas>
  <svg viewBox="0 0 300 416" class="sand-glass-front" aria-hidden="true">
    <defs><filter id="sandSoft" x="-.5" y="-.2" width="2" height="1.4"><feGaussianBlur stdDeviation="2.6"/></filter></defs>
    <path d="${glassPath}" fill="none" stroke="#7fa6b8" stroke-opacity=".75" stroke-width="2.6"/><path d="${glassPath}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9"/>
    <g class="sand-reflections" fill="none" stroke="#fff" stroke-linecap="round">
      <path d="M71 74 Q61 104 82 132" stroke-width="11" stroke-opacity=".4" filter="url(#sandSoft)"/><path d="M69 72 Q60 98 74 122" stroke-width="3.2" stroke-opacity=".8"/>
      <path d="M230 80 Q235 104 222 124" stroke-width="7" stroke-opacity=".28" filter="url(#sandSoft)"/>
      <path d="M72 300 Q60 322 70 346" stroke-width="9" stroke-opacity=".32" filter="url(#sandSoft)"/><path d="M226 292 Q242 318 232 346" stroke-width="3" stroke-opacity=".6"/>
      <path d="M139 186 Q142 197 141.6 208 Q142 218 138 230" stroke-width="1.5" stroke-opacity=".65"/>
    </g>
  </svg></div>`;
  }
  /* Kum saatinin durumunu yönetir; çizimi 2B ya da (yüklendiyse) 3B katmana bırakır. */
  function create(host){
    host.innerHTML=markup();
    const view=host.ownerDocument.defaultView||{},q=id=>host.querySelector('#'+id);
    const body=host.querySelector('.sand-body'),ground=host.querySelector('.sand-ground');
    const clock=()=>view.performance&&view.performance.now?view.performance.now():Date.now();
    const canAnimate=()=>typeof view.requestAnimationFrame==='function'&&!host.ownerDocument.hidden&&!(view.matchMedia&&view.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let flat,solid=null,ratio=null,flowing=false,flipAt=null,startAt=-1e9,stopAt=-1e9,lastKey='',frame=0,drawnAt=-1;
    function flipProgress(now){
      if(flipAt===null)return null;
      const u=(now-flipAt)/FLIP_MS;
      if(u>=1){flipAt=null;if(flowing)startAt=now;return null;}
      return Math.max(0,u);
    }
    function snapshot(now){
      const flip=flipProgress(now),running=flowing&&flip===null;
      const streamBottom=running?NECK+fallDistance((now-startAt)/1000):stopAt>startAt?NECK+fallDistance((now-startAt)/1000):NECK;
      const streamTop=running?NECK:NECK+fallDistance((now-stopAt)/1000);
      const active=flip===null&&(running||streamTop<BOTTOM);
      return {ratio,flip,flowing:running,seconds:now/1000,streamTop:active?streamTop:NECK,streamBottom:active?Math.min(BOTTOM,streamBottom):NECK};
    }
    function pose(flip){
      if(!body.style)return;
      if(flip===null){body.style.transform='';host.style.setProperty('--sand-lift','0');return;}
      const p=flipPose(flip);
      body.style.transform='translateY('+(-5*p.lift).toFixed(2)+'%) rotate('+(p.turn*180/Math.PI).toFixed(2)+'deg) scale('+(1-.13*p.lift).toFixed(4)+')';
      host.style.setProperty('--sand-lift',p.lift.toFixed(3));
    }
    function fallback(state){
      const key=Math.round(state.ratio*1000)+':'+state.flowing;
      if(key===lastKey)return;lastKey=key;
      const g=geometry(state.ratio);
      q('sandUpper').setAttribute('d',g.upper);q('sandLower').setAttribute('d',g.lower);
      q('sandStream').setAttribute('d','M150 208 V'+Math.max(217,g.apex+3).toFixed(2));
      q('sandStream').style.display=state.flowing?'':'none';
    }
    function draw(){
      if(ratio===null)return false;
      const now=clock(),state=snapshot(now);drawnAt=now;
      if(state.flip===null)host.dataset.remaining=ratio.toFixed(4);
      if(flat===undefined)flat=particleRenderer(host,host.querySelector('canvas'));
      if(!flat)fallback(state);
      if(solid)solid.draw(state);
      else{if(flat)flat.draw(state);pose(state.flip);}
      return state.flip!==null||state.streamBottom>state.streamTop;
    }
    function loop(){
      frame=0;
      // Sayaç çalışırken sayfa zaten her karede update() çağırır.
      const busy=clock()-drawnAt<6||draw();
      if(busy)schedule();
    }
    function schedule(){if(!frame&&canAnimate())frame=view.requestAnimationFrame(loop);}
    const willFlip=()=>ratio===0&&canAnimate();
    return {
      update(remaining,running){
        const next=clamp(remaining),nextFlow=Boolean(running)&&next>0;
        if(willFlip()&&next>.97)flipAt=clock();
        else if(next<.97&&!nextFlow)flipAt=null;
        if(nextFlow!==flowing){if(nextFlow)startAt=clock();else stopAt=canAnimate()?clock():-1e9;flowing=nextFlow;}
        ratio=next;
        if(draw())schedule();
      },
      // Süre bittikten sonra yeniden başlatılırsa çevirme bitene kadar beklenecek süre.
      flipDelay(){return willFlip()?FLIP_MS:0;},
      // Görünüm yeni açıldığında önceki durumdan animasyon üretilmez.
      snap(){ratio=null;flipAt=null;flowing=false;startAt=-1e9;stopAt=-1e9;},
      setSolid(renderer){
        solid=renderer||null;
        host.dataset.sandDimension=solid?'3d':'2d';
        pose(null);if(draw())schedule();
      },
      redraw(){if(draw())schedule();}
    };
  }
  return {geometry,create,granularBed,upperSurface,streamGrains,grainColor,baseColor,appearanceOf,radius,crater,craterDepth,streamRadius,fallDistance,fallTime,flipPose,flipOutline,settle,random,clamp,smooth,
    TOP,NECK,BOTTOM,FULL_LEVEL,REPOSE,FLIP_MS};
});
