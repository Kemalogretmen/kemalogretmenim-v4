(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SandStudioModel=api;})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const palettes={
  sunset:{name:'Gün batımı',colors:['#f8d887','#f6a36d','#ed8098','#ad83d2','#667bc0']},
  ocean:{name:'Okyanus',colors:['#d8f1d5','#88ddd1','#38b7c3','#4585c3','#6353a4']},
  candy:{name:'Şeker bahçesi',colors:['#f9b4d0','#c5aff0','#a3def0','#a9dfbb','#ffe59a']},
  rainbow:{name:'Gökkuşağı',colors:['#f06779','#ffac64','#f9df78','#8cd495','#66c6d5','#849cf1','#c394e7']}
 };
 function rgb(hex){if(!/^#[0-9a-f]{6}$/i.test(hex))hex='#ed8098';const n=parseInt(hex.slice(1),16);return [n>>16,(n>>8)&255,n&255];}
 // Store RGBA in the native Uint32 order used by ImageData, including big-endian clients.
 const littleEndian=new Uint8Array(new Uint32Array([0x01020304]).buffer)[0]===4;
 function pack(r,g,b){return (littleEndian?(255<<24)|(b<<16)|(g<<8)|r:(r<<24)|(g<<16)|(b<<8)|255)>>>0;}
 function color(palette,t,fixed,noise=0){const list=palettes[palette]?.colors||palettes.sunset.colors;let channels;if(fixed)channels=rgb(fixed);else{const k=((t%1)+1)%1*list.length,i=Math.floor(k),a=rgb(list[i]),b=rgb(list[(i+1)%list.length]);channels=a.map((n,c)=>n+(b[c]-n)*(k-i));}return pack(...channels.map(v=>Math.round(clamp(v+noise,0,255))));}
 function dimensions(w,h){const scale=Math.min(1,1000/Math.max(1,w),720/Math.max(1,h));return {width:Math.max(80,Math.round(w*scale)),height:Math.max(80,Math.round(h*scale))};}
 class Engine{
  constructor(width,height,random=Math.random){this.random=random;this.allocate(width,height);}
  allocate(width,height){this.width=Math.floor(clamp(Number(width)||80,16,1400));this.height=Math.floor(clamp(Number(height)||80,16,1000));const size=this.width*this.height;this.cells=new Uint32Array(size);this.material=new Uint8Array(size);this.queued=new Uint8Array(size);this.moved=new Uint32Array(size);this.active=[];this.tick=0;this.count=0;this.dirty=true;}
  wake(i){if(i>=0&&i<this.cells.length&&!this.queued[i]&&this.material[i]===1){this.queued[i]=1;this.active.push(i);}}
  wakeAbove(x,y){for(let yy=Math.max(0,y-1);yy<=y;yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(this.width-1,x+1);xx++)this.wake(yy*this.width+xx);}
  put(x,y,rgba,kind=1){x=Math.floor(x);y=Math.floor(y);if(x<0||x>=this.width||y<0||y>=this.height)return false;const i=y*this.width+x;if(this.material[i])return false;this.cells[i]=rgba>>>0;this.material[i]=kind;this.count++;this.dirty=true;if(kind===1)this.wake(i);return true;}
  erase(x,y,radius){this.brush(x,y,radius,0,'erase');}
  brush(x,y,radius,rgba,tool='wall'){const r=clamp(radius,1,60),minX=Math.max(0,Math.floor(x-r)),maxX=Math.min(this.width-1,Math.ceil(x+r)),minY=Math.max(0,Math.floor(y-r)),maxY=Math.min(this.height-1,Math.ceil(y+r));for(let yy=minY;yy<=maxY;yy++)for(let xx=minX;xx<=maxX;xx++){if((xx-x)**2+(yy-y)**2>r*r)continue;const i=yy*this.width+xx;if(tool==='erase'){if(!this.material[i])continue;this.cells[i]=0;this.material[i]=0;this.count--;this.wakeAbove(xx,yy);}else{if(!this.material[i])this.count++;this.cells[i]=rgba>>>0;this.material[i]=2;}this.dirty=true;}}
  line(x0,y0,x1,y1,radius,rgba,tool){const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/Math.max(1,radius*.6)));for(let i=0;i<=n;i++)this.brush(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n,radius,rgba,tool);}
  emit(x,y,width,amount,rgba){let added=0;for(let n=0;n<amount;n++){const xx=Math.round(x+(this.random()-.5)*width),yy=Math.floor(y)-n%3;if(this.put(xx,yy,rgba))added++;}return added;}
  step(iterations=1){let changed=0;const w=this.width,h=this.height;for(let iteration=0;iteration<iterations&&this.active.length;iteration++){this.tick=(this.tick+1)>>>0;if(!this.tick){this.moved.fill(0);this.tick=1;}const current=this.active;this.active=[];for(const i of current)this.queued[i]=0;const reverse=this.tick%2===0;for(let k=0;k<current.length;k++){const i=current[reverse?current.length-1-k:k];if(this.material[i]!==1||this.moved[i]===this.tick)continue;const x=i%w,y=Math.floor(i/w);if(y===h-1)continue;let to=-1;if(this.material[i+w]===0)to=i+w;else{const first=this.random()<.5?-1:1;for(const d of [first,-first])if(x+d>=0&&x+d<w&&!this.material[i+w+d]){to=i+w+d;break;}}if(to<0)continue;this.cells[to]=this.cells[i];this.material[to]=1;this.cells[i]=0;this.material[i]=0;this.moved[to]=this.tick;this.wake(to);this.wakeAbove(x,y);changed++;}}
   if(changed)this.dirty=true;return changed;
  }
  snapshot(){return {width:this.width,height:this.height,cells:this.cells.slice(),material:this.material.slice()};}
  restore(snapshot){this.allocate(snapshot.width,snapshot.height);this.cells.set(snapshot.cells);this.material.set(snapshot.material);for(let i=0;i<this.material.length;i++)if(this.material[i]){this.count++;this.wake(i);}this.dirty=true;}
  resize(width,height){if(width===this.width&&height===this.height)return;const old=this.snapshot(),scale=Math.min(width/old.width,height/old.height),left=(width-old.width*scale)/2,top=height-old.height*scale;this.allocate(width,height);for(let y=0;y<height;y++){const oy=Math.floor((y-top)/scale);if(oy<0||oy>=old.height)continue;for(let x=0;x<width;x++){const ox=Math.floor((x-left)/scale);if(ox<0||ox>=old.width)continue;const j=oy*old.width+ox;if(old.material[j])this.put(x,y,old.cells[j],old.material[j]);}}}
  clear(){this.allocate(this.width,this.height);}
  inspiration(palette='sunset'){this.clear();const w=this.width,h=this.height;for(let x=0;x<w;x++){const u=x/w,depth=h*(.19+.12*Math.sin(u*7.2+.2)+.085*Math.sin(u*13-1.7));const top=Math.floor(clamp(h-depth,h*.45,h-3));for(let y=top;y<h;y++){const wave=y/h+Math.sin(x/w*9)*.055;this.put(x,y,color(palette,wave*1.9,null,(this.random()-.5)*22));}}}
 }
 class History{
  constructor(limit=6){this.limit=limit;this.undoStack=[];this.redoStack=[];}
  save(engine){this.undoStack.push(engine.snapshot());if(this.undoStack.length>this.limit)this.undoStack.shift();this.redoStack=[];}
  undo(engine){if(!this.undoStack.length)return false;this.redoStack.push(engine.snapshot());engine.restore(this.undoStack.pop());return true;}
  redo(engine){if(!this.redoStack.length)return false;this.undoStack.push(engine.snapshot());engine.restore(this.redoStack.pop());return true;}
 }
 class Pointers{
  constructor(){this.items=new Map();this.serial=0;}
  begin(id,p){if(this.items.has(id))return this.move(id,p);const value={...p,previousX:p.x,previousY:p.y,index:this.serial++,credit:0};this.items.set(id,value);return value;}
  move(id,p){const old=this.items.get(id);if(!old)return null;Object.assign(old,p);return old;}
  end(id){this.items.delete(id);}
  clear(){this.items.clear();}
 }
 function pressure(p,enabled=true){return enabled&&p.type==='pen'?clamp(Number(p.pressure)||.05,.05,1):1;}
 return {Engine,History,Pointers,palettes,color,pack,rgb,dimensions,pressure};
});
