/* Kum saatinin 3B katmanı. three.js (r128) yalnızca bu görünüm açılınca yüklenir.
   Ölçüler sand-timer.js ile aynıdır: 1 birim = 0,01; boğaz orijindedir. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./sand-timer.js'));
  else root.SandTimer3D=factory(root.SandTimer);
})(typeof window==='object'?window:this,function(sand){
  'use strict';
  const UNIT=.01,WALL=1.5,AROUND=56,EDGE=30,FACE=16,{NECK,TOP,BOTTOM,FULL_LEVEL,REPOSE}=sand;
  const inner=y=>Math.max(1,sand.radius(y)-WALL);
  const STEP=1;
  const upperVolume=(function(){let v=0;for(let y=FULL_LEVEL;y<NECK;y+=STEP)v+=inner(y+STEP/2)**2*STEP;return v;})();
  const bulbVolume=(function(){let v=0;for(let y=TOP;y<NECK;y+=STEP)v+=inner(y+STEP/2)**2*STEP;return v;})();
  /* Bir haznedeki kumun kesiti: yüzey y=level(d). Hacim (π hariç) her yükseklikte
     duvarla yüzey arasında kalan halkadan hesaplanır. */
  function volumeOf(from,to,surface){
    let v=0;
    for(let y=from+STEP/2;y<to;y+=STEP){
      const r=inner(y),cut=surface(y);
      v+=Math.max(0,cut.outside?r*r-Math.min(r,cut.d)**2:Math.min(r,cut.d)**2)*STEP;
    }
    return v;
  }
  function craterDistance(value){// crater() ters fonksiyonu
    if(value<=0)return Infinity;
    const s=(1-(value>.25?value:Math.sqrt(value)-.25))*62+5.4;return Math.sqrt(Math.max(0,s*s-30));
  }
  function solve(target,lo,hi,volume){
    for(let i=0;i<26;i++){const mid=(lo+hi)/2;if(volume(mid)>target)lo=mid;else hi=mid;}
    return (lo+hi)/2;
  }
  // Üst kum: ortası çöken yüzey. y >= cut + derinlik*crater(d) olan noktalar kumdur.
  function upperProfile(ratio){
    const depth=sand.craterDepth(ratio)*1.15;
    const cut=solve(upperVolume*ratio,TOP-60,NECK+2,c=>volumeOf(TOP,NECK,y=>
      y<c?{d:0}:depth<.01||y>=c+depth*sand.crater(0)?{d:Infinity}:{outside:true,d:craterDistance((y-c)/depth)}));
    return {cut,level:d=>cut+depth*sand.crater(d)};
  }
  // Alt kum: doğal yığılma açısında koni.
  function lowerProfile(ratio){
    const apex=solve(upperVolume*(1-ratio),NECK-80,BOTTOM,a=>volumeOf(NECK,BOTTOM,y=>({d:Math.max(0,(y-a)/REPOSE)})));
    return {apex,level:d=>apex+REPOSE*d};
  }
  function contact(level,from,to){// yüzeyin cama değdiği yükseklik
    let lo=from,hi=to;
    const above=y=>y<level(inner(y));
    if(!above(lo))return lo;
    if(above(hi))return hi;
    for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(above(mid))lo=mid;else hi=mid;}
    return (lo+hi)/2;
  }
  // Dönel kesit: [d,y] noktaları. İlk EDGE+1 tanesi cam boyunca, kalanı yüzeyde.
  function upperSection(ratio){
    const p=upperProfile(ratio),end=NECK+5,start=Math.min(end,contact(p.level,TOP,NECK)),wall=[],face=[];
    for(let i=0;i<=EDGE;i++){const y=end+(start-end)*i/EDGE;wall.push([inner(y),y]);}
    const d0=inner(start);
    for(let i=0;i<=FACE;i++){const d=d0*(1-i/FACE);face.push([d,Math.min(end,Math.max(start,p.level(d)))]);}
    return {wall,face,level:p.level,reach:d0};
  }
  function lowerSection(ratio){
    const p=lowerProfile(ratio),start=Math.max(NECK,Math.min(BOTTOM,contact(p.level,NECK,BOTTOM))),wall=[],face=[];
    const d0=Math.min(inner(start),Math.max(0,(BOTTOM-p.apex)/REPOSE));
    for(let i=0;i<=EDGE;i++){const y=BOTTOM+(start-BOTTOM)*i/EDGE;wall.push([start>=BOTTOM-.01?d0:inner(y),y]);}
    for(let i=0;i<=FACE;i++){const d=d0*(1-i/FACE);face.push([d,Math.min(BOTTOM,p.level(d))]);}
    return {wall,face,apex:p.apex,level:p.level,reach:d0};
  }
  let volumeSamples;
  function flipBody(progress){
    if(!volumeSamples){
      volumeSamples=[];
      const step=9;
      for(let y=2;y<BOTTOM-NECK;y+=step*.7)for(let x=-99;x<=99;x+=step)for(let z=-99;z<=99;z+=step){const d=Math.hypot(x,z);if(d<inner(NECK+y))volumeSamples.push({x,y,z,d});}
    }
    return sand.settle(volumeSamples,upperVolume/bulbVolume,sand.flipPose(progress));
  }
  function supported(){
    try{const c=document.createElement('canvas');return Boolean(window.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')));}catch(error){return false;}
  }
  let loading;
  function loadThree(){
    if(window.THREE)return Promise.resolve(window.THREE);
    if(!loading)loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='/js/vendor/three-r128.min.js';
      script.onload=()=>window.THREE?resolve(window.THREE):reject(new Error('three.js yüklenemedi'));
      script.onerror=()=>{script.remove();loading=null;reject(new Error('three.js yüklenemedi'));};
      document.head.appendChild(script);
    });
    return loading;
  }
  const FRAMES={
    wood:{cap:'#5e3517',post:'#573013',metal:0,rough:.46,grain:true,accent:'#c79a4b'},
    brass:{cap:'#c79a45',post:'#c79a45',metal:1,rough:.24,accent:'#e2c27c'},
    modern:{cap:'#39434f',post:'#b9c4cf',metal:.9,rough:.32,accent:'#b9c4cf'}
  };
  function create(host){
    const THREE=window.THREE,canvas=document.createElement('canvas');
    canvas.className='sand-solid-canvas';canvas.setAttribute('aria-hidden','true');
    const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    host.appendChild(canvas);
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(24,1,.1,60);
    const linear=hex=>new THREE.Color(hex).convertSRGBToLinear();
    // Yansımalar için küçük bir stüdyo: pencere gibi iki parlak yüzey ve ılık zemin.
    (function(){
      const studio=new THREE.Scene(),add=(color,power,w,h,x,y,z)=>{
        const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:linear(color).multiplyScalar(power),side:THREE.DoubleSide}));
        panel.position.set(x,y,z);panel.lookAt(0,0,0);studio.add(panel);
      };
      studio.background=linear('#8c929b');
      add('#ffffff',7,3,6,-6,3,4);add('#dfeaff',3.5,2,6,7,2,1);add('#ffffff',3,8,4,0,8,0);add('#b08d67',.7,14,14,0,-6,0);add('#2b2a2c',1,4,7,3,0,8);
      const maker=new THREE.PMREMGenerator(renderer);
      scene.environment=maker.fromScene(studio,.03).texture;maker.dispose();
    })();
    const key=new THREE.DirectionalLight('#fff3df',1.5);key.position.set(-2.2,6.6,3.6);key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0012;key.shadow.normalBias=.02;key.shadow.radius=9;
    Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:14});scene.add(key);
    scene.add(new THREE.HemisphereLight('#ffffff','#a58b6d',.55));
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(9,9),new THREE.ShadowMaterial({opacity:.15}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-1.94;floor.receiveShadow=true;scene.add(floor);

    function texture(size,paint,repeatX,repeatY,color){
      const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'),size);
      const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      if(color)t.encoding=THREE.sRGBEncoding;return t;
    }
    const grains=(low,high,sparkle)=>(g,size)=>{
      const image=g.createImageData(size,size);
      for(let i=0;i<size*size;i++){
        const r=Math.random(),v=r>.96?sparkle:r<.08?low*.72:low+(high-low)*Math.random();
        image.data[i*4]=image.data[i*4+1]=image.data[i*4+2]=v;image.data[i*4+3]=255;
      }
      g.putImageData(image,0,0);
    };
    const sandMap=texture(512,grains(150,248,255),1,1,true),sandBump=texture(512,grains(30,225,255),1,1);
    // Masif ağaç: damar, parçanın kendi konumundan hesaplanır; ek yeri ve tekrar oluşmaz.
    const woodOn={value:1};
    function solidWood(material,vertical){
      material.customProgramCacheKey=()=>'kum-agac-'+vertical;
      material.onBeforeCompile=shader=>{
        shader.uniforms.woodOn=woodOn;
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWood;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWood=position;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
          varying vec3 vWood;uniform float woodOn;
          float wh(vec3 p){p=fract(p*.3183+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
          float wn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
            return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
          .replace('#include <color_fragment>',`#include <color_fragment>
          if(woodOn>.5){
            vec3 w=${vertical?'vWood.yxz*vec3(.2,2.4,2.4)':'vWood'}+7.0;
            float warp=wn(w*vec3(.7,2.2,2.2))*1.1+wn(w*vec3(1.6,5.0,5.0))*.35;
            float ring=fract((length(vec2(w.y*1.6-10.0,w.z-6.1))+warp*.32)*9.0);
            float late=smoothstep(.35,.92,ring)*(1.0-smoothstep(.92,1.0,ring));
            float fibre=wn(w*vec3(5.0,95.0,95.0))*.6+wn(w*vec3(12.0,210.0,210.0))*.4;
            diffuseColor.rgb*=mix(1.18,.56,late*.75)*mix(.66,1.26,fibre);
          }`);
      };
      return material;
    }

    const world=new THREE.Group(),model=new THREE.Group();world.add(model);scene.add(world);
    const capMaterial=solidWood(new THREE.MeshPhysicalMaterial(),false),postMaterial=solidWood(new THREE.MeshPhysicalMaterial(),true),accentMaterial=new THREE.MeshStandardMaterial({metalness:1,roughness:.27});
    const lathe=(points,segments)=>new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(p[0]*UNIT,p[1]*UNIT)),segments);
    // Torna profili: köşeler yuvarlatılır; ilk ve son nokta keskin kalır.
    function turned(points){
      const out=[points[0]];
      for(let i=1;i<points.length-1;i++){
        const p=points[i],a=points[i-1],b=points[i+1],cut=(q)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]),t=Math.min(.5,(p[2]||3)/l);return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];};
        const from=cut(a),to=cut(b);
        for(let k=0;k<=6;k++){const t=k/6,u=1-t;out.push([u*u*from[0]+2*u*t*p[0]+t*t*to[0],u*u*from[1]+2*u*t*p[1]+t*t*to[1]]);}
      }
      out.push(points.at(-1));return out;
    }
    // Tornalanmış kapak ve sütunlar; alt yarı, üst yarının 180° dönmüş kopyası.
    const cap=lathe(turned([[0,163],[84,163,1.5],[87,166.5,1.5],[95,166.5,1.5],[98,163.5,1.5],[131,163.5,7],[131,177,7],[124,177.6,1.4],[124,179.4,1.4],[130,180,6],[130,192,6],[0,192]]),128);
    const post=lathe(turned([[0,0],[9.8,0,.1],[9.8,8,4],[6.8,13,4],[5.4,62,30],[7,118,6],[10.4,127,5],[9.6,135,4],[6.4,137.5,1.5],[6.4,142.5,1.5],[10.4,146,2.5],[10.4,164,1],[0,164]]),40);
    const ring=new THREE.TorusGeometry(8.1*UNIT,1.5*UNIT,10,28);ring.rotateX(Math.PI/2);
    const collar=new THREE.TorusGeometry(74*UNIT,2.6*UNIT,12,80);collar.rotateX(Math.PI/2);
    [0,1].forEach(side=>{
      const half=new THREE.Group();half.rotation.z=side*Math.PI;
      const mesh=(geometry,material,x,y,z)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x*UNIT,y*UNIT,z*UNIT);m.castShadow=m.receiveShadow=true;half.add(m);};
      mesh(cap,capMaterial,0,0,0);mesh(collar,accentMaterial,0,161.5,0);
      // x → -x simetrisi sayesinde çevrilince sütunlar yine aynı yerdedir.
      [[-98,54],[98,54],[0,-112]].forEach(p=>{mesh(post,postMaterial,p[0],0,p[1]);mesh(ring,accentMaterial,p[0],140,p[1]);});
      model.add(half);
    });
    const glassPoints=[];
    // Omuzlarda sık, boğazda yumuşak örnekleme.
    for(let i=0;i<=150;i++){const t=i/150,u=t<.5?2*t:2-2*t,y=TOP+(NECK-TOP)*(u*u*(1.6-.6*u));glassPoints.push([sand.radius(y),t<.5?NECK-y:y-NECK]);}
    const glassShape=lathe(glassPoints,128);
    const glass=side=>{
      const material=new THREE.MeshPhysicalMaterial({color:linear('#e4f3f8'),transparent:true,opacity:1,roughness:.03,metalness:0,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.25,depthWrite:false,side});
      // Cam, kenarlarda (Fresnel) belirginleşir; ortası neredeyse görünmez.
      material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
          `float facing=abs(dot(normalize(vViewPosition),normalize(normal)));
          float rim=pow(1.0-facing,3.2);
          float glow=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
          float shine=smoothstep(1.5,4.2,glow);
          vec3 edge=mix(vec3(.13,.23,.28),vec3(.62,.74,.8),smoothstep(.35,1.0,rim)*.55);
          gl_FragColor=vec4(mix(edge,vec3(1.0),shine),clamp(.012+rim*.6+shine*.62,0.0,.9));`);
      };
      return material;
    };
    const back=new THREE.Mesh(glassShape,glass(THREE.BackSide)),front=new THREE.Mesh(glassShape,glass(THREE.FrontSide));
    back.renderOrder=1;front.renderOrder=5;model.add(back,front);

    const sandMaterial=new THREE.MeshStandardMaterial({map:sandMap,bumpMap:sandBump,bumpScale:.011,roughness:1,metalness:0,vertexColors:true,envMapIntensity:.5,side:THREE.DoubleSide,toneMapped:false});
    // Işık yumuşak sıkıştırılır: güneşte beyaza, gölgede siyaha kaçmadan seçilen kum rengi kalır.
    const trueTone=side=>shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
        'vec3 lw=vec3(.2126,.7152,.0722);float li=dot(outgoingLight,lw)/max(dot(diffuseColor.rgb,lw),.001);float tone=.3+.86*(1.0-exp(-li*.62));'+side+'gl_FragColor=vec4(diffuseColor.rgb*tone*1.5,1.0);');
    };
    sandMaterial.onBeforeCompile=trueTone('');sandMaterial.customProgramCacheKey=()=>'kum-yigin';
    const RINGS=EDGE+1+FACE+1;
    function sandMesh(){
      const geometry=new THREE.BufferGeometry(),count=RINGS*(AROUND+1),index=[];
      for(const name of ['position','normal','color'])geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(count*2),2).setUsage(THREE.DynamicDrawUsage));
      for(let i=0;i<RINGS-1;i++){
        if(i===EDGE)continue;// duvar ile yüzey ayrı kenarlardır
        for(let j=0;j<AROUND;j++){const a=i*(AROUND+1)+j,b=a+AROUND+1;index.push(a,a+1,b,b,a+1,b+1);}
      }
      geometry.setIndex(index);
      const mesh=new THREE.Mesh(geometry,sandMaterial);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;model.add(mesh);return mesh;
    }
    const upper=sandMesh(),lower=sandMesh();
    const circle=Array.from({length:AROUND+1},(_,j)=>[Math.sin(j/AROUND*Math.PI*2),Math.cos(j/AROUND*Math.PI*2)]);
    const d0=rings=>rings[EDGE+1][0];
    function write(mesh,rings,colorAt,shape){
      const {position,normal,uv,color}=mesh.geometry.attributes;let n=0,arc=0;
      for(let i=0;i<rings.length;i++){
        const [d,y]=rings[i],face=i>EDGE,first=face?EDGE+1:0,last=face?rings.length-1:EDGE;
        const a=rings[Math.max(first,i-1)],b=rings[Math.min(last,i+1)];
        let nd=-(b[1]-a[1]),ny=b[0]-a[0];const length=Math.hypot(nd,ny)||1;nd/=length;ny/=length;
        // Kesit camdan yüzeye doğru ilerler; dışa bakan yön buna göre seçilir.
        const flipSign=face?(mesh===upper||mesh===lower)&&ny>0?-1:1:nd<0?-1:1;nd*=flipSign;ny*=flipSign;
        arc=i===first?0:arc+Math.hypot(d-rings[i-1][0],y-rings[i-1][1]);
        const c=colorAt(d,y,face),wall=inner(Math.max(TOP,Math.min(BOTTOM,y)));
        // Kumun cama ve tabana değdiği yerde ince bir gölge oluşur.
        const dim=shape?.94:face?1-.26*sand.smooth(1-(d0(rings)-d)/9):1-.3*sand.smooth(1-(BOTTOM-y)/12)*(y>NECK?1:0)-.1*sand.smooth(1-wall/60);
        for(let j=0;j<=AROUND;j++,n++){
          let x=d*circle[j][0],z=d*circle[j][1],h=y;
          if(shape){const p=shape({x,y:y-NECK,z,d});x=p.x;z=p.z;h=p.y+NECK;}
          position.setXYZ(n,x*UNIT,(NECK-h)*UNIT,z*UNIT);
          normal.setXYZ(n,nd*circle[j][0],-ny,nd*circle[j][1]);
          uv.setXY(n,face?x*.0034:j/AROUND*3,face?z*.0034:h*.0034);
          color.setXYZ(n,c.r*dim,c.g*dim,c.b*dim);
        }
      }
      position.needsUpdate=normal.needsUpdate=uv.needsUpdate=color.needsUpdate=true;
      if(shape)mesh.geometry.computeVertexNormals();
    }
    // Akan kum: ince bir çekirdek ile çevresinde savrulan taneler.
    const coreGeometry=new THREE.CylinderGeometry(1,1,1,14,24,true),coreRest=coreGeometry.attributes.position.clone();
    const coreMap=sandMap.clone();coreMap.needsUpdate=true;coreMap.repeat.set(.12,.8);
    const coreMaterial=new THREE.MeshStandardMaterial({map:coreMap,roughness:1,envMapIntensity:.5,toneMapped:false});
    // Kenarları koyulaşan akış, aynı renkteki yığının ve camın önünde de seçilir.
    coreMaterial.customProgramCacheKey=()=>'kum-akis';
    coreMaterial.onBeforeCompile=trueTone('tone*=mix(.4,1.0,smoothstep(.12,.8,abs(dot(normalize(vViewPosition),normalize(normal)))));');
    const core=new THREE.Mesh(coreGeometry,coreMaterial);core.frustumCulled=false;core.castShadow=true;model.add(core);
    const LOOSE=420,SPLASH=150,SLIDE=260,dots=new THREE.BufferGeometry();
    dots.setAttribute('position',new THREE.BufferAttribute(new Float32Array((LOOSE+SPLASH+SLIDE)*3),3).setUsage(THREE.DynamicDrawUsage));
    dots.setAttribute('color',new THREE.BufferAttribute(new Float32Array((LOOSE+SPLASH+SLIDE)*3),3).setUsage(THREE.DynamicDrawUsage));
    const dotMaterial=new THREE.PointsMaterial({size:.0125,vertexColors:true,sizeAttenuation:true,toneMapped:false});
    const spray=new THREE.Points(dots,dotMaterial);spray.frustumCulled=false;model.add(spray);

    let look=null,lookKey='',palette=[],layers=[],drawnRatio=-1,flipped=false,yaw=.42,pitch=.13,size='';
    function toColor(t){
      const base=sand.baseColor(look.color,look.mode,t);
      const c=Array.isArray(base)?new THREE.Color(base[0]/255,base[1]/255,base[2]/255):new THREE.Color().setHSL(base.hue/360,base.saturation/100,base.light/100);
      // Çok açık kum renkleri ışıkta beyaza kaçmasın: ton korunur, parlaklık sınırlanır.
      const tone={h:0,s:0,l:0};c.getHSL(tone);c.setHSL(tone.h,Math.min(1,tone.s*1.04),tone.l>.66?.66+(tone.l-.66)*.6:tone.l);
      return c.convertSRGBToLinear();
    }
    const colorOf=t=>palette[Math.round(sand.clamp(t)*255)];
    const upperTone=y=>1-(y-FULL_LEVEL)/(NECK-FULL_LEVEL);
    // Alt haznede bir noktanın hangi anda dolduğu, tepe yüksekliğinden bulunur.
    function lowerTone(d,y){
      const apex=y-REPOSE*d;let i=0;
      while(i<layers.length-1&&layers[i+1]>apex)i++;
      if(i>=layers.length-1)return 1;
      return (i+sand.clamp((layers[i]-apex)/Math.max(.01,layers[i]-layers[i+1])))/(layers.length-1);
    }
    function applyLook(){
      const next=sand.appearanceOf(host),name=next.color+next.mode+next.style;
      if(name===lookKey)return;
      lookKey=name;look=next;drawnRatio=-1;
      palette=Array.from({length:256},(_,i)=>toColor(i/255));
      if(!layers.length)layers=Array.from({length:41},(_,i)=>lowerProfile(1-i/40).apex);
      const f=FRAMES[look.style];
      [[capMaterial,f.cap],[postMaterial,f.post]].forEach(pair=>{
        const m=pair[0],metal=look.style==='modern'&&m===capMaterial?.55:f.metal;
        m.color=linear(pair[1]);m.metalness=metal;m.roughness=f.rough;m.clearcoat=f.grain?.55:0;m.clearcoatRoughness=.28;
      });
      woodOn.value=f.grain?1:0;accentMaterial.color=linear(f.accent);
    }
    function drawSteady(ratio){
      if(!flipped&&Math.abs(ratio-drawnRatio)<.0002&&ratio!==0&&ratio!==1)return;
      if(!flipped&&ratio===drawnRatio)return;
      drawnRatio=ratio;flipped=false;
      upper.visible=ratio>0;lower.visible=ratio<1;
      if(upper.visible){const s=upperSection(ratio);upper.level=s.level;upper.reach=s.reach;write(upper,s.wall.concat(s.face),(d,y)=>colorOf(upperTone(y)));}
      if(lower.visible){const s=lowerSection(ratio);lower.apex=s.apex;lower.level=s.level;lower.reach=s.reach;write(lower,s.wall.concat(s.face),(d,y,face)=>colorOf(face&&s.apex<BOTTOM?1-ratio:lowerTone(d,y)));}
    }
    const fullRings=(function(){
      const rings=[],start=NECK+1;
      for(let i=0;i<=EDGE;i++){const y=start+(BOTTOM-start)*i/EDGE;rings.push([inner(y),y]);}
      for(let i=0;i<=FACE;i++)rings.push([inner(BOTTOM)*(1-i/FACE),BOTTOM]);
      return rings;
    })();
    function drawFlip(progress){
      flipped=true;upper.visible=false;lower.visible=true;
      const body=flipBody(progress),blend=sand.flipPose(progress).blend,mixed=new THREE.Color();
      write(lower,fullRings,(d,y)=>mixed.copy(colorOf(lowerTone(d,y))).lerp(colorOf(upperTone(2*NECK-y)),blend),body.clampPoint);
    }
    function drawStream(state){
      const impact=lower.visible&&lower.apex?lower.apex:BOTTOM,top=Math.max(NECK,state.streamTop),bottom=Math.min(impact+1,state.streamBottom);
      core.visible=spray.visible=state.flip===null&&bottom>top;
      if(!core.visible)return;
      const p=coreGeometry.attributes.position,shade=colorOf(1-state.ratio);
      for(let i=0;i<p.count;i++){
        const y=top+(.5-coreRest.getY(i))*(bottom-top),lump=.8+.2*Math.sin(y*.55-state.seconds*46+coreRest.getX(i)*3),r=sand.streamRadius(y)*1.12*lump*UNIT;
        p.setXYZ(i,coreRest.getX(i)*r,(NECK-y)*UNIT,coreRest.getZ(i)*r);
      }
      p.needsUpdate=true;coreMap.offset.y=state.seconds*2.6%1;coreMaterial.color.copy(shade).multiplyScalar(.82);
      const position=dots.attributes.position,color=dots.attributes.color,flight=Math.max(.02,sand.fallTime(impact-NECK)),settled=state.streamBottom>=impact;
      const put=(i,x,y,z,on)=>{
        const v=.74+sand.random(i+901)*.4;
        position.setXYZ(i,x*UNIT,on?(NECK-y)*UNIT:-99,z*UNIT);color.setXYZ(i,shade.r*v,shade.g*v,shade.b*v);
      };
      for(let i=0;i<LOOSE;i++){
        const age=(state.seconds+sand.random(i+500)*flight)%flight,y=NECK+sand.fallDistance(age),turn=sand.random(i+700)*6.283,r=sand.streamRadius(y)*(.55+sand.random(i+40)*.6)+age*2.2*sand.random(i+90);
        put(i,Math.cos(turn)*r,y,Math.sin(turn)*r,y>=top&&y<=bottom);
      }
      for(let i=0;i<SPLASH;i++){
        const age=(state.seconds*.9+sand.random(i+111))%.62,turn=sand.random(i+17)*6.283,d=age*(10+sand.random(i+61)*34);
        put(LOOSE+i,Math.cos(turn)*d,Math.min(impact+REPOSE*d-.5,impact-age*(16+sand.random(i)*40)+210*age*age),Math.sin(turn)*d,settled&&state.flowing);
      }
      // Yığının yamacından yuvarlanan ve üstte huniye kayan taneler.
      const base=lower.visible?lower.reach:0,brim=upper.visible?upper.reach:0;
      for(let i=0;i<SLIDE;i++){
        const n=LOOSE+SPLASH+i,turn=sand.random(i+313)*6.283,age=(state.seconds*(.32+sand.random(i+77)*.3)+sand.random(i+419))%1,down=i%3!==0;
        const d=down?base*Math.pow(age,.8)*(.45+.55*sand.random(i+5)):brim*(1-age*age)*.9;
        const y=down?(lower.visible?lower.level(d)-.55:0):upper.visible?upper.level(d)-.55:0;
        put(n,Math.cos(turn)*d,y,Math.sin(turn)*d,state.flowing&&settled&&(down?base>4:brim>10));
      }
      position.needsUpdate=color.needsUpdate=true;
    }
    function resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,window.devicePixelRatio||1)*quality,next=w+'x'+h+'@'+ratio;
      if(!w||!h||next===size)return Boolean(w&&h);
      size=next;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();return true;
    }
    // Yavaş tahtalarda önce çözünürlük, sonra kare sayısı düşürülür.
    let quality=1,slow=0,lastStart=0,skip=false;
    function draw(state){
      const now=performance.now(),gap=now-lastStart;lastStart=now;
      if(state.flowing&&gap<400){
        slow=gap>45?slow+1:Math.max(0,slow-.5);
        if(slow>14&&quality>.5){quality=Math.max(.5,quality-.25);slow=0;if(quality<=.5)renderer.shadowMap.autoUpdate=false;}
      }
      if(quality<=.5&&state.flowing){skip=!skip;if(skip)return;}
      if(!resize())return;
      applyLook();
      if(state.flip===null){drawSteady(state.ratio);model.rotation.z=0;model.position.y=0;model.scale.setScalar(1);}
      else{const p=sand.flipPose(state.flip);drawFlip(state.flip);model.rotation.z=-p.turn;model.position.y=.18*p.lift;model.scale.setScalar(1-.1*p.lift);renderer.shadowMap.needsUpdate=true;}
      drawStream(state);
      world.rotation.y=state.flip===null?yaw:yaw*(1-sand.flipPose(state.flip).lift*.6);
      const distance=10.9;camera.position.set(0,Math.sin(pitch)*distance,Math.cos(pitch)*distance);camera.lookAt(0,-.02,0);
      renderer.render(scene,camera);
    }
    let drag=null,onTurn=()=>{};
    canvas.addEventListener('pointerdown',event=>{drag={x:event.clientX,y:event.clientY,yaw,pitch};if(canvas.setPointerCapture)canvas.setPointerCapture(event.pointerId);});
    canvas.addEventListener('pointermove',event=>{
      if(!drag)return;
      yaw=drag.yaw+(event.clientX-drag.x)*.009;
      pitch=Math.max(-.12,Math.min(.62,drag.pitch+(event.clientY-drag.y)*.005));
      onTurn();
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(name=>canvas.addEventListener(name,()=>{drag=null;}));
    canvas.addEventListener('dblclick',()=>{yaw=.42;pitch=.13;onTurn();});
    return {draw,canvas,onTurn(callback){onTurn=callback;},show(visible){canvas.hidden=!visible;}};
  }
  return {supported,loadThree,create,upperSection,lowerSection,upperVolume,bulbVolume,flipBody,EDGE};
});
