// Isolated Postgres only. Never connects to a Supabase project.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../js/akvaryum-core.js'),{PGlite}=require(process.argv[2]||'@electric-sql/pglite');
(async()=>{const db=new PGlite();try{
 const teacher='11111111-1111-4111-8111-111111111111',student='22222222-2222-4222-8222-222222222222',parent='33333333-3333-4333-8333-333333333333',stranger='44444444-4444-4444-8444-444444444444';
 await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
 create table public.user_profiles(id uuid primary key,role text,approval_status text,active boolean);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to anon,authenticated;
 create function public.current_user_is_teacher() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from public.user_profiles where id=auth.uid() and role='teacher' and approval_status='active' and active)$$;
 insert into auth.users values('${teacher}'),('${student}'),('${parent}'),('${stranger}');
 insert into public.user_profiles values('${teacher}','teacher','active',true),('${student}','student','active',true),('${parent}','parent','active',true),('${stranger}','parent','active',true);
 create publication supabase_realtime;`);
 for(const f of ['supabase-akvaryum.sql','supabase-akvaryum-veli.sql','supabase-akvaryum-cloud.sql','supabase-akvaryum-veli-rapor.sql','supabase-akvaryum-paylasim-gorunumu.sql','supabase-akvaryum-anlik.sql','supabase-akvaryum-cakisma-duzeltme.sql','supabase-akvaryum-ozellestirme.sql','supabase-akvaryum-canlilar-20261203.sql','supabase-akvaryum-gazete-20261118.sql','supabase-akvaryum-gazete-yayin-20261118.sql','supabase-akvaryum-resif-insasi-20261118.sql','supabase-akvaryum-gazete-kutlama-20261119.sql','supabase-akvaryum-aile-20261204.sql','supabase-akvaryum-aile-20261204.sql','supabase-akvaryum-canlilar-20261207.sql','supabase-akvaryum-canlilar-20261207.sql','supabase-akvaryum-io-20261208.sql','supabase-akvaryum-io-20261208.sql'])await db.exec(fs.readFileSync(f,'utf8'));
 async function as(id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);await db.exec(id?'set role authenticated':'set role anon');}
 const window={AquariumCore:C};vm.runInNewContext(fs.readFileSync('js/akvaryum-sharing.js','utf8'),{window});
 const doc=C.initialState(),cls=doc.classes[0],date=C.dayKey();cls.students=[C.newStudent('Ada'),C.newStudent('Ece')];cls.customization.enabled=true;
 cls.students.forEach(s=>C.ensureDay(s,cls,date));C.awardBehavior(cls.students[0],cls,date,cls.tasks[0].id);
 const snapshot=d=>window.AquariumSharing.snapshot(d.classes[0],{names:true,points:true,classPoints:true,motion:true});
 const read=async()=>{await as(teacher);return(await db.query('select document,revision from public.aquarium_accounts')).rows[0];};
 const save=async(d,rev)=>{await as(teacher);return(await db.query('select public.save_aquarium_account($1,$2,$3) as revision',[JSON.stringify(d),rev,JSON.stringify([{local_id:cls.id,snapshot:snapshot(d)}])])).rows[0].revision;};
 await save(doc,0);await as(teacher);
 const publicToken='55555555-5555-4555-8555-555555555555',ownToken='66666666-6666-4666-8666-666666666666',peerToken='77777777-7777-4777-8777-777777777777';
 const share=(await db.query('insert into public.aquarium_shares(owner_id,local_id,token,enabled,show_points,snapshot) values($1,$2,$3,true,false,$4) returning id',[teacher,cls.id,publicToken,JSON.stringify(snapshot(doc))])).rows[0].id;
 for(const [pupil,token] of [[cls.students[0],ownToken],[cls.students[1],peerToken]])await db.query("insert into public.aquarium_student_links(share_id,student_id,token,enabled,view_scope) values($1,$2,$3,true,'class')",[share,pupil.id,token]);
 const view=async(token=ownToken)=>(await db.query('select public.view_aquarium_child($1) as data',[token])).rows[0].data;
 const change=async(token,kind,style,expected)=>(await db.query('select public.change_my_aquarium_fish($1,$2,$3,$4) as data',[token,kind,JSON.stringify(style),JSON.stringify(expected)])).rows[0].data;
 const originalStyle={accessory:'none',palette:'original'};
 await as(null);let data=await view();assert.equal(data.selfEdit.allowed,false);assert.equal(data.students.find(s=>s.id==='my-child').points,1);assert.equal(data.students.find(s=>s.id!=='my-child').points,null);assert.equal(data.classPoints,null);
 await assert.rejects(change(ownToken,'betta',originalStyle,data.selfEdit.current),e=>e.code==='42501');
 await assert.rejects(db.query('select * from public.aquarium_accounts'),e=>e.code==='42501');
 await assert.rejects(db.query('select public.my_aquarium_fish()'),e=>e.code==='42501');
 let row=await read();row.document.classes[0].familyCustomization=true;await save(row.document,row.revision);
 await as(parent);await db.query('select public.bind_my_aquarium_fish($1)',[ownToken]);await db.query('select public.bind_my_aquarium_fish($1)',[ownToken]);
 let mine=(await db.query('select public.my_aquarium_fish() as data')).rows[0].data;assert.equal(mine.length,1);assert.equal(mine[0].token,ownToken);assert.equal(mine[0].name,'Ada');assert.ok(!JSON.stringify(mine).includes('Ece'));
 assert.equal((await db.query('select * from public.aquarium_accounts')).rows.length,0);
 await assert.rejects(db.query('select public.save_aquarium_account($1,1,$2)',[JSON.stringify(doc),'[]']),e=>e.code==='42501');
 await assert.rejects(db.query('insert into public.aquarium_family_accounts(account_id,link_id) values($1,$2)',[stranger,mine[0].id]),e=>e.code==='42501');
 await as(stranger);assert.deepEqual((await db.query('select public.my_aquarium_fish() as data')).rows[0].data,[]);
 await assert.rejects(db.query('select public.bind_my_aquarium_fish($1)',[publicToken]),e=>e.code==='42501');
 await as(student);await db.query('select public.bind_my_aquarium_fish($1)',[ownToken]);assert.equal((await db.query('select public.my_aquarium_fish() as data')).rows[0].data.length,1);
 await as(null);data=await view();assert.equal(data.selfEdit.allowed,true);const expected=data.selfEdit.current;
 await assert.rejects(change(publicToken,'betta',originalStyle,expected),e=>e.code==='42501');
 for(const id of C.SPECIES.filter(s=>s.unlockAt).map(s=>s.id))await assert.rejects(change(ownToken,id,originalStyle,expected),e=>e.code==='42501');
 for(const accessory of ['pearlcrown','mooncrown'])await assert.rejects(change(ownToken,'blobfish',{accessory,palette:'mint'},expected),e=>e.code==='42501');
 await assert.rejects(change(ownToken,'unknown',originalStyle,expected),e=>e.code==='22023');
 await assert.rejects(change(ownToken,'clown',{accessory:'star',palette:'original'},expected),e=>e.code==='42501');
 await assert.rejects(change(ownToken,'clown',{accessory:'javascript:alert(1)',palette:'original'},expected),e=>e.code==='22023');
 const before=await read();await as(null);data=await change(ownToken,'betta',{accessory:'flower',palette:'warm'},expected);
 assert.equal(data.students.find(s=>s.id==='my-child').species,'betta');assert.equal(data.selfEdit.current.cosmetics.palette,'warm');
 const after=await read();assert.equal(after.revision,before.revision+1);assert.equal(C.earned(after.document.classes[0].students[0]),1);
 assert.deepEqual(after.document.classes[0].students[1],before.document.classes[0].students[1]);assert.deepEqual(after.document.classes[0].students[0].days,before.document.classes[0].students[0].days);assert.deepEqual(after.document.classes[0].students[0].feeds,before.document.classes[0].students[0].feeds);
 assert.equal((await db.query("select account_revision from public.aquarium_live_state where owner_id=$1 and class_id=''",[teacher])).rows[0].account_revision,after.revision);
 await as(null);await assert.rejects(change(ownToken,'goldfish',originalStyle,expected),e=>e.code==='PT409');
 await change(ownToken,'betta',{accessory:'flower',palette:'warm'},data.selfEdit.current);assert.equal((await read()).revision,after.revision,'a duplicate save is a no-op');
 // A teacher's concurrent points are independent of the appearance comparison.
 row=await read();C.awardBehavior(row.document.classes[0].students[0],row.document.classes[0],date,cls.tasks[0].id);await save(row.document,row.revision);
 await as(null);await change(ownToken,'goldfish',originalStyle,data.selfEdit.current);assert.equal(C.earned((await read()).document.classes[0].students[0]),2);
 row=await read();row.document.classes[0].customization.enabled=false;await save(row.document,row.revision);
 await as(null);data=await view();await assert.rejects(change(ownToken,'clown',{accessory:'flower',palette:'warm'},data.selfEdit.current),e=>e.code==='42501');
 await change(ownToken,'puffer',originalStyle,data.selfEdit.current);
 // Every current catalogue choice, including the new mermaid, is accepted;
 // earned characters remain protected by the server rather than UI filtering.
 row=await read();row.document.classes[0].students[0].characterUnlocked=true;row.document.classes[0].customization.enabled=true;row.document.classes[0].customization.collectionUnlocked=true;await save(row.document,row.revision);
 for(const kind of C.SPECIES){await as(null);data=await view();await change(ownToken,kind.id,originalStyle,data.selfEdit.current);}
 for(const accessory of ['beanie','coralbow','coralclip','pearlcrown','mooncrown']){await as(null);data=await view();await change(ownToken,'cloudlet',{accessory,palette:'violet'},data.selfEdit.current);}
 await as(null);data=await view();await assert.rejects(change(ownToken,'coralchef',{accessory:'beanie',palette:'mint'},data.selfEdit.current),e=>e.code==='22023');
 // Lightweight checkpoints must preserve every existing privacy rule and
 // avoid the heavy projection entirely when the authorized version matches.
 const checkpoint=async(tok,child,version=null)=>(await db.query('select public.aquarium_view_checkpoint($1,$2,$3) as data',[tok,child,version])).rows[0].data;
 await as(null);let first=await checkpoint(ownToken,true);assert.equal(first.unchanged,false);assert.deepEqual(first.data,await view());
 let unchanged=await checkpoint(ownToken,true,first.version);assert.deepEqual(Object.keys(unchanged).sort(),['unchanged','version']);assert.equal(unchanged.unchanged,true);
 assert.equal(await checkpoint(ownToken,false),null);assert.equal(await checkpoint(publicToken,true),null);assert.equal(await checkpoint(stranger,true),null);assert.equal(await checkpoint(ownToken,true,'x'.repeat(129)),null);
 const publicView=await checkpoint(publicToken,false);assert.ok(publicView.data.students.every(s=>s.points===null));assert.equal(publicView.data.selfEdit,undefined);
 await as(teacher);await db.query("update public.aquarium_student_links set view_scope='child' where token=$1",[ownToken]);
 await as(null);let changed=await checkpoint(ownToken,true,first.version);assert.equal(changed.unchanged,false);assert.notEqual(changed.version,first.version);assert.equal(changed.data.students.length,1);
 await as(teacher);await db.query("update public.aquarium_shares set snapshot=snapshot||'{\"checkpointProbe\":true}'::jsonb where id=$1",[share]);
 await as(null);const stamped=await checkpoint(ownToken,true,changed.version);assert.equal(stamped.unchanged,false);assert.notEqual(stamped.version,changed.version);
 await db.exec('reset role');const definition=(await db.query("select pg_get_functiondef('public.view_aquarium_child(uuid)'::regprocedure) as sql")).rows[0].sql;
 await db.exec("create or replace function public.view_aquarium_child(p_token uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$begin raise exception 'Heavy projection unexpectedly called';end;$$;");
 await as(null);for(let i=0;i<40;i++)assert.equal((await checkpoint(ownToken,true,stamped.version)).unchanged,true);
 await assert.rejects(checkpoint(ownToken,true),/Heavy projection/);
 await db.exec('reset role');await db.exec(definition);
 await db.query('update public.user_profiles set active=false where id=$1',[teacher]);await as(null);assert.equal(await checkpoint(ownToken,true,stamped.version),null);
 await db.exec('reset role');await db.query('update public.user_profiles set active=true where id=$1',[teacher]);
 await as(teacher);await db.query('update public.aquarium_student_links set enabled=false where token=$1',[ownToken]);await as(null);assert.equal(await checkpoint(ownToken,true,stamped.version),null);
 await as(teacher);await db.query("update public.aquarium_student_links set enabled=true,view_scope='class' where token=$1",[ownToken]);
 row=await read();delete row.document.classes[0].familyCustomization;await save(row.document,row.revision);assert.equal((await read()).document.classes[0].familyCustomization,true,'old clients cannot silently disable the setting');
 await as(teacher);await db.query('update public.aquarium_student_links set enabled=false where token=$1',[ownToken]);
 await as(parent);assert.deepEqual((await db.query('select public.my_aquarium_fish() as data')).rows[0].data,[]);
 await as(null);assert.equal(await view(),null);await assert.rejects(change(ownToken,'clown',originalStyle,data.selfEdit.current),e=>e.code==='42501');
 console.log('PASS: repeatable family migration; private-code-only edits; account ownership/RLS; disabled teacher controls; locked collections; all catalogue species; revision/Realtime; score/history/privacy preservation; conflicting edits; no-op saves; revocation.');
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
