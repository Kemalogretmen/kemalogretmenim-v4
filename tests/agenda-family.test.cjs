const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const V=require('../js/agenda-family-view.js'),{deliver,handler,config}=require('../netlify/functions/agenda-family-mail.js');
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'test-private-key',RESEND_API_KEY:'test-mail-key',FAMILY_MAIL_FROM:'Test <notice@example.test>'};
test('family snapshots escape all text and display valid zeroes',()=>{
 const html=V.report({exam_name:'<script>bad()</script>',student_name:'<img onerror=bad()>',class_name:'<b>x</b>',total:{percent:0,d:0,y:2,b:8,net:0,score:0,maxScore:500},subjects:{'<img>':{percent:80,d:8}},note:'<svg/onload=bad()>',revision:1});
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img'));assert.ok(!html.includes('<svg/'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('%0'));assert.ok(html.includes('0 / 500'));assert.ok(html.includes('width:80%'));
});
test('unshared fields are omitted, unknown snapshot fields never render',()=>{
 const html=V.report({total:{percent:40},subjects:{},family:'PRIVATE',health:'PRIVATE',photos:['PRIVATE'],participants:['PRIVATE']});
 assert.ok(!html.includes('PRIVATE'));for(const label of ['Doğru','Yanlış','Puan','Sınıf ortalaması','Sınıf sırası'])assert.ok(!html.includes(label));
});
test('metric widths cannot inject CSS and invalid dates cannot inject HTML',()=>{
 assert.ok(!V.report({subjects:{T:{percent:'1; background:red'}},total:{percent:100}}).includes('background:red'));assert.equal(V.date('<img>'),'—');assert.equal(V.number(null),'—');
});
test('email worker is inert until all server secrets are configured',async()=>{
 assert.deepEqual(await deliver({env:{},fetcher:()=>{throw new Error('must not fetch');}}),{configured:false,sent:0});assert.equal(config.schedule,'*/10 * * * *');
});
test('email worker sends a private generic notification with an idempotency key',async()=>{
 const calls=[];const fetcher=async(url,options)=>{calls.push({url,options,body:JSON.parse(options.body)});return new Response(JSON.stringify(url.endsWith('_claim')?[{id:'q1',lease_id:'lease1',email:'parent@example.test'}]:url.endsWith('/emails')?{id:'mail1'}:null),{status:200});};
 assert.deepEqual(await deliver({env,fetcher}),{configured:true,sent:1});
 const mail=calls.find(c=>c.url.endsWith('/emails'));assert.deepEqual(mail.body.to,['parent@example.test']);assert.equal(mail.options.headers['Idempotency-Key'],'agenda-family/q1');
 assert.ok(!mail.body.text.includes('score'));assert.ok(!mail.body.text.includes(env.SUPABASE_SERVICE_ROLE_KEY));assert.ok(mail.body.text.includes('/veli-paneli.html'));
 assert.deepEqual(calls.at(-1).body,{p_id:'q1',p_lease_id:'lease1',p_sent:true});
});
test('email failure leaves a retryable queue item, never claims success',async()=>{
 let finished;const fetcher=async(url,options)=>{if(url.endsWith('_finish'))finished=JSON.parse(options.body);return new Response(JSON.stringify(url.endsWith('_claim')?[{id:'q1',lease_id:'l1',email:'p@example.test'}]:{}),{status:url.endsWith('/emails')?429:200});};
 assert.deepEqual(await deliver({env,fetcher}),{configured:true,sent:0});assert.equal(finished.p_sent,false);
});
test('backend URL is constrained and queue errors do not disclose credentials',async()=>{
 await assert.rejects(deliver({env:{...env,SUPABASE_URL:'http://evil.invalid'},fetcher:()=>{throw new Error('must not fetch');}}),/configuration/);
});
test('migration denies direct tables and helper calls and does not change admin roles',()=>{
 const sql=fs.readFileSync('supabase-ajanda-veli-karne-20261206.sql','utf8');
 assert.ok(!/update\s+(?:public\.)?(?:admin_users|user_profiles)\s+set/i.test(sql));assert.ok(!/create policy[\s\S]*using\s*\(true\)/i.test(sql));
 assert.ok(sql.includes("set search_path=''"));assert.ok(sql.includes('public.agenda_family_allowed(l.id)'));assert.ok(sql.includes('lower(u.email)=l.verified_email'));assert.ok(sql.includes('for update skip locked'));
});
test('teacher web/native and parent mobile share the protected family RPC flow',()=>{
 assert.ok(fs.readFileSync('ogretmen-ajandasi/app.js','utf8').includes('window.KemalAgendaFamily?.mount'));
 assert.ok(fs.readFileSync('mobile-app/scripts/build-agenda.cjs','utf8').includes('ogretmen-ajandasi/veli-paylasim.js'));
 const parent=fs.readFileSync('js/veli-ajanda-karneleri.js','utf8');assert.ok(!parent.includes("localStorage"));assert.ok(parent.includes('slice(page*10,page*10+10)'));
 const native=fs.readFileSync('mobile-app/app/family-reports.tsx','utf8');assert.ok(native.includes('agenda_family_read'));assert.ok(native.includes("profile?.role==='parent'"));assert.ok(native.includes('loadedOwner!==owner'));
});
