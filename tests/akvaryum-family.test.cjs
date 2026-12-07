const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom'),F=require('../js/akvaryum-family.js'),C=require('../js/akvaryum-core.js');
const token='11111111-1111-4111-8111-111111111111',peer='22222222-2222-4222-8222-222222222222',tick=()=>new Promise(r=>setImmediate(r));
const info=()=>({allowed:true,characterUnlocked:false,collectionUnlocked:false,styleEnabled:true,current:{species:'clown',cosmetics:{accessory:'none',palette:'original'}}});
const snapshot=()=>({students:[{id:'my-child',name:'Ada',species:'clown',points:15},{id:'peer-other',name:'Ece',points:null}],selfEdit:info()});
test('only a private child code or an owned-site child URL is accepted',()=>{
 assert.equal(F.parseCode(token),token);assert.equal(F.parseCode('https://kemalogretmenim.com.tr/ogretmen/akvaryum.html?cocuk='+token),token);
 for(const value of ['javascript:alert(1)','https://evil.example/?cocuk='+token,'https://kemalogretmenim.com.tr.evil.example/?cocuk='+token,'https://user@kemalogretmenim.com.tr/?cocuk='+token,'https://kemalogretmenim.com.tr/?izle='+token,'not-a-code'])assert.equal(F.parseCode(value),null);
});
test('family edits have one immutable expected appearance, no pupil IDs or scoring fields, and preserve locked collections',()=>{
 const state=info(),before=JSON.stringify(state),value=F.draft(state,'goldfish');value.cosmetics={accessory:'flower',palette:'warm'};
 assert.equal(F.choices(state).length,C.SPECIES.length);assert.equal(F.choices(state).filter(s=>s.locked).length,10);
 const payload=F.payload(token,state,value);assert.deepEqual(Object.keys(payload).sort(),['p_cosmetics','p_expected','p_species','p_token']);assert.equal(payload.p_species,'goldfish');assert.equal(JSON.stringify(state),before);
 assert.throws(()=>F.payload(token,state,{species:'spongebob',cosmetics:value.cosmetics}));assert.throws(()=>F.payload(token,{...state,allowed:false},value));assert.throws(()=>F.payload(token,state,{...value,species:'unknown'}));
});
test('editor changes are preview-only until a successful save and never expose a classmate selector',async()=>{
 const {document,window}=parseHTML('<html><body><button id="open">Open</button></body></html>'),calls=[];let saved;
 const original=snapshot(),before=JSON.stringify(original);
 const dialog=F.openEditor({document,token,snapshot:original,onSaved:data=>saved=data,requester:async(name,args)=>{calls.push({name,args});return{...original,students:[{...original.students[0],species:args.p_species}]};}});
 assert.equal(dialog.querySelectorAll('[name="familySpecies"]').length,C.SPECIES.length);assert.equal(dialog.querySelectorAll('select[name*=student]').length,0);
 const selected=dialog.querySelector('[value="goldfish"]');selected.checked=true;selected.dispatchEvent(new window.Event('change',{bubbles:true}));assert.equal(calls.length,0);assert.equal(JSON.stringify(original),before);
 dialog.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await tick();assert.equal(calls.length,1);assert.equal(calls[0].args.p_species,'goldfish');assert.equal(saved.students[0].species,'goldfish');assert.equal(document.querySelector('.family-editor'),null);assert.equal(JSON.stringify(original),before);
});
test('failed saves keep the draft and permission-disabled editors cannot be opened',async()=>{
 const {document,window}=parseHTML('<html><body></body></html>');const original=snapshot();assert.throws(()=>F.openEditor({document,token,snapshot:{...original,selfEdit:{...info(),allowed:false}}}));
 const dialog=F.openEditor({document,token,snapshot:original,requester:async()=>{throw Error('Appearance changed');}});
 dialog.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await tick();assert.equal(document.querySelector('.family-editor'),dialog);assert.match(dialog.querySelector('.family-editor-message').textContent,/Appearance changed/);assert.equal(dialog.querySelector('.family-save').disabled,false);
});
test('appearance RPC reports conflicts safely and contains no broader account document',async()=>{
 let captured;
 const options={config:{supabaseUrl:'https://fixture.invalid',supabaseAnonKey:'fixture'},fetcher:async(url,request)=>{captured={url,request};return{ok:false,status:409,json:async()=>({code:'PT409'})};}};
 await assert.rejects(F.request('change_my_aquarium_fish',F.payload(token,info(),F.draft(info())),options),/başka bir ekranda/);assert.equal(JSON.parse(captured.request.body).p_token,token);assert.ok(!captured.request.headers.Authorization);
});
async function portal({role='parent',error='',rows=[],deferred=false}={}){
 const {window:dom,document}=parseHTML(fs.readFileSync('ogretmen/akvaryum-giris.html','utf8'));
 let state=role?{ready:true,error,user:{id:'family-user'},profile:{role,active:true,approval_status:'active'}}:{ready:true,error,user:null,profile:null},finish;
 const calls=[],location={origin:'https://kemalogretmenim.com.tr',href:'/ogretmen/akvaryum-giris.html'};
 const window={AquariumFamily:F,addEventListener:dom.addEventListener.bind(dom),dispatchEvent:dom.dispatchEvent.bind(dom),Event:dom.Event};
 window.kemalUserAuth={getState:()=>state,ready:async()=>{},retry:async()=>{},getDisplayName:()=>'<Safe name>',getClient:()=>({rpc:async(name,args)=>{calls.push({name,args});if(name==='my_aquarium_fish'&&deferred)return new Promise(r=>finish=r);return{data:name==='my_aquarium_fish'?rows:token,error:null};}}),async signOut(){state={ready:true,user:null,profile:null,error:''};}};
 vm.runInNewContext(fs.readFileSync('js/akvaryum-portal.js','utf8'),{window,document,location,console});await tick();await tick();
 return{document,window,calls,location,finish:result=>finish(result),logout:async()=>{document.getElementById('portalLogout').dispatchEvent(new dom.Event('click'));await tick();},submit:async code=>{document.getElementById('portalCode').value=code;document.getElementById('portalCodeForm').dispatchEvent(new dom.Event('submit',{cancelable:true}));await tick();}};
}
test('family accounts see only returned own fish, bind a private code once and reopen the child view',async()=>{
 const h=await portal({rows:[{id:'binding',token,name:'<img src=x>',species:'betta',className:'Sınıf'}]});assert.equal(h.document.querySelectorAll('.portal-fish-card').length,1);assert.equal(h.document.querySelector('.portal-fish-card strong').textContent,'<img src=x>');assert.equal(h.document.querySelector('.portal-fish-card img').src,F.image('betta'));
 await h.submit(peer);assert.equal(h.calls.filter(c=>c.name==='bind_my_aquarium_fish').length,1);assert.equal(h.location.href,'/ogretmen/akvaryum.html?cocuk='+peer);
});
test('guests use a child link without account writes; teacher and transient-error views never expose family records',async()=>{
 const guest=await portal({role:null});await guest.submit(token);assert.deepEqual(guest.calls,[]);assert.ok(guest.location.href.includes('?cocuk='));
 const teacher=await portal({role:'teacher'});assert.equal(teacher.document.getElementById('portalTeacher').hidden,false);assert.deepEqual(teacher.calls,[]);
 const offline=await portal({error:'connection failure'});assert.equal(offline.document.getElementById('portalLogin').hidden,true);assert.equal(offline.document.getElementById('portalRetry').hidden,false);assert.deepEqual(offline.calls,[]);
});
test('a late family-list response after sign-out cannot reveal the previous child',async()=>{
 const h=await portal({deferred:true});await h.logout();h.finish({data:[{token,name:'Private child',species:'clown'}]});await tick();assert.equal(h.document.querySelectorAll('.portal-fish-card').length,0);assert.equal(h.document.getElementById('portalFishSection').hidden,true);
});
