// UI test with mocked account/RPC data. Real RLS/atomicity is covered separately
// by tests/akvaryum-family-sql.cjs in isolated Postgres.
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright'),root=process.cwd(),origin='http://127.0.0.1:8768';
const token='11111111-1111-4111-8111-111111111111';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
 try{for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:width===390?844:800},hasTouch:true});
  let own={id:'my-child',name:'Ada',species:'clown',mood:'happy',points:15,appearance:{egg:false,scale:1,trophy:false,cosmetics:{accessory:'none',palette:'original'}}};
  const peer={id:'peer-ece',name:'Ece',species:'tang',mood:'happy',points:null,appearance:{egg:false,scale:1,trophy:false,cosmetics:{accessory:'none',palette:'original'}}};
  const view=()=>({name:'Sınıfım',theme:'reef',viewScope:'class',ownStudentId:'my-child',settings:{names:true,points:true,motion:true,customization:true,classPoints:false},classPoints:null,students:[own,peer],selfEdit:{allowed:true,styleEnabled:true,collectionUnlocked:false,characterUnlocked:false,current:{species:own.species,cosmetics:own.appearance.cosmetics}}});
  const requests=[],errors=[];
  await context.addInitScript(({token})=>{
   const state={ready:true,error:'',user:{id:'family-test',email:'fixture@example.invalid'},profile:{role:'parent',active:true,approval_status:'active'}};
   window.kemalUserAuth={ready:async()=>state,retry:async()=>state,getState:()=>state,getUser:()=>state.user,getProfile:()=>state.profile,getDisplayName:()=> 'Test Veli',getClient:()=>({rpc:async(name,args)=>{const response=await fetch('/__test/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args||{})});return{data:await response.json(),error:null};}})};
  },{token});
  await context.route('**/*',async r=>{
   const url=new URL(r.request().url()),name=url.pathname.split('/').at(-1);
   if(url.pathname.endsWith('/rpc/aquarium_view_checkpoint'))return r.fulfill({status:404,contentType:'application/json',body:JSON.stringify({code:'PGRST202'})});
   if(url.pathname.includes('/rpc/')){
    if(name==='my_aquarium_fish')return r.fulfill({contentType:'application/json',body:JSON.stringify([{id:'binding',token,name:'Ada',className:'Birinciler',species:own.species}])});
    if(name==='view_aquarium_child'||name==='view_aquarium')return r.fulfill({contentType:'application/json',body:JSON.stringify(view())});
    if(name==='change_my_aquarium_fish'){
     const args=r.request().postDataJSON();requests.push(args);assert.deepEqual(Object.keys(args).sort(),['p_cosmetics','p_expected','p_species','p_token']);assert.equal(args.p_token,token);assert.deepEqual(args.p_expected,view().selfEdit.current);
     // A teacher's independently awarded points are never in the edit payload.
     own={...own,points:20,species:args.p_species,appearance:{...own.appearance,cosmetics:args.p_cosmetics}};
     return r.fulfill({contentType:'application/json',body:JSON.stringify(view())});
    }
    if(name==='view_aquarium_child_history')return r.fulfill({contentType:'application/json',body:'null'});
    return r.fulfill({contentType:'application/json',body:'null'});
   }
   if(url.origin!==origin)return r.abort();
   let file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep))return r.abort();
   try{const body=await fs.readFile(file);const ext=path.extname(file);return r.fulfill({body,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'})[ext]||'application/octet-stream'});}catch(_){return r.fulfill({status:404,body:''});}
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/ogretmen/akvaryum-giris.html');await page.locator('.portal-fish-card').waitFor();
  assert.equal(await page.locator('.portal-fish-card').count(),1);assert(await page.locator('#portalTeacher').isHidden());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:'/private/tmp/akvaryum-aile-giris-'+width+'.png',fullPage:true});
  await page.locator('.portal-fish-card').click();await page.locator('#familyFishButton').waitFor({state:'visible'});
  assert(await page.locator('.header-actions [data-action="settings"]').isHidden());
  await page.locator('#familyFishButton').click();await page.locator('.family-editor').waitFor({state:'visible'});
  assert.equal(await page.locator('.family-editor [name="familySpecies"]').count(),67);assert(await page.locator('.family-editor [value="spongebob"]').isDisabled());
  await page.locator('.family-editor [value="cloudlet"]').check();
  assert.equal(await page.locator('.family-editor [name="familyAccessory"] option').count(),12);assert.equal(await page.locator('.family-editor [name="familyPalette"] option').count(),7);
  await page.locator('.family-editor [name="familyAccessory"]').selectOption('beanie');await page.locator('.family-editor [name="familyPalette"]').selectOption('violet');
  await page.locator('.family-preview-fish').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('.family-preview-fish').src.startsWith('data:'));
  await page.locator('.family-preview').screenshot({path:'tmp/reef-preview-20261207/bulutcuk-tasarim-'+width+'.png'});
  if(width===390)await page.screenshot({path:'/private/tmp/akvaryum-aile-tasarim-dikey.png'});
  if(width===390)await page.setViewportSize({width:844,height:390});
  assert(await page.locator('.family-editor [value="cloudlet"]').isChecked());
  await page.locator('.family-save').scrollIntoViewIfNeeded();const box=await page.locator('.family-save').boundingBox(),viewport=page.viewportSize();assert(box.x>=0&&box.x+box.width<=viewport.width+1&&box.y>=0&&box.y+box.height<=viewport.height+1);
  await page.screenshot({path:'/private/tmp/akvaryum-aile-tasarim-'+width+'.png'});
  await page.locator('.family-save').click();await page.waitForFunction(()=>!document.querySelector('.family-editor'));
  assert.equal(requests.length,1);assert.equal(own.species,'cloudlet');assert.equal(peer.species,'tang');assert.equal(peer.points,null);
  assert.equal(await page.locator('.fish.parent-child .fish-points').textContent(),'★ 20');
  assert.equal(await page.locator('.fish:not(.parent-child) .fish-points:not([hidden])').count(),0);
  await page.goto(origin+'/ogretmen/akvaryum.html?izle='+token);await page.locator('.fish').first().waitFor();assert.equal(await page.locator('#familyFishButton').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS '+width+': account fish list, private child view, own-only appearance save, rotation retains draft, reachable controls, points preserved, public view stays read-only');await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
