const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../js/akvaryum-expressive.js'),R=require('../js/akvaryum-rewards.js');
const faces={eel:[.86,.52],angler:[.83,.55],mantis:[.7,.27],crab:[.65,.37],lina:[.85,.44],spongebob:[.5,.36],patrick:[.51,.34],mrkrabs:[.49,.4],hammerhead:[.82,.47],axolotl:[.80,.52],
 catfish:[.77,.44],megalodon:[.85,.41],seal:[.88,.37],penguin:[.81,.27],plankton:[.503,.40],gary:[.42,.45],squidward:[.50,.28],sandy:[.49,.32],mermaid:[.70,.23],piriltop:[.74,.43],blobfish:[.66,.44],cloudlet:[.80,.45],captainotter:[.75,.26],coralchef:[.75,.35],pearljelly:[.78,.29],odin:[.82,.40]};
test('every new creature keeps a pinned face, bounded whole silhouette and non-folding shared mesh edges',()=>{
 for(const id of E.species)for(const lite of [false,true])for(let t=0;t<6.3;t+=.18)for(const boost of [0,.5,1]){
  const [x,y]=faces[id];assert.deepEqual(E.point(id,x,y,t,{boost}),{x,y},id+' face');
  const mesh=E.plan(id,t,{boost,lite});assert.ok(mesh.triangles.length<=160);
  for(const vertex of mesh.vertices){assert.ok(vertex.target.x>=0&&vertex.target.x<=1&&vertex.target.y>=0&&vertex.target.y<=1);}
  for(const indices of mesh.triangles){const [a,b,c]=indices.map(i=>mesh.vertices[i].target);assert.ok((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>0,id+' triangle must not fold');}
 }
});
test('the raised hand, claws, feelers and veil have visible local motion without detached parts',()=>{
 const tips={eel:[.16,.55],angler:[.885,.24],mantis:[.88,.29],crab:[.4,.63],lina:[.21,.68],spongebob:[.755,.32],patrick:[.71,.38],mrkrabs:[.3,.34],hammerhead:[.16,.55],axolotl:[.62,.79],
  catfish:[.08,.42],megalodon:[.09,.31],seal:[.59,.65],penguin:[.80,.72],plankton:[.418,.14],gary:[.56,.37],squidward:[.395,.615],sandy:[.662,.548],mermaid:[.18,.84],piriltop:[.18,.58],blobfish:[.40,.73],cloudlet:[.18,.58],captainotter:[.86,.59],coralchef:[.29,.80],pearljelly:[.17,.72],odin:[.62,.80]};
 for(const id of E.species){const [x,y]=tips[id],frames=Array.from({length:40},(_,i)=>E.point(id,x,y,i/40*Math.PI*2,{boost:1}));
  const span=Math.hypot(Math.max(...frames.map(p=>p.x))-Math.min(...frames.map(p=>p.x)),Math.max(...frames.map(p=>p.y))-Math.min(...frames.map(p=>p.y)));
  assert.ok(span>.018,id+' appendage should visibly move');
  for(const t of [0,1,100])assert.deepEqual(E.point(id,x,y,t,{moving:false,boost:1}),{x,y});
 }
});
test('new swimmers visibly move both tail and fins during normal strokes and strengthen the motion for rewards',()=>{
 const limbs={catfish:[[.08,.42],[.54,.56],[.75,.66]],megalodon:[[.09,.31],[.43,.76]],
  seal:[[.10,.44],[.59,.65]],penguin:[[.24,.34],[.80,.72]]};
 for(const [id,points] of Object.entries(limbs))for(const [x,y] of points){
  const span=boost=>{
   const frames=Array.from({length:40},(_,i)=>E.point(id,x,y,i/40*Math.PI*2,{boost}));
   const xs=frames.map(p=>p.x),ys=frames.map(p=>p.y);
   return Math.hypot(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  };
  const swim=span(0);
  assert.ok(swim>.014,id+' should visibly move at '+x+','+y);
  assert.ok(span(1)>swim,id+' reward should strengthen the stroke');
 }
});
function renderer(){
 const stats={created:0,transforms:0,draws:0,glows:0,strokes:0,mouths:0,images:[]};
 const doc={createElement(){stats.created++;return {ownerDocument:doc,width:0,height:0,getContext(){return {clearRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},clip(){},transform(...args){assert.ok(args.every(Number.isFinite));stats.transforms++;},drawImage(image){stats.draws++;stats.images.push(image);},fillRect(){},fill(){},bezierCurveTo(){stats.mouths++;},createLinearGradient(){return {addColorStop(){}};},stroke(){stats.strokes++;},createRadialGradient(){stats.glows++;return {addColorStop(){}};}};}};}};
 return {doc,canvas:doc.createElement('canvas'),image:{src:'fixture-'+Math.random(),complete:true,naturalWidth:640,naturalHeight:426},stats};
}
test('mermaid greeting turns to the viewer, waves, blows one kiss, then returns smoothly to swimming',()=>{
 const idle=E.mermaidGesture(NaN);assert.deepEqual(idle,{weights:[1,0,0,0],front:0,wave:0,kiss:0});
 assert.equal(E.mermaidGesture(1.2).wave,1);assert.equal(E.mermaidGesture(2.8).weights[2],1);
 assert.equal(E.mermaidGesture(4).weights[3],1);assert.ok(E.mermaidGesture(4).kiss>0);
 for(let elapsed=0;elapsed<=5.6;elapsed+=.013){
  const pose=E.mermaidGesture(elapsed),next=E.mermaidGesture(elapsed+.001);
  assert.ok(Math.abs(pose.weights.reduce((a,b)=>a+b,0)-1)<1e-12);
  assert.ok(pose.weights.every(w=>w>=0&&w<=1));
  assert.ok(Math.max(...pose.weights.map((w,i)=>Math.abs(w-next.weights[i])))<.004,'no sudden pose switch');
 }
 for(const elapsed of [-1,0,1,2,3,5.6,9,NaN])assert.deepEqual(E.effects('mermaid',1,1,{rewardElapsed:elapsed}),[]);
 assert.deepEqual(E.mermaidGesture(5.6),idle);
 const hearts=E.effects('mermaid',1,.8,{rewardElapsed:4});assert.equal(hearts.length,3);
 assert.equal(E.effects('mermaid',1,.8,{rewardElapsed:4,lite:true}).length,2);
 assert.ok(hearts.every(h=>h.alpha>0&&h.alpha<=.8&&h.points.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)));
 assert.equal(E.effects('piriltop',1,1).length,6);assert.equal(E.effects('piriltop',1,1,{lite:true}).length,3);
 assert.deepEqual(E.effects('piriltop',1,0),[]);
});
test('mermaid atlas poses are shared across pupils, preserve the face and fail safely to the swimming image',()=>{
 const h=renderer(),atlas={src:'mermaid-test-sheet',complete:true,naturalWidth:1280,naturalHeight:852};
 const options={moving:true,boost:.8,rewardElapsed:1.3,atlas};
 assert.equal(E.render(h.canvas,h.image,'mermaid',1,options),true);assert.ok(h.stats.images.includes(atlas));
 const peer=h.doc.createElement('canvas'),count=h.stats.created,transforms=h.stats.transforms;
 assert.equal(E.render(peer,h.image,'mermaid',1,options),true);assert.equal(h.stats.created,count);assert.equal(h.stats.transforms,transforms);
 for(let phase=0;phase<6.3;phase+=.12)for(const lite of [true,false]){
  const mesh=E.plan('mermaid',phase,{greeting:1,boost:1,lite});
  assert.deepEqual(E.point('mermaid',.70,.23,phase,{greeting:1,boost:1}),{x:.70,y:.23});
  for(const ix of mesh.triangles){const [a,b,c]=ix.map(i=>mesh.vertices[i].target);assert.ok((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>0);}
 }
 const fallback=renderer();assert.equal(E.render(fallback.canvas,fallback.image,'mermaid',1,{moving:true,rewardElapsed:1.3}),true);
 assert.ok(fallback.stats.images.includes(fallback.image));
 const before=h.stats.images.filter(i=>i===atlas).length;
 E.render(h.canvas,h.image,'mermaid',2,{moving:false,rewardElapsed:4,atlas});
 assert.equal(h.stats.images.filter(i=>i===atlas).length,before,'motion off never displays a greeting');
});
test('render caches one shared frame across pupils, draws an intact rest image and handles missing canvas/source safely',()=>{
 const h=renderer();assert.equal(E.render(h.canvas,h.image,'spongebob',1,{moving:true,boost:1}),true);assert.ok(h.stats.transforms>0);const count=h.stats.created,transforms=h.stats.transforms;
 const peer=h.doc.createElement('canvas');assert.equal(E.render(peer,h.image,'spongebob',1,{moving:true,boost:1}),true);assert.equal(h.stats.created,count+1);assert.equal(h.stats.transforms,transforms,'pupils share the same warped frame');
 assert.equal(E.render(peer,h.image,'spongebob',9,{moving:false}),true);assert.equal(h.stats.transforms,transforms,'rest uses one whole image, never mesh slices');
 assert.equal(E.render(peer,{...h.image,complete:false},'spongebob',1,{moving:true}),false);assert.equal(E.render({getContext:()=>null,ownerDocument:h.doc},h.image,'spongebob',1),false);
 assert.equal(E.render(peer,h.image,'ray',1),false);assert.equal(E.plan('ray',1),null);
});
test('lightweight rendering stays bounded and fener light follows the moving lure',()=>{
 const h=renderer();assert.equal(E.render(h.canvas,h.image,'angler',1,{moving:true,boost:1,lite:true,width:500,dpr:3}),true);
 assert.equal(h.canvas.width,112);assert.ok(h.stats.transforms<=60);assert.equal(h.stats.glows,1);
});
test('all expressive celebrations are distinct, smoothly return to normal and stay within the existing route offset budget',()=>{
 const signatures=new Set();for(const id of E.species){const profile=R.profile(id);assert.ok(profile.duration<=(id==='mermaid'?5.6:4.3));assert.notEqual(profile.kind,'greet');
  const frames=Array.from({length:50},(_,i)=>R.pose(id,i*profile.duration/50));signatures.add(JSON.stringify(frames));
  assert.deepEqual(R.pose(id,profile.duration),R.pose(id,NaN));
  for(const pose of frames){assert.ok(Math.abs(pose.x)<=5&&Math.abs(pose.y)<=11&&Math.abs(pose.bank)<=8);assert.ok(pose.scaleX>=.94&&pose.scaleY>=.94);}
 }
 assert.equal(signatures.size,E.species.length);assert.equal(R.profile('spongebob').kind,'sponge-dance');
 const before=R.pose('spongebob',0),peak=R.pose('spongebob',1);assert.ok(peak.scaleX!==before.scaleX&&peak.y<0,'sponge dances and hops');
});
test('electric and rainbow accents are bounded, transient and lighter in lite mode',()=>{
 for(const id of ['eel','lina']){
  assert.deepEqual(E.effects(id,1,0),[]);const full=E.effects(id,1,1),lite=E.effects(id,1,1,{lite:true});
  assert.equal(full.length,12);assert.equal(lite.length,6);assert.notDeepEqual(full,E.effects(id,2,1));
  for(const line of full){assert.ok(line.alpha>0&&line.alpha<=.7);for(const p of line.points)assert.ok(p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);}
  const h=renderer();assert.equal(E.renderEffects(h.canvas,id,1,1),true);assert.equal(h.stats.strokes,12);
  assert.equal(E.renderEffects(h.canvas,id,2,0),true);assert.equal(h.stats.strokes,12,'finished rewards draw no lingering accents');
 }
 assert.equal(new Set(E.effects('lina',1,1).map(line=>line.color)).size,6);
 assert.equal(E.renderEffects({getContext:()=>null},'eel',1,1),false);
});
test('crab dances laterally several times while eel orbits and the angler jaw opens below a stable face',()=>{
 const values=Array.from({length:181},(_,i)=>R.pose('crab',i*.02).lateral);assert.ok(Math.max(...values)>.1&&Math.min(...values)<-.1);
 const signs=values.filter(v=>Math.abs(v)>.001).map(Math.sign);assert.ok(signs.filter((v,i)=>i&&v!==signs[i-1]).length>=5);
 assert.ok(R.pose('eel',1).orbitX>0&&R.pose('eel',2.5).orbitX<0);assert.ok(R.pose('eel',1.8).orbitY<-.2);
 const closed=E.point('angler',.82,.66,1,{boost:0}),open=E.point('angler',.82,.66,1,{boost:1});assert.ok(open.y-closed.y>.06);
 const upper=E.point('crab',.64,.57,.8,{boost:1}),lower=E.point('crab',.64,.65,.8,{boost:1});assert.ok(upper.y<.57&&lower.y<.65,'both claws lift as one connected shape');
});
test('character kisses and Patrick bubbles stop cleanly while walking feet retain a connected body',()=>{
 const signatures=new Set();
 for(const id of ['spongebob','patrick','mrkrabs']){
  const lines=E.effects(id,1,1);assert.equal(lines.length,id==='patrick'?7:3);assert.equal(E.effects(id,1,1,{lite:true}).length,id==='patrick'?3:2);assert.deepEqual(E.effects(id,1,0),[]);signatures.add(JSON.stringify(lines));
  for(const line of lines){assert.equal(line.points.length,25);assert.ok(line.alpha>=0&&line.alpha<=.8);}
  for(const lite of [true,false])for(let t=0;t<6.3;t+=.2){
   const mesh=E.plan(id,t,{walking:true,boost:1,lite});for(const ix of mesh.triangles){const [a,b,c]=ix.map(i=>mesh.vertices[i].target);assert.ok((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>0);}
   const [x,y]=faces[id];assert.deepEqual(E.point(id,x,y,t,{walking:true,boost:1}),{x,y});
  }
 }
 assert.equal(signatures.size,3);
});
test('rainbow rays emerge from the tail and electrical bolts emerge along the body instead of surrounding rings',()=>{
 for(let t=0;t<12;t+=.2)for(const lite of [false,true]){
  for(const ray of E.effects('lina',t,1,{lite})){
   assert.equal(ray.points.length,8);assert.ok(ray.points[0].x>=.30&&ray.points[0].x<=.33);assert.ok(ray.points[0].y>.50&&ray.points[0].y<.57);
   assert.ok(ray.points.at(-1).x<.15);assert.ok(ray.points.every((p,i)=>!i||p.x<ray.points[i-1].x),'each ray travels outward from the tail');
  }
  const bolts=E.effects('eel',t,1,{lite});assert.ok(new Set(bolts.map(b=>b.points[0].x)).size>=5);
  for(const bolt of bolts){assert.equal(bolt.points.length,6);assert.ok(bolt.points[0].x>=.34&&bolt.points[0].x<=.69);assert.ok(Math.abs(bolt.points[0].y-.51)<.06);assert.ok(Math.abs(bolt.points.at(-1).y-bolt.points[0].y)>.08);assert.ok(bolt.glow>0);}
 }
});
test('axolotl gills, tail and waving hand move visibly while the face stays pinned; new reward bubbles stop completely',()=>{
 const points=[[.64,.32],[.92,.35],[.62,.79],[.16,.55]];
 for(const [x,y] of points){const frames=Array.from({length:60},(_,i)=>E.point('axolotl',x,y,i/10,{boost:1}));assert.ok(Math.hypot(Math.max(...frames.map(p=>p.x))-Math.min(...frames.map(p=>p.x)),Math.max(...frames.map(p=>p.y))-Math.min(...frames.map(p=>p.y)))>.015);}
 for(let t=0;t<8;t+=.1){assert.deepEqual(E.point('hammerhead',.82,.47,t,{boost:1}),{x:.82,y:.47});assert.deepEqual(E.point('axolotl',.80,.52,t,{boost:1}),{x:.80,y:.52});}
 assert.equal(E.effects('axolotl',1,1).length,5);assert.equal(E.effects('axolotl',1,1,{lite:true}).length,3);assert.deepEqual(E.effects('axolotl',1,0),[]);
 for(const line of E.effects('axolotl',1,1)){assert.equal(line.points.length,21);assert.ok(line.alpha>0&&line.alpha<.6);assert.ok(line.points.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1));}
 assert.equal(R.profile('hammerhead').kind,'hammer-glide');assert.equal(R.profile('axolotl').kind,'gill-wave');
});

test('SpongeBob eyes grow only for a reward, while Patrick and Gary produce round bubbles',()=>{
 const ellipses=[];
 const h=renderer(),oldCreate=h.doc.createElement;
 h.doc.createElement=()=>{
  const canvas=oldCreate(),get=canvas.getContext;
  canvas.getContext=()=>({...get(),ellipse(x,y,rx,ry){ellipses.push([x,y,rx,ry]);},fill(){}});
  return canvas;
 };
 const canvas=h.doc.createElement('canvas');
 E.render(canvas,h.image,'spongebob',.75,{moving:true,boost:1});
 assert.ok(ellipses.some(([,cy,rx,ry])=>Math.abs(cy-canvas.height*.239)<.01&&rx>canvas.width*.054&&ry>canvas.height*.082));
 const drawn=ellipses.length;E.render(canvas,h.image,'spongebob',1,{moving:false,boost:0});assert.equal(ellipses.length,drawn);
 for(const id of ['gary','patrick']){
  const effects=E.effects(id,2,1);
  assert.equal(effects.length,7);assert.equal(E.effects(id,2,1,{lite:true}).length,3);
  assert.deepEqual(E.effects(id,2,0),[]);
  for(const line of effects)assert.deepEqual(line.points[0],line.points.at(-1));
 }
 for(const id of ['plankton','squidward','sandy']){
  assert.equal(E.effects(id,2,1).length,4);
  assert.equal(E.effects(id,2,1,{lite:true}).length,2);
  assert.deepEqual(E.effects(id,2,0),[]);
 }
});

test('megalodon tail has frequent intermediate poses even in lightweight mode and its jaw closes without growing the body',()=>{
 for(const lite of [false,true]){
  const h=renderer(),frames=new Set();
  for(let i=0;i<30;i++){assert.equal(E.render(h.canvas,h.image,'megalodon',i*.05,{moving:true,lite}),true);frames.add(h.stats.images.at(-1));}
  assert.ok(frames.size>=16,'slow tail strokes must not freeze across several draw frames');
  const painted=h.stats.mouths;
  E.render(h.canvas,h.image,'megalodon',1,{moving:true,boost:1,lite});assert.ok(h.stats.mouths>painted);
  const open=h.stats.mouths;E.render(h.canvas,h.image,'megalodon',1.1,{moving:true,boost:0,lite});assert.equal(h.stats.mouths,open);
  E.render(h.canvas,h.image,'megalodon',1.2,{moving:false,boost:1,lite});assert.equal(h.stats.mouths,open);
 }
 const closed=E.point('megalodon',.89,.62,1,{boost:0}),open=E.point('megalodon',.89,.62,1,{boost:1});assert.ok(open.y-closed.y>.08);
 assert.deepEqual(E.point('megalodon',.85,.41,1,{boost:1}),{x:.85,y:.41});
 for(let elapsed=0;elapsed<=4.3;elapsed+=.03){const pose=R.pose('megalodon',elapsed);assert.equal(pose.scaleX,1);assert.equal(pose.scaleY,1);assert.equal(pose.phase,0);}
 assert.equal(R.profile('megalodon').kind,'jaw-open');
});
test('new sea friends have transient bubble or pearl effects with bounded lightweight counts',()=>{
 for(const id of ['blobfish','cloudlet','captainotter','coralchef','pearljelly']){
  assert.deepEqual(E.effects(id,1,0),[]);const full=E.effects(id,1,1),lite=E.effects(id,1,1,{lite:true});assert.ok(full.length>lite.length&&full.length<=6);
  assert.notDeepEqual(full,E.effects(id,2,1));
  for(const line of full){assert.ok(line.alpha>=0&&line.alpha<=.7);assert.ok(line.points.every(p=>Number.isFinite(p.x+p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1));}
  const h=renderer();assert.equal(E.renderEffects(h.canvas,id,1,1),true);assert.equal(h.stats.strokes,full.length);E.renderEffects(h.canvas,id,2,0);assert.equal(h.stats.strokes,full.length);
 }
});
