/* Continuous sprite deformation: shared mesh edges keep every limb attached.
 * Frames are shared across pupils and bounded in memory; no own RAF/WebGL. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.AquariumExpressive=factory();
})(typeof window==='object'?window:this,function(){
  'use strict';
  // These sprites already have a 3:2 frame and each has its own stroke cadence.
  const framedStrokeRates={catfish:1.65,megalodon:1.2,seal:1.85,penguin:2.4,plankton:1.7,gary:.85,squidward:1.3,sandy:1.6,mermaid:.85,piriltop:1.35,blobfish:1.1,cloudlet:1.25,captainotter:1.3,coralchef:1.05,pearljelly:.8,odin:1.08};
  const species=Object.freeze(['eel','angler','mantis','crab','lina','spongebob','patrick','mrkrabs','hammerhead','axolotl',...Object.keys(framedStrokeRates)]);
  const supports=id=>species.includes(id),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const region=(x,y,cx,cy,rx,ry)=>Math.max(0,1-((x-cx)/rx)**2-((y-cy)/ry)**2)**2;
  // Whole aligned poses keep the crown, face, hair and arm attached. Elapsed
  // time (rather than reward strength) keeps the greeting in the correct order.
  function mermaidGesture(elapsed){
    const weights=[1,0,0,0];let kiss=0;
    if(Number.isFinite(elapsed)&&elapsed>=0&&elapsed<5.6){
      let from=0,to=1,mix=smooth(.12,.72,elapsed);
      if(elapsed>=2.1){from=1;to=2;mix=smooth(2.1,2.55,elapsed);}
      if(elapsed>=3.2){from=2;to=3;mix=smooth(3.2,3.65,elapsed);}
      if(elapsed>=4.75){from=3;to=0;mix=smooth(4.75,5.6,elapsed);}
      weights.fill(0);weights[from]=1-mix;weights[to]=mix;
      kiss=smooth(3.4,3.7,elapsed)*(1-smooth(4.55,5.25,elapsed));
    }
    return {weights,front:1-weights[0],wave:weights[1],kiss};
  }
  function point(id,x,y,phase,{moving=true,boost=0,walking=false,greeting=0}={}){
    if(!moving||!supports(id))return {x,y};
    const t=Number.isFinite(phase)?phase:0,b=clamp(Number.isFinite(boost)?boost:0,0,1),w=Math.sin(t),w2=Math.sin(t*2);
    let dx=0,dy=0;
    const rotate=(cx,cy,angle,weight)=>{
      const a=angle*weight*Math.PI/180,c=Math.cos(a),s=Math.sin(a),px=x-cx,py=(y-cy)/1.5;
      dx+=px*c-py*s-px;dy+=(px*s+py*c-py)*1.5;
    };
    if(id==='odin'){
      const tail=(1-smooth(.30,.58,x))*smooth(.37,.72,y);
      dy+=Math.sin(t-x*5.2)*(.025+b*.035)*tail;
      rotate(.59,.53,w*(3+b*7),region(x,y,.62,.72,.22,.24));
      dx+=Math.cos(t*1.15+x*3)*(.008+b*.012)*tail;
    }else if(id==='blobfish'){
      dy+=Math.sin(t-x*4)*(.012+b*.014)*(1-smooth(.18,.46,x));
      rotate(.39,.65,w*(5+b*10),region(x,y,.40,.73,.17,.16));
    }else if(id==='cloudlet'){
      const tail=1-smooth(.28,.55,x);
      dy+=Math.sin(t-x*4.5)*(.03+b*.035)*tail;
      rotate(.57,.59,-w*(5+b*8),region(x,y,.59,.69,.14,.16));
    }else if(id==='captainotter'){
      dy+=Math.sin(t-x*4.7)*(.022+b*.02)*(1-smooth(.25,.57,x));
      rotate(.31,.61,-w*(4+b*6),region(x,y,.24,.75,.18,.15));
      const paws=region(x,y,.86,.59,.10,.13);
      rotate(.75,.65,w*(9+b*17),paws);
      const clap=Math.cos(t*2)*(.006+b*.018)*paws;
      dx+=clap*Math.tanh((x-.862)*23);dy+=clap*Math.tanh((y-.584)*23);
    }else if(id==='coralchef'){
      const arms=smooth(.48,.69,y);
      dy+=Math.sin(t*1.3+x*7)*(.015+b*.025)*arms;
      dx+=Math.sin(t*2+y*4)*(.012+b*.025)*arms*(x-.5);
    }else if(id==='pearljelly'){
      const fringe=(1-smooth(.56,.75,x))*smooth(.25,.64,y);
      dy+=Math.sin(t-x*5)*(.028+b*.027)*fringe;
      dx+=Math.sin(t+y*4)*(.012+b*.018)*fringe;
    }else if(id==='mermaid'){
      // The head/torso stay pinned. Hair trails gently; a traveling bend flows
      // down the tail. The raised palm waves only during the greeting pose.
      const tail=(1-smooth(.33,.60,x))*smooth(.48,.72,y);
      dy+=Math.sin(t-x*5.4)*(.035+b*.012)*tail;
      dx+=Math.sin(t*2)*.009*tail;
      dy+=Math.sin(t*.65-x*3)*.012*(1-smooth(.45,.65,x))*(1-smooth(.43,.59,y));
      rotate(.81,.43,Math.sin(t*1.8)*12*clamp(greeting,0,1),region(x,y,.83,.26,.11,.22));
    }else if(id==='piriltop'){
      const tail=1-smooth(.27,.56,x);
      dy+=Math.sin(t-x*4.7)*(.028+b*.035)*tail;
      dx+=Math.cos(t)*(.005+b*.009)*tail;
      rotate(.52,.37,w*(4+b*6),region(x,y,.46,.23,.21,.19));
      rotate(.61,.57,-w*(5+b*9),region(x,y,.60,.71,.16,.18));
    }else if(id==='eel')dy=Math.sin(t-x*5.8)*(.045+b*.055)*(1-smooth(.42,.8,x));
    else if(id==='angler'){
      rotate(.81,.4,w*(4+b*9),region(x,y,.865,.23,.14,.22));
      dy+=Math.sin(t+.6)*(.012+b*.018)*(1-smooth(.17,.38,x));
      rotate(.56,.52,-w*(2+b*4),region(x,y,.51,.6,.15,.2));
      // Lower jaw opens continuously below the pinned eye/upper face.
      dy+=b*.085*smooth(.55,.66,y)*region(x,y,.82,.65,.16,.2);
    }else if(id==='mantis'){
      rotate(.77,.41,w*(4+b*10),region(x,y,.88,.29,.14,.22));
      rotate(.74,.52,-w*(4+b*13),region(x,y,.77,.66,.15,.21));
      dy+=Math.sin(t*2+x*15)*(.008+b*.012)*smooth(.59,.8,y)*(1-smooth(.77,.9,x));
      dy+=w*(.012+b*.02)*(1-smooth(.18,.37,x));
    }else if(id==='crab'){
      rotate(.48,.51,-w*(4+b*13),region(x,y,.4,.63,.19,.24));
      rotate(.73,.49,w*(4+b*13),region(x,y,.78,.64,.2,.25));
      dy+=Math.sin(t*2+x*21)*(.009+b*.011)*smooth(.6,.82,y);
      // Raise both whole claws; opposing jaw flex makes each pincer open/close.
      dy-=b*.085*(region(x,y,.56,.61,.24,.22)+region(x,y,.8,.68,.19,.22));
      dy+=b*.018*Math.sin(t*2)*Math.tanh((y-.607)*45)*region(x,y,.64,.607,.075,.09);
      dx+=b*.019*Math.sin(t*2)*Math.tanh((x-.79)*45)*region(x,y,.79,.7,.1,.09);
    }else if(id==='lina'){
      const tail=1-smooth(.32,.62,x);
      dy+=Math.sin(t-x*4.5)*(.024+b*.045)*tail;
      dx+=Math.cos(t)*(.004+b*.009)*tail;
      rotate(.67,.38,w*(3+b*5),region(x,y,.61,.21,.14,.22));
    }else if(id==='hammerhead'){
      // The wide head stays pinned. A traveling bend reaches only the rear
      // body and tail; fins flex without cutting the original silhouette.
      dy+=Math.sin(t-x*5.2)*(.03+b*.035)*(1-smooth(.25,.61,x));
      rotate(.56,.49,w*(1.5+b*2),region(x,y,.56,.29,.12,.23));
      rotate(.64,.59,-w*(2+b*4),region(x,y,.67,.70,.14,.19));
    }else if(id==='axolotl'){
      dy+=Math.sin(t-x*4.8)*(.025+b*.025)*(1-smooth(.27,.53,x));
      const aboveFace=1-smooth(.39,.49,y);
      rotate(.70,.46,-w*(3+b*7),region(x,y,.64,.32,.115,.20)*aboveFace);
      rotate(.88,.46,w*(3+b*7),region(x,y,.92,.35,.08,.20)*aboveFace);
      rotate(.64,.64,w*(3+b*14),region(x,y,.62,.77,.12,.17));
      rotate(.85,.64,-w*(2+b*7),region(x,y,.88,.76,.10,.15));
      rotate(.45,.59,w*(3+b*3),region(x,y,.43,.69,.11,.13));
    }else if(id==='catfish'){
      // The bend travels down the rear body. Below the mouth, the whiskers
      // sway with the current while their roots and the eye stay fixed.
      dy+=Math.sin(t-x*5)*(.041+b*.025)*(1-smooth(.14,.63,x));
      dy+=w*(.014+b*.012)*smooth(.53,.66,y)*region(x,y,.79,.64,.24,.26);
      rotate(.56,.48,w*(7+b*5),region(x,y,.54,.56,.19,.18));
    }else if(id==='megalodon'){
      const tail=1-smooth(.15,.66,x);
      dy+=Math.sin(t-x*4.8)*(.032+b*.027)*tail;
      dx+=w2*(.016+b*.012)*tail;
      rotate(.58,.59,-w*(5+b*5),region(x,y,.43,.76,.27,.20));
      // Only the lower snout opens. Keep the eye, upper jaw and gill roots fixed.
      dy+=b*.13*smooth(.755,.84,x)*(1-smooth(.97,1,x))*smooth(.52,.60,y)*(1-smooth(.70,.82,y));
    }else if(id==='seal'){
      const rear=1-smooth(.12,.59,x);
      dy+=Math.sin(t-x*4.3)*(.044+b*.024)*rear;
      dx+=w2*(.009+b*.008)*rear;
      rotate(.65,.47,w*(11+b*7),region(x,y,.59,.65,.20,.20));
    }else if(id==='penguin'){
      // Two flipper strokes with opposite phases, blended at the shoulders.
      rotate(.55,.39,w*(9+b*5),region(x,y,.24,.34,.32,.19));
      rotate(.68,.50,-w*(15+b*7),region(x,y,.80,.70,.21,.22));
      dy+=Math.sin(t+.8)*(.017+b*.011)*region(x,y,.12,.62,.19,.18);
    }else if(id==='spongebob'){
      // The face and torso are pinned; only the raised hand and feet flex.
      rotate(.62,.56,w*(7+b*19),region(x,y,.755,.32,.14,.29));
      dx+=Math.sin(t*2)*((walking?.017:.005)+b*.012)*region(x,y,.36,.87,.1,.16);
      dx-=Math.sin(t*2)*((walking?.017:.005)+b*.012)*region(x,y,.51,.86,.1,.16);
    }else if(id==='patrick'){
      rotate(.38,.5,-w*(5+b*15),region(x,y,.29,.37,.14,.27));
      rotate(.61,.5,w*(5+b*15),region(x,y,.71,.38,.14,.27));
      dx+=w2*((walking?.016:.004)+b*.013)*region(x,y,.39,.85,.11,.16);
      dx-=w2*((walking?.016:.004)+b*.013)*region(x,y,.59,.85,.11,.16);
    }else if(id==='mrkrabs'){
      rotate(.38,.47,-w*(7+b*18),region(x,y,.3,.34,.15,.25));
      rotate(.63,.62,w*(7+b*18),region(x,y,.72,.67,.17,.24));
      dy+=Math.sin(t*2+x*16)*((walking?.016:.005)+b*.009)*smooth(.76,.91,y);
    }else if(id==='plankton'){
      rotate(.474,.318,-w*(4+b*9),region(x,y,.418,.14,.066,.21));
      rotate(.522,.315,w*(4+b*9),region(x,y,.533,.12,.052,.22));
      rotate(.454,.57,-w*(8+b*13),region(x,y,.395,.627,.08,.12));
      rotate(.55,.565,w*(8+b*13),region(x,y,.607,.56,.08,.15));
      dx+=w2*((walking?.016:.005)+b*.009)*smooth(.76,.86,y)*region(x,y,.49,.84,.14,.13);
    }else if(id==='gary'){
      rotate(.58,.68,-w*(2+b*7),region(x,y,.56,.37,.075,.35));
      rotate(.662,.69,w*(2+b*7),region(x,y,.67,.35,.06,.35));
      dy+=Math.sin(t*2-x*7)*(.007+b*.009)*smooth(.69,.78,y);
    }else if(id==='squidward'){
      rotate(.462,.5,w*(5+b*13),region(x,y,.395,.615,.10,.15));
      rotate(.545,.5,-w*(5+b*13),region(x,y,.59,.63,.10,.15));
      dx+=Math.sin(t*2)*((walking?.02:.006)+b*.012)*smooth(.67,.83,y)*region(x,y,.437,.85,.10,.14);
      dx-=Math.sin(t*2)*((walking?.02:.006)+b*.012)*smooth(.67,.83,y)*region(x,y,.57,.85,.10,.14);
    }else if(id==='sandy'){
      rotate(.557,.51,-w*(6+b*18),region(x,y,.662,.548,.13,.17));
      rotate(.443,.54,w*(4+b*10),region(x,y,.40,.64,.075,.15));
      dy+=Math.sin(t+.3)*(.008+b*.012)*region(x,y,.65,.49,.075,.23);
      dx+=w2*((walking?.018:.004)+b*.01)*region(x,y,.45,.86,.08,.12);
      dx-=w2*((walking?.018:.004)+b*.01)*region(x,y,.57,.86,.08,.12);
    }
    const maxX=Math.min(.065,Math.min(x,1-x)*.8),maxY=Math.min(.105,Math.min(y,1-y)*.8);
    return {x:x+clamp(dx,-maxX,maxX),y:y+clamp(dy,-maxY,maxY)};
  }
  function plan(id,phase,{moving=true,boost=0,lite=false,walking=false,greeting=0}={}){
    if(!supports(id))return null;
    const columns=lite?6:10,rows=lite?5:8,vertices=[],triangles=[];
    for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++)vertices.push({source:{x:x/columns,y:y/rows},target:point(id,x/columns,y/rows,phase,{moving,boost,walking,greeting})});
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
      const a=y*(columns+1)+x,b=a+1,c=a+columns+1,d=c+1;
      triangles.push([a,b,d],[a,d,c]);
    }
    return {vertices,triangles};
  }
  const contexts=new WeakMap(),identities=new WeakMap();let identity=0,pixels=0,cacheLite=null;
  const frames=new Map(),bases=new Map(),MAX_FRAMES=160,MAX_PIXELS=6000000;
  const mermaidAtlases=new WeakMap();
  function mermaidAtlas(doc){
    let atlas=mermaidAtlases.get(doc);
    if(!atlas){atlas=doc.createElement('img');atlas.decoding='async';atlas.src='/assets/akvaryum/canlilar/pozlar/deniz-kizi.webp';mermaidAtlases.set(doc,atlas);}
    return atlas.complete&&atlas.naturalWidth>0&&atlas.naturalHeight>0?atlas:null;
  }
  function greetingSource(doc,atlas,width,height,weights){
    const base=doc.createElement('canvas');base.width=width;base.height=height;const ctx=context(base);if(!ctx)return null;
    const cellWidth=atlas.naturalWidth/2,cellHeight=atlas.naturalHeight/2;
    // Premultiplied source-over would darken/erode the silhouette during a
    // dissolve. Add the weighted alpha of aligned poses instead.
    ctx.globalCompositeOperation='lighter';
    weights.forEach((weight,i)=>{if(weight>0){ctx.globalAlpha=weight;ctx.drawImage(atlas,(i%2)*cellWidth,Math.floor(i/2)*cellHeight,cellWidth,cellHeight,0,0,width,height);}});
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';return base;
  }
  function sourceKey(image){const url=image.currentSrc||image.src;if(url)return url;if(!identities.has(image))identities.set(image,++identity);return 'image-'+identities.get(image);}
  function context(canvas){if(!contexts.has(canvas)){let ctx=null;try{ctx=canvas.getContext('2d',{alpha:true});}catch(_){}contexts.set(canvas,ctx);}return contexts.get(canvas);}
  function normalizeSource(doc,image,key,width,height,id){
    const k=key+'|'+width;let base=bases.get(k);if(base)return base;
    base=doc.createElement('canvas');base.width=width;base.height=height;const ctx=context(base);if(!ctx)return null;
    if(framedStrokeRates[id]||(image.naturalWidth===640&&image.naturalHeight===426))ctx.drawImage(image,0,0,width,height);
    else{
      // Original PNG fallback has the same contained/padded placement as WebP.
      const fit=Math.min(width*600/640/image.naturalWidth,height*398/426/image.naturalHeight),w=image.naturalWidth*fit,h=image.naturalHeight*fit;
      ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);
    }
    bases.set(k,base);while(bases.size>24)bases.delete(bases.keys().next().value);return base;
  }
  function triangle(ctx,image,vertices,indices,width,height){
    const s=indices.map(i=>({x:vertices[i].source.x*width,y:vertices[i].source.y*height}));
    const q=indices.map(i=>({x:vertices[i].target.x*width,y:vertices[i].target.y*height}));
    const ux=s[1].x-s[0].x,uy=s[1].y-s[0].y,vx=s[2].x-s[0].x,vy=s[2].y-s[0].y,det=ux*vy-vx*uy;
    const dx=q[1].x-q[0].x,dy=q[1].y-q[0].y,ex=q[2].x-q[0].x,ey=q[2].y-q[0].y;
    const a=(dx*vy-ex*uy)/det,c=(ex*ux-dx*vx)/det,b=(dy*vy-ey*uy)/det,d=(ey*ux-dy*vx)/det;
    const cx=(q[0].x+q[1].x+q[2].x)/3,cy=(q[0].y+q[1].y+q[2].y)/3;
    // Subpixel overlap closes antialiased mesh seams. The adjacent vertices
    // are shared, so arms/legs can never become detached image cutouts.
    const edge=q.map(p=>{const n=Math.hypot(p.x-cx,p.y-cy)||1;return {x:p.x+(p.x-cx)/n*.65,y:p.y+(p.y-cy)/n*.65};});
    ctx.save();ctx.beginPath();ctx.moveTo(edge[0].x,edge[0].y);ctx.lineTo(edge[1].x,edge[1].y);ctx.lineTo(edge[2].x,edge[2].y);ctx.closePath();ctx.clip();
    ctx.transform(a,b,c,d,q[0].x-a*s[0].x-c*s[0].y,q[0].y-b*s[0].x-d*s[0].y);ctx.drawImage(image,0,0);ctx.restore();
  }
  function spongeKiss(ctx,width,height,amount){
    if(!(amount>0)||typeof ctx.ellipse!=='function')return;
    const oval=(x,y,rx,ry,fill,stroke)=>{
      ctx.beginPath();ctx.ellipse(x*width,y*height,rx*width,ry*height,0,0,Math.PI*2);
      ctx.fillStyle=fill;ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width*.003;ctx.stroke();}
    };
    ctx.save();
    const growth=1+.27*amount;
    for(const [x,pupilX] of [[.437,.458],[.541,.529]]){
      oval(x,.239,.054*growth,.082*growth,'#fffef2','#263d31');
      oval(pupilX,.249,.019*growth,.030*growth,'#63c9e5','#263d31');
      oval(pupilX,.249,.011*growth,.019*growth,'#1b3032');
      oval(pupilX-.005,.24,.0045*growth,.007*growth,'#fff');
    }
    // Cover the open mouth only during the kiss, then return to the source face.
    ctx.globalAlpha=amount;
    oval(.487,.444,.073,.104,'#eae969');
    oval(.484,.430,.017,.027,'#bc6d5d','#815148');
    oval(.484,.430,.006,.013,'#703d39');
    ctx.restore();
  }
  function megalodonMouth(ctx,width,height,amount){
    if(!(amount>0)||typeof ctx.bezierCurveTo!=='function')return;
    const a=clamp(amount,0,1),x=v=>v*width,y=v=>v*height;
    ctx.save();ctx.globalAlpha=smooth(0,.12,a);
    const gradient=ctx.createLinearGradient(x(.86),y(.52),x(.88),y(.59+.09*a));
    gradient.addColorStop(0,'#101d25');gradient.addColorStop(.6,'#172127');gradient.addColorStop(1,'#63434a');
    ctx.beginPath();ctx.moveTo(x(.805),y(.541));
    ctx.bezierCurveTo(x(.837),y(.516),x(.902),y(.512),x(.939),y(.529));
    ctx.bezierCurveTo(x(.948),y(.548),x(.939),y(.561+.052*a),x(.919),y(.565+.085*a));
    ctx.bezierCurveTo(x(.892),y(.581+.09*a),x(.838),y(.567+.065*a),x(.805),y(.541));
    ctx.closePath();ctx.fillStyle=gradient;ctx.fill();
    // Small triangular teeth follow both curved jaw edges, never the eye or skin.
    ctx.save();ctx.clip();
    for(let i=0;i<7;i++){
      const u=i/6,cx=.824+u*.103,upper=.529-.009*Math.sin(u*Math.PI),lower=.568+.083*a-.016*Math.abs(u-.5)*2;
      ctx.fillStyle=i%2?'#d4d4bf':'#ece9d3';
      ctx.beginPath();ctx.moveTo(x(cx-.006),y(upper-.009));ctx.lineTo(x(cx+.006),y(upper-.009));ctx.lineTo(x(cx),y(upper+.018+.012*a));ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.moveTo(x(cx-.005),y(lower+.01));ctx.lineTo(x(cx+.005),y(lower+.01));ctx.lineTo(x(cx),y(lower-.018));ctx.closePath();ctx.fill();
    }
    ctx.restore();ctx.restore();
  }
  function render(canvas,image,id,phase,{moving=false,boost=0,lite=false,width=120,dpr=1,walking=false,rewardElapsed=NaN,atlas=null}={}){
    if(!supports(id)||!image?.complete||!(image.naturalWidth>0&&image.naturalHeight>0))return false;
    const doc=canvas.ownerDocument,ctx=context(canvas);if(!doc?.createElement||!ctx)return false;
    if(cacheLite!==lite){frames.clear();bases.clear();pixels=0;cacheLite=lite;}
    const size=lite?112:width*clamp(dpr||1,1,2)>180?224:160,height=Math.round(size/1.5);
    // At this shark's slow cadence, 12 poses showed only a few tail changes
    // per second. More shared poses keep its stroke smooth without another loop.
    const steps=id==='megalodon'?(lite?60:90):id==='mermaid'?(lite?24:40):(lite?12:20),cycle=Math.PI*2;
    const t=(Number.isFinite(phase)?phase:0)*(framedStrokeRates[id]??1);
    const frame=moving?Math.round((((t%cycle)+cycle)%cycle)/cycle*steps)%steps:0;
    const powerSteps=id==='megalodon'?24:3;
    try{
      const gesture=mermaidGesture(id==='mermaid'&&moving?rewardElapsed:NaN);
      const sheet=id==='mermaid'?(atlas||mermaidAtlas(doc)):null;
      const weights=gesture.weights.map(w=>Math.round(w*16)/16),posed=sheet&&gesture.front>0;
      const power=moving?Math.round(clamp(boost||0,0,1)*powerSteps)/powerSteps:0,source=sourceKey(image);
      const key=[source,id,size,moving?frame:'rest',power,lite,walking,posed?sourceKey(sheet)+weights.join(','):'swim'].join('|');
      let rendered=frames.get(key);
      if(!rendered){
        const base=posed?greetingSource(doc,sheet,size,height,weights):normalizeSource(doc,image,source,size,height,id);if(!base)return false;
        rendered=doc.createElement('canvas');rendered.width=size;rendered.height=height;const paint=context(rendered);if(!paint)return false;
        const p=frame/steps*cycle;
        if(id==='angler'&&typeof paint.createRadialGradient==='function'){
          const pos=point(id,.885,.315,p,{moving,boost:power}),radius=size*(.026+power*.09),glow=paint.createRadialGradient(pos.x*size,pos.y*height,0,pos.x*size,pos.y*height,radius);
          glow.addColorStop(0,'rgba(255,245,165,'+(.3+(moving?(Math.sin(p)+1)*.07:0)+power*.28)+')');glow.addColorStop(1,'rgba(255,223,120,0)');paint.fillStyle=glow;paint.fillRect(pos.x*size-radius,pos.y*height-radius,radius*2,radius*2);
        }
        if(!moving)paint.drawImage(base,0,0);
        else{const mesh=plan(id,p,{moving,boost:power,lite,walking,greeting:posed?weights[1]:0});for(const indices of mesh.triangles)triangle(paint,base,mesh.vertices,indices,size,height);}
        if(id==='spongebob')spongeKiss(paint,size,height,power);
        frames.set(key,rendered);pixels+=size*height;
        while(frames.size>MAX_FRAMES||pixels>MAX_PIXELS){const first=frames.keys().next().value,old=frames.get(first);pixels-=old.width*old.height;frames.delete(first);}
      }else{frames.delete(key);frames.set(key,rendered);}
      if(canvas.width!==size||canvas.height!==height){canvas.width=size;canvas.height=height;}
      ctx.clearRect(0,0,size,height);ctx.drawImage(rendered,0,0);
      if(id==='megalodon'&&moving)megalodonMouth(ctx,size,height,boost);
      return true;
    }catch(_){return false;}
  }
  // Transient surrounding accents: no particles, timers or pupil data retained.
  function effects(id,phase,amount,{lite=false,rewardElapsed=NaN}={}){
    const a=clamp(Number.isFinite(amount)?amount:0,0,1),t=Number.isFinite(phase)?phase:0,lines=[];
    if(a===0)return lines;
    const count=lite?6:12;
    if(id==='odin'&&Number.isFinite(rewardElapsed))for(let i=0;i<(lite?5:9);i++){
      const age=clamp((rewardElapsed-i*.13)/1.8,0,1),angle=i*2.4+rewardElapsed*2.1;
      const radius=.12+age*.12,cx=.5+Math.cos(angle)*radius,cy=.5+Math.sin(angle)*radius*.68,points=[];
      for(let j=0;j<=8;j++){const theta=j/8*Math.PI*2,r=.004+(j%2?.003:.012);points.push({x:cx+Math.cos(theta)*r,y:cy+Math.sin(theta)*r});}
      lines.push({points,color:i%2?'#fff3c7':'#ffd36a',alpha:a*(1-age)*.9,width:1.4,glow:5});
    }
    if(['blobfish','cloudlet','captainotter'].includes(id))for(let i=0;i<(lite?2:4);i++){
      const age=((t*.13+i/4)%1+1)%1,cx=.58+age*.1+Math.sin(t*.5+i)*.025,cy=.48-age*.19,r=.009+age*.014,points=[];
      for(let j=0;j<=20;j++){const angle=j/20*Math.PI*2;points.push({x:cx+Math.cos(angle)*r,y:cy+Math.sin(angle)*r*1.5});}
      lines.push({points,color:id==='blobfish'?'#f9d6df':id==='cloudlet'?'#ded5ff':'#d1f6e9',alpha:a*Math.sin(Math.PI*age)*.6,width:1.1,glow:2});
    }
    if(['coralchef','pearljelly'].includes(id))for(let i=0;i<(lite?3:6);i++){
      const age=((t*.12+i/6)%1+1)%1,cx=.32+(i%3)*.13+Math.sin(t*.5+i)*.018,cy=.53-age*.21,r=.008+age*.012,points=[];
      for(let j=0;j<=8;j++){const angle=j/8*Math.PI*2,reach=j%2?.3:1;points.push({x:cx+Math.cos(angle)*r*reach,y:cy+Math.sin(angle)*r*1.5*reach});}
      lines.push({points,color:id==='coralchef'?['#ffe4b3','#ffd0bf'][i%2]:['#d9ceff','#cdf5ef'][i%2],alpha:a*Math.sin(Math.PI*age)*.65,width:1.25,glow:3});
    }
    if(id==='mermaid'){
      const kiss=mermaidGesture(rewardElapsed).kiss;
      if(kiss>0)for(let i=0;i<(lite?2:3);i++){
        const age=clamp((rewardElapsed-3.4-i*.17)/1.55,0,1),r=.009+age*.025;
        const cx=.5+(.72-.5)/1.6+age*(.10+i*.023),cy=.5+(.34-.5)/1.6-age*.17,points=[];
        for(let j=0;j<=24;j++){
          const angle=j/24*Math.PI*2;
          points.push({x:cx+r*Math.sin(angle)**3,y:cy-r*(13*Math.cos(angle)-5*Math.cos(2*angle)-2*Math.cos(3*angle)-Math.cos(4*angle))/16});
        }
        lines.push({points,color:i%2?'#ffd7e7':'#ffb8d4',alpha:a*kiss*Math.sin(Math.PI*age)*.8,width:1.4,glow:2});
      }
    }
    if(id==='piriltop')for(let i=0;i<(lite?3:6);i++){
      const age=((t*.13+i/6)%1+1)%1,cx=.33+age*(i%2?-.16:.15),cy=.48-age*.21+(i%3)*.06,r=.009+age*.012,points=[];
      for(let j=0;j<=8;j++){const angle=j/8*Math.PI*2,reach=j%2?.3:1;points.push({x:cx+Math.cos(angle)*r*reach,y:cy+Math.sin(angle)*r*1.5*reach});}
      lines.push({points,color:['#c5f6ed','#e3ceff','#ffe3bb'][i%3],alpha:a*Math.sin(Math.PI*age)*.6,width:1.3,glow:3});
    }
    if(id==='eel')for(let i=0;i<count;i++){
      // Short branching discharges originate along the body, never on a ring.
      const x=.34+(i%6)/5*.34,side=i%2?1:-1,y=.51+side*.035+Math.sin(t-x*5.8)*.018,points=[];
      const reach=.09+.055*(1+Math.sin(t*.9+i*1.7))/2;
      for(let j=0;j<6;j++){
        const u=j/5,jag=j===0||j===5?0:Math.sin(j*4.7+i+t*1.8)*.018;
        points.push({x:x+u*(i%3-1)*.07+jag,y:y+side*reach*u});
      }
      lines.push({points,color:i%2?'#b9efff':'#dfddff',alpha:a*(.42+.18*(1+Math.sin(t*1.4+i))/2),width:1.25,glow:6});
    }
    if(id==='lina'){
      const colors=['#ff9fbe','#ffbd8a','#fff2a6','#a8efc5','#a4dcff','#c5b5ff'];
      for(let i=0;i<(lite?6:12);i++){
        const fan=(i/(lite?5:11)-.5),points=[],sway=Math.sin(t-1.2)*.018;
        for(let j=0;j<8;j++){
          const u=j/7;
          points.push({x:.315-u*(.21+.035*Math.sin(t*.8+i)),y:.535+sway+fan*u*.42+Math.sin(t*1.2-u*4+i*.2)*.012*u});
        }
        lines.push({points,color:colors[i%6],alpha:a*(.48+.16*(1+Math.sin(t*.7+i))/2),width:1.7,glow:7});
      }
    }
    if(id==='axolotl')for(let i=0;i<(lite?3:5);i++){
      const age=((t*.13+i/(lite?3:5))%1+1)%1,cx=.64+(i%3)*.07+Math.sin(t*.7+i)*.012,cy=.57-age*.23,r=.010+age*.009,points=[];
      for(let j=0;j<=20;j++){const theta=j/20*Math.PI*2;points.push({x:cx+Math.cos(theta)*r,y:cy+Math.sin(theta)*r*1.5});}
      lines.push({points,color:i%2?'#e1f8ff':'#fbddeb',alpha:a*Math.sin(Math.PI*age)*.56,width:1,glow:2});
    }
    if(['patrick','gary'].includes(id))for(let i=0;i<(lite?3:7);i++){
      const age=((t*.17+i/(lite?3:7))%1+1)%1;
      const mouthX=id==='gary'?.68:.52,mouthY=id==='gary'?.65:.46;
      const cx=mouthX+Math.sin(t*.6+i)*.045+age*.10,cy=mouthY-age*.33,r=.009+age*.022,points=[];
      for(let j=0;j<=24;j++){const angle=j/24*Math.PI*2;points.push({x:cx+Math.cos(angle)*r,y:cy+Math.sin(angle)*r*1.5});}
      lines.push({points,color:i%2?'#e2f9ff':'#b4e8f5',alpha:a*Math.sin(Math.PI*age)*.72,width:1.25,glow:2});
    }
    if(['spongebob','mrkrabs'].includes(id)){
      const colors=id==='mrkrabs'?['#ffd6a8','#ffafbd']:['#ffb6d3','#ffdfec'];
      const count=lite?2:3;
      // Small outgoing hearts suggest a blown kiss, with smooth fades and no flash.
      for(let i=0;i<count;i++){
        const age=((t*.11+i/count)%1+1)%1,mouthY=id==='mrkrabs'?.5:.43;
        const cx=.5+(.484-.5)/1.6+age*.12,cy=.5+(mouthY-.5)/1.6-age*.12+Math.sin(t+i)*.009,r=.012+age*.043,points=[];
        for(let j=0;j<=24;j++){
          const angle=j/24*Math.PI*2;
          points.push({x:cx+r*Math.sin(angle)**3,y:cy-r*(13*Math.cos(angle)-5*Math.cos(2*angle)-2*Math.cos(3*angle)-Math.cos(4*angle))/16});
        }
        lines.push({points,color:colors[i%2],alpha:a*Math.sin(Math.PI*age)*.8,width:1.8});
      }
    }
    if(['plankton','squidward','sandy'].includes(id))for(let i=0;i<(lite?2:4);i++){
      const age=((t*.14+i/4)%1+1)%1;
      const cx=.35+(i%2)*.29,cy=.43-age*.20,r=.009+age*.012,points=[];
      for(let j=0;j<=8;j++){
        const angle=j/8*Math.PI*2,reach=j%2?.35:1;
        points.push({x:cx+Math.cos(angle)*r*reach,y:cy+Math.sin(angle)*r*1.5*reach});
      }
      lines.push({points,color:id==='plankton'?'#d6f2a0':id==='squidward'?'#bddbed':'#f9dab4',alpha:a*Math.sin(Math.PI*age)*.65,width:1.35,glow:2});
    }
    return lines;
  }
  function renderEffects(canvas,id,phase,amount,{lite=false,rewardElapsed=NaN}={}){
    const ctx=context(canvas);if(!ctx)return false;
    try{
      const width=lite?160:256,height=Math.round(width/1.5);
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      ctx.clearRect(0,0,width,height);
      for(const line of effects(id,phase,amount,{lite,rewardElapsed})){
        ctx.beginPath();line.points.forEach((p,i)=>i?ctx.lineTo(p.x*width,p.y*height):ctx.moveTo(p.x*width,p.y*height));
        ctx.strokeStyle=line.color;ctx.globalAlpha=line.alpha;ctx.lineWidth=line.width;ctx.lineCap='round';ctx.lineJoin='round';
        ctx.shadowColor=line.color;ctx.shadowBlur=line.glow?(lite?3:line.glow):0;ctx.stroke();
      }
      ctx.globalAlpha=1;ctx.shadowBlur=0;return true;
    }catch(_){return false;}
  }
  return {species,supports,point,plan,render,effects,renderEffects,mermaidGesture};
});
