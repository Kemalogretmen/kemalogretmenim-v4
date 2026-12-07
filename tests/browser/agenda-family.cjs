const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),origin='http://family.test';
const output=fs.mkdtempSync(path.join(os.tmpdir(),'agenda-family-'));
async function routeFiles(page){await page.route('**/*',route=>{
 const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
 if(u.pathname==='/fixture')return route.fulfill({body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>',contentType:'text/html; charset=utf-8'});
 if(/^\/js\/(site|site-data|user-auth|user-config)\.js$/.test(u.pathname))return route.fulfill({body:'',contentType:'application/javascript'});
 const file=path.resolve(root,'.'+u.pathname);if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return route.fulfill({status:404});
 return route.fulfill({path:file});
});}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true});try{
 for(const width of [1440,390,320]){
 const page=await browser.newPage({viewport:{width,height:940}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await routeFiles(page);
 await page.addInitScript(()=>{
   if(top!==window)return;
   const metrics={d:8,y:1,b:1,net:8,percent:80,score:400,maxScore:500};
   const state={links:[{id:'link1',claim:'Ada Örnek',student_name:'Ada Örnek',status:'active',allowed:true}],reports:Array.from({length:12},(_,i)=>({id:'r'+i,link_id:'link1',title:'Deneme '+(i+1),student_name:'Ada Örnek',exam_date:'2026-12-06',published_at:'2026-12-06',revision:1,unread:true})),email_enabled:false};
   window.calls=[];window.rpcState=state;window.revoked=false;
   const rpc=async(name,args)=>{window.calls.push({name,args});if(name==='agenda_family_parent')return{data:JSON.parse(JSON.stringify(state))};
     if(name==='agenda_family_read'){if(window.revoked)return{error:{message:'Erişim kaldırıldı'}};state.reports.find(r=>r.id===args.p_report_id).unread=false;return{data:{student_name:'Ada Örnek',class_name:'2-B',exam_name:'Deneme 1',exam_date:'2026-12-06',total:metrics,subjects:{Türkçe:metrics,Matematik:metrics},note:'Öğretmenin yalnızca veliyle paylaştığı not.',revision:1,published_at:'2026-12-06'}};}
     if(name==='agenda_family_preference'){state.email_enabled=args.p_email_enabled;return{data:null};}
     if(name==='agenda_family_request'){state.links.push({id:'pending',claim:args.p_child_name,status:'pending',allowed:false});return{data:'pending'};}
     return{data:null};};
   const chain={select:()=>chain,eq:()=>chain,in:()=>chain,order:()=>chain,limit:()=>chain,or:()=>chain,then:(ok)=>Promise.resolve({data:[],error:null}).then(ok)};
   const client={rpc,from:()=>chain,auth:{onAuthStateChange:fn=>{window.authChange=fn;return{data:{subscription:{unsubscribe(){}}}};}}};
   window.kemalSiteStore={getConfig:()=>({supabaseUrl:'http://fixture',supabaseAnonKey:'fixture'})};window.supabase={createClient:()=>client};
   window.kemalUserAuth={getClient:()=>client,ready:async()=>({user:{id:'parent',email:'parent@example.test'},profile:{id:'parent',role:'parent',active:true,full_name:'Örnek Veli'}})};
   window.confirm=()=>true;
 });
 await page.goto(origin+'/veli-paneli.html');await page.locator('#familyUnreadBadge').filter({visible:true}).waitFor();
 await page.locator('.parent-sidebar [data-tab=family]').click();
 assert.equal(await page.locator('#familyParentReports [data-family-open]').count(),10);
 await page.locator('#familyNext').click();assert.equal(await page.locator('#familyParentReports [data-family-open]').count(),2);
 await page.locator('#familyPrevious').click();await page.locator('[data-family-open=r0]').click();
 await page.locator('.family-report').waitFor();assert.ok((await page.locator('.family-report').innerText()).includes('400 / 500'));
 assert.equal(await page.locator('#familyUnreadBadge').innerText(),'11');
 assert.ok(await page.locator('.family-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().left>=0&&d.getBoundingClientRect().right<=innerWidth));
 await page.screenshot({path:path.join(output,'parent-report-'+width+'.png')});
 await page.getByRole('button',{name:'Karneyi kapat'}).click();assert.equal(await page.locator('#familyParentReports .is-read').count(),1);
 await page.locator('#familyReportSearch').fill('Deneme 12');assert.equal(await page.locator('#familyParentReports [data-family-open]').count(),1);
 await page.locator('#familyEmailPreference').check();await page.waitForFunction(()=>window.rpcState.email_enabled);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.screenshot({path:path.join(output,'parent-list-'+width+'.png')});
 await page.locator('.parent-sidebar [data-tab=children]').click();
 await page.locator('#familyJoinCode').fill('ABCD');await page.locator('#familyJoinName').fill('Efe Örnek');await page.locator('#familyJoinNumber').fill('27');
 await page.locator('#familyJoinForm button').click();await page.locator('#familyChildLinks').getByText('Öğretmen onayı bekleniyor').waitFor();
 assert.equal(await page.locator('#familyChildLinks [data-family-child]').count(),1);
 await page.locator('.parent-sidebar [data-tab=family]').click();await page.locator('#familyReportSearch').fill('');
 await page.evaluate(()=>window.revoked=true);await page.locator('[data-family-open=r0]').click();await page.locator('.family-dialog').getByText('Erişim kaldırıldı').waitFor();assert.equal(await page.locator('.family-report').count(),0);
 await page.evaluate(()=>window.authChange('SIGNED_OUT',null));assert.equal(await page.locator('#familyParentReports [data-family-open]').count(),0);assert.equal(await page.locator('.family-dialog').isVisible(),false);
 assert.deepEqual(errors,[]);await page.close();
 }
 for(const width of[1440,390,320]){
 const page=await browser.newPage({viewport:{width,height:940}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await routeFiles(page);
 await page.goto(origin+'/fixture');
 await page.setContent(`<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="${origin}/css/agenda-family.css"><style>body{font-family:system-ui,sans-serif}</style></head><body><button id="familyShareBtn">Veliyle Paylaş</button><script src="${origin}/js/agenda-family-view.js"></script><script src="${origin}/ogretmen-ajandasi/veli-paylasim.js"></script></body></html>`);
 await page.waitForFunction(()=>window.KemalAgendaFamily);
 await page.evaluate(()=>{
   window.confirm=()=>true;window.calls=[];
   const overview={invite:{code:'12345678901234567890123456789012',enabled:true},links:[{id:'11111111-1111-4111-8111-111111111111',parent_name:'Örnek Veli',email:'veli@example.test',email_confirmed:true,claim:'Ada Örnek',school_no:'7',status:'pending',allowed:false,relationship:'mother'}],reports:[]};
   window.KemalAgendaFamily.mount({save:async()=>true,context:()=>({client:{rpc:async(name,args)=>{window.calls.push({name,args});if(name==='agenda_family_teacher')return{data:structuredClone(overview)};if(name==='agenda_family_review'){overview.links[0].status='active';overview.links[0].student_id=args.p_student_id;overview.links[0].allowed=true;return{data:null};}if(name==='agenda_family_publish')return{data:{published:1,recipients:1}};return{data:{}};}},userId:'teacher',revision:'2026-12-06T00:00:00Z',classId:'c1',className:'2-B',students:[{id:'s1',name:'Ada Örnek',schoolNo:'7'},{id:'s2',name:'Efe Örnek',schoolNo:'27'}],exams:[{id:'e1',name:'Birinci Deneme',date:'2026-12-06'}],selectedStudent:'s1',selectedExams:['e1']})});
 });
 await page.locator('#familyShareBtn').click();await page.locator('[data-family-approve]').waitFor();await page.locator('[data-family-match]').selectOption('s1');await page.locator('[data-family-approve]').click();await page.locator('[data-family-recipient]').waitFor();
 const studentsAll=page.locator('[data-family-select-all=student]');
 assert.equal(await studentsAll.evaluate(x=>x.indeterminate),true);
 await studentsAll.check();assert.equal(await page.locator('[data-family-student]:checked').count(),2);assert.equal(await page.locator('[data-family-selection-count=student]').textContent(),'2 / 2 seçili');
 await page.locator('[data-family-student][value=s2]').uncheck();assert.equal(await studentsAll.evaluate(x=>x.indeterminate),true);
 await studentsAll.check();await studentsAll.uncheck();assert.equal(await page.locator('[data-family-student]:checked').count(),0);
 await page.locator('[data-family-student][value=s1]').check();await page.locator('[data-family-recipient]').waitFor();
 const examsAll=page.locator('[data-family-select-all=exam]');await examsAll.uncheck();assert.equal(await page.locator('[data-family-exam]:checked').count(),0);await examsAll.check();
 assert.equal(await page.evaluate(()=>window.calls.filter(c=>c.name==='agenda_family_publish').length),0);
 await page.locator('[data-family-field=rank]').check();await page.locator('[data-family-publish]').click();
 try {await page.waitForFunction(()=>document.querySelector('[data-family-status]').textContent.includes('1 karne yayımlandı.'),{},{timeout:5000});}
 catch(e){console.log(await page.evaluate(()=>({calls:window.calls,status:document.querySelector('[data-family-status]')?.textContent,selected:Array.from(document.querySelectorAll('dialog input:checked'),x=>({value:x.value,fields:x.dataset}))})));throw e;}
 const publish=await page.evaluate(()=>window.calls.find(c=>c.name==='agenda_family_publish').args);assert.deepEqual(publish.p_student_ids,['s1']);assert.deepEqual(publish.p_exam_ids,['e1']);assert.equal(publish.p_fields.rank,true);
 assert.ok(await page.locator('.family-dialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().left>=0&&d.getBoundingClientRect().right<=innerWidth));
 await page.locator('.family-dialog').evaluate(d=>d.scrollTop=0);
 await page.screenshot({path:path.join(output,'teacher-share-'+width+'.png')});assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Family reports browser passed: desktop/mobile 1440, 390, 320; matching, publication, pagination, read badges, revoked access and account clearing. '+output);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
