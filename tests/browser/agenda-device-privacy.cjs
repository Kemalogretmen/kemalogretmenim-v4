const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {chromium}=require('playwright');
const repo=path.resolve(__dirname,'../..');
(async()=>{
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/privacy-fixture.html') {res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<html><head><meta charset="utf-8"></head><body><script src="/js/user-auth.js"></script></body></html>');return;}
    if(pathname==='/admin/privacy-fixture.html') {res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<html><head><meta charset="utf-8"></head><body><script src="/js/admin-auth.js"></script></body></html>');return;}
    const file=path.resolve(repo,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
    if(!file.startsWith(repo+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
    const type=({'.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream';
    res.setHeader('Content-Type',type+(/javascript|text\//.test(type)?'; charset=utf-8':''));fs.createReadStream(file).pipe(res);
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
  const screenshots=fs.mkdtempSync(path.join(os.tmpdir(),'agenda-privacy-'));
  try {for(const width of [1440,390]){
    const context=await browser.newContext({viewport:{width,height:950}});const errors=[];
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
      if(/\/js\/(site|site-data|content-progress|content-feed|content-reactions|content-saves)\.js/.test(url.pathname))return route.fulfill({body:'',contentType:'application/javascript'});
      return route.continue();
    });
    await context.addInitScript(()=>{
      window.kemalSiteStore={getConfig:()=>({supabaseUrl:'https://fixture.invalid',supabaseAnonKey:'anon'})};
      const callbacks=[];
      const session=()=>{const id=localStorage.getItem('fixture-user');return id?{user:{id,email:id+'@example.invalid'}}:null;};
      window.addEventListener('storage',e=>{if(e.key==='fixture-user')callbacks.forEach(fn=>fn(e.newValue?'SIGNED_IN':'SIGNED_OUT',session()));});
      const client={auth:{getSession:async()=>({data:{session:session()}}),onAuthStateChange:fn=>callbacks.push(fn),async signOut(){localStorage.removeItem('fixture-user');callbacks.forEach(fn=>fn('SIGNED_OUT',null));return{};}},
        from(table){let mode='read',payload;const filters={};const query={select(){return query;},eq(k,v){filters[k]=v;return query;},ilike(){return query;},update(p){mode='update';payload=p;return query;},insert(p){mode='insert';payload=p;return query;},async maybeSingle(){
          if(table==='admin_users')return{data:null};
          if(table==='user_profiles'){const id=session()?.user.id;return{data:id?{id,role:localStorage.getItem('fixture-role')||'teacher',active:true,approval_status:'active',full_name:'Fixture Teacher'}:null};}
          if(table==='teacher_agenda_states'){
            const key='fixture-cloud-'+filters.user_id;let row=JSON.parse(localStorage.getItem(key)||'null');
            if(mode!=='read'){if(mode==='update'&&filters.updated_at!==row?.updated_at)return{data:null};row={...row,...payload,updated_at:String(Date.now())};localStorage.setItem(key,JSON.stringify(row));}
            return{data:row};
          }return{data:null};}};return query;},rpc:async()=>({data:{links:[],reports:[],invite:null}})};
      window.supabase={createClient:()=>client};
    });
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/privacy-fixture.html');
    await page.evaluate(async()=>{
      localStorage.setItem('fixture-user','teacher-a');
      for(const id of ['teacher-a','teacher-b']) {
        const agenda={teacher:{name:'Fixture Teacher'},classes:[{id:'c',name:'Fixture Class'}],activeClassId:'c',students:[{id:'s',classId:'c',firstName:id==='teacher-a'?'PrivateAlpha':'PrivateBeta',lastName:'Fixture',schoolNo:'7'}],exams:[],updatedAt:'2026-12-05T00:00:00Z'};
        localStorage.setItem('fixture-cloud-'+id,JSON.stringify({agenda_state:agenda,lesson_planner_state:null,updated_at:'r1'}));
        if(id==='teacher-a'){localStorage.setItem('kemalOgretmenAjandasi.v1',JSON.stringify(agenda));localStorage.setItem('kemalOgretmenAjandasi.v1.owner',id);}
      }
      localStorage.setItem('kemal.mobile.account.old.seed-backup.latest','private old archive');
      await new Promise((resolve,reject)=>{const r=indexedDB.open('kemal-ogretmen-ajandasi-recovery',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots');r.onsuccess=()=>{const db=r.result,tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put({private:'old'},'teacher-a');tx.oncomplete=()=>{db.close();resolve();};};r.onerror=()=>reject(r.error);});
    });
    await page.goto(origin+'/ogretmen-ajandasi/');
    await page.waitForFunction(()=>cloudSync.ready&&agendaAccess.started);
    await page.locator('[data-view="studentsView"]').click();
    await page.locator('.student-open').filter({hasText:'PrivateAlpha'}).first().waitFor();
    const planner=page.frameLocator('#lessonPlannerFrame');await planner.locator('body').waitFor({state:'attached'});
    await page.screenshot({path:path.join(screenshots,`signed-in-${width}.png`)});
    const other=await context.newPage();other.on('pageerror',e=>errors.push(e.message));await other.goto(origin+'/admin/privacy-fixture.html');
    await page.evaluate(()=>{state.teacher.schoolName='Synthetic unsent edit';saveState();clearTimeout(cloudSync.timer);});
    other.once('dialog',dialog=>dialog.dismiss());
    await assert.rejects(other.evaluate(()=>window.kemalAdminAuth.signOut()),/iptal edildi/);
    assert.ok(await page.evaluate(()=>localStorage.getItem('kemalOgretmenAjandasi.v1')),'cancelled logout preserves the fixture');
    other.on('dialog',dialog=>dialog.accept());
    await other.evaluate(()=>window.kemalAdminAuth.signOut());
    await page.waitForFunction(()=>agendaAccess.closed);
    assert.equal(await page.locator('.app').textContent(),'');
    assert.equal(await page.evaluate(()=>state.students.length),0);
    assert.equal(await page.evaluate(()=>saveState()),false,'late autosave is rejected after logout');
    assert.equal(await page.evaluate(()=>document.body.textContent.includes('PrivateAlpha')),false);
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>/^(kemalOgretmenAjandasi|ogretmen_plan_v2|kemal\.mobile\.(agenda|account))/.test(k))),false);
    assert.equal(await page.evaluate(async()=> (await indexedDB.databases()).some(d=>d.name==='kemal-ogretmen-ajandasi-recovery')),false);
    await page.screenshot({path:path.join(screenshots,`signed-out-${width}.png`)});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.reload();await page.locator('#agendaAccessGate').getByText(/giriş yapın/).waitFor();
    assert.equal(await page.evaluate(()=>state.students.length),0);assert.equal(await page.locator('#lessonPlannerFrame').getAttribute('src'),null);
    await other.evaluate(()=>localStorage.setItem('fixture-user','teacher-b'));
    await page.reload();await page.waitForFunction(()=>cloudSync.ready&&agendaAccess.started);
    assert.equal(await page.evaluate(()=>state.students[0].firstName),'PrivateBeta');
    assert.equal(await page.evaluate(()=>document.body.textContent.includes('PrivateAlpha')),false);
    await page.goto(origin+'/ogretmen-ajandasi/ders-programi.html');
    await page.waitForURL(/ogretmen-ajandasi\/\?mobileView=scheduleView/);
    await page.waitForFunction(()=>agendaAccess.started);
    await other.evaluate(()=>window.kemalAdminAuth.signOut());
    await page.waitForFunction(()=>agendaAccess.closed);
    await page.goBack();
    await page.waitForFunction(()=>!document.body.textContent.includes('PrivateBeta'));
    await other.close();
    await page.evaluate(()=>{
      localStorage.setItem('fixture-user','teacher-b');
      localStorage.setItem('kemalOgretmenAjandasi.v1',JSON.stringify(JSON.parse(localStorage.getItem('fixture-cloud-teacher-a')).agenda_state));
      localStorage.setItem('kemalOgretmenAjandasi.v1.owner','teacher-a');
    });
    await page.goto(origin+'/ogretmen-ajandasi/');
    await page.locator('#agendaAccessGate').getByText(/başka hesaba ait/).waitFor();
    assert.equal(await page.evaluate(()=>state.students.length),0);
    assert.equal(await page.evaluate(()=>document.body.textContent.includes('PrivateAlpha')),false);
    assert.ok(await page.evaluate(()=>localStorage.getItem('kemalOgretmenAjandasi.v1')),'unverified legacy records are preserved, not reassigned');
    await page.evaluate(()=>{localStorage.removeItem('kemalOgretmenAjandasi.v1.owner');});
    await page.reload();await page.locator('#agendaAccessGate').getByText(/bu hesaba ait olduğu doğrulanamadı/).waitFor();
    assert.equal(await page.evaluate(()=>document.body.textContent.includes('PrivateAlpha')),false);
    assert.deepEqual(errors,[]);
    await context.close();
  }console.log(JSON.stringify({passed:true,screenshots}));
  }finally{await browser.close();await new Promise(done=>server.close(done));}
})().catch(error=>{console.error(error);process.exitCode=1;});
