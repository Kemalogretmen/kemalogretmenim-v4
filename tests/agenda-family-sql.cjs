// Real isolated PostgreSQL. No connection to the production Supabase project.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {PGlite}=require(process.argv[2]||'@electric-sql/pglite');
(async()=>{const db=new PGlite();try{
 const ids=Array.from({length:8},(_,i)=>`${i+1}`.repeat(8)+'-'+`${i+1}`.repeat(4)+'-4'+`${i+1}`.repeat(3)+'-8'+`${i+1}`.repeat(3)+'-'+`${i+1}`.repeat(12));
 const [teacher,parent,stranger,student,otherTeacher,father,third,pendingTeacher]=ids;
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create table public.user_profiles(id uuid primary key,role text,approval_status text,active boolean,full_name text);
 create table public.teacher_agenda_states(user_id uuid primary key,agenda_state jsonb,updated_at timestamptz default now());
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;
 create function public.current_user_is_teacher() returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.user_profiles where id=auth.uid() and role='teacher' and approval_status='active' and active)$$;
 grant usage on schema auth to anon,authenticated,service_role;
 alter table public.teacher_agenda_states enable row level security;
 grant select on public.teacher_agenda_states to authenticated;
 create policy own_agenda on public.teacher_agenda_states for select to authenticated using(user_id=auth.uid());`);
 for(let i=0;i<ids.length;i++){
   await db.query('insert into auth.users values($1,$2,now())',[ids[i],`account${i}@example.test`]);
   await db.query('insert into public.user_profiles values($1,$2,$3,true,$4)',[ids[i],[teacher,otherTeacher,pendingTeacher].includes(ids[i])?'teacher':ids[i]===student?'student':'parent',ids[i]===pendingTeacher?'pending':'active',`Account ${i}`]);
 }
 const count=(d,y=0,b=0)=>({d,y,b,net:d,percent:d*10,score:d*50,maxScore:500,questionCount:10,secret:'INTERNAL_RESULT'});
 const students=Array.from({length:6},(_,i)=>({id:'s'+(i+1),classId:'c1',firstName:'Child '+(i+1),lastName:'Own',schoolNo:String(i+1),health:'PRIVATE_HEALTH',motherPhone:'PRIVATE_PHONE',notes:['PRIVATE_NOTE']}));
 const result=d=>({total:count(d,10-d),subjects:{T:count(d,10-d)},family:'PRIVATE_FAMILY'});
 const agenda={classes:[{id:'c1',name:'Own class'},{id:'foreign',name:'Other class'}],students:[...students,{id:'foreign-pupil',classId:'foreign',firstName:'FOREIGN_CHILD'}],
   exams:[{id:'e1',classId:'c1',name:'Trial 1',date:'2026-12-01',results:Object.fromEntries([...students.map((s,i)=>[s.id,result(8-i)]),['removed',result(10)],['foreign-pupil',result(10)]])},
   {id:'e2',classId:'foreign',name:'PRIVATE_EXAM',results:{s1:result(10)}},
   {id:'e3',classId:'c1',name:'Trial 2',date:'2026-12-02',results:{s1:result(0)}},
   {id:'book1',classId:'c1',name:'Ornek kitap',date:'2026-12-07',type:'Kitap değerlendirmesi',category:'book',results:{s1:result(6)}}]};
 await db.query('insert into public.teacher_agenda_states(user_id,agenda_state) values($1,$2),($3,$4)',[teacher,JSON.stringify(agenda),otherTeacher,JSON.stringify({...agenda,classes:[{id:'not-owned'}]})]);
 const migration=fs.readFileSync('supabase-ajanda-veli-karne-20261206.sql','utf8');await db.exec(migration);await db.exec(migration);
 async function as(id,role='authenticated'){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)",[id||'',role]);await db.exec('set role '+role);}
 const rpc=async(name,args=[])=>{const values=args.map((_,i)=>'$'+(i+1)).join(',');return(await db.query(`select public.${name}(${values}) as data`,args)).rows[0].data;};
 const denied=promise=>assert.rejects(promise,e=>e.code==='42501');
 for(const id of [parent,student,pendingTeacher]){await as(id);await denied(rpc('agenda_family_invite',['c1',false,true]));}
 await as(teacher);await denied(rpc('agenda_family_invite',['not-owned',false,true]));const invite=await rpc('agenda_family_invite',['c1',false,true]);assert.match(invite.code,/^[A-F0-9]{32}$/);
 await as(null,'anon');await denied(rpc('agenda_family_request',[invite.code,'Child 1','1','mother']));
 await as(parent);await assert.rejects(rpc('agenda_family_request',['INVALID','Child 1','1','mother']));
 const link=await rpc('agenda_family_request',[invite.code,'Child 1','1','mother']);
 let mine=await rpc('agenda_family_parent');assert.equal(mine.links[0].status,'pending');assert.deepEqual(mine.reports,[]);assert.equal(mine.links[0].student_name,null);
 await denied(rpc('agenda_family_review',[link,'s1','active']));await denied(rpc('agenda_family_allowed',[link]));
 await denied(db.query("update public.agenda_family_links set status='active'"));
 await denied(db.query('select * from public.agenda_family_reports'));assert.equal((await db.query('select * from public.teacher_agenda_states')).rows.length,0);
 await as(otherTeacher);await denied(rpc('agenda_family_review',[link,'s1','active']));assert.deepEqual((await rpc('agenda_family_teacher',['c1'])).links,[]);
 await as(teacher);await assert.rejects(rpc('agenda_family_review',[link,'foreign-pupil','active']));await rpc('agenda_family_review',[link,'s1','active']);
 const rev=(await db.query('select updated_at from public.teacher_agenda_states where user_id=$1',[teacher])).rows[0].updated_at;
 const publish=(links=[link],fields={counts:true,score:true,subjects:true,class_average:true,rank:true,note:true},exams=['e1'],sids=['s1'],revision=rev)=>rpc('agenda_family_publish',['c1',sids,exams,links,JSON.stringify(fields),'Parent-only note',revision,true]);
 await assert.rejects(publish([link],{},['e2']));await assert.rejects(publish([link],{},['e1'],['foreign-pupil']));await assert.rejects(publish([link],{},['e1'],['s1'],'2000-01-01'));
 assert.equal((await publish()).published,1);
 await as(parent);mine=await rpc('agenda_family_parent');assert.equal(mine.reports.length,1);assert.equal(mine.reports[0].link_id,link);assert.equal(mine.reports[0].unread,true);
 const rid=mine.reports[0].id;let snapshot=await rpc('agenda_family_read',[rid]);assert.equal(snapshot.total.percent,80);assert.equal(snapshot.class_average,55);assert.equal(snapshot.rank,1);assert.equal(snapshot.note,'Parent-only note');
 for(const hidden of ['PRIVATE','INTERNAL','FOREIGN','Child 2','motherPhone','schoolNo','participants'])assert.ok(!JSON.stringify(snapshot).includes(hidden),hidden);
 assert.equal((await rpc('agenda_family_parent')).reports[0].unread,false);
 await rpc('agenda_family_preference',[true]);
 await as(stranger);assert.deepEqual((await rpc('agenda_family_parent')).reports,[]);await denied(rpc('agenda_family_read',[rid]));await denied(rpc('agenda_family_revoke',[rid]));
 await as(teacher);await publish();await as(parent);assert.equal((await rpc('agenda_family_parent')).reports[0].unread,true);
 await as(null,'service_role');let queue=await rpc('agenda_family_mail_claim');assert.equal(queue.length,1);assert.equal(queue[0].email,'account1@example.test');assert.deepEqual(await rpc('agenda_family_mail_claim'),[]);
 await rpc('agenda_family_mail_finish',[queue[0].id,queue[0].lease_id,true]);
 await as(parent);await denied(rpc('agenda_family_mail_claim'));
 await as(father);const fatherLink=await rpc('agenda_family_request',[invite.code,'Child 1','1','father']);
 await as(teacher);await rpc('agenda_family_review',[fatherLink,'s1','active']);
 await as(father);assert.deepEqual((await rpc('agenda_family_parent')).reports,[]);await denied(rpc('agenda_family_read',[rid]));
 await as(third);const thirdLink=await rpc('agenda_family_request',[invite.code,'Child 1','1','guardian']);
 await as(teacher);await assert.rejects(rpc('agenda_family_review',[thirdLink,'s1','active']));await publish([link,fatherLink],{score:true},['e1','e3']);
 await as(father);mine=await rpc('agenda_family_parent');assert.equal(mine.reports.length,2);snapshot=await rpc('agenda_family_read',[rid]);assert.deepEqual(Object.keys(snapshot.total).sort(),['maxScore','percent','score']);assert.deepEqual(snapshot.subjects,{});assert.ok(!('note' in snapshot));assert.ok(!('class_average'in snapshot));
 const zero=mine.reports.find(r=>r.title==='Trial 2');assert.equal((await rpc('agenda_family_read',[zero.id])).total.percent,0);
 // Changed login email is never silently substituted for the approved recipient.
 await db.exec('reset role');await db.query('update auth.users set email=$1 where id=$2',['changed@example.test',parent]);
 await as(parent);assert.equal((await rpc('agenda_family_parent')).reports.length,0);await denied(rpc('agenda_family_read',[rid]));
 await as(teacher);await rpc('agenda_family_review',[link,'s1','active']);
 await as(parent);assert.equal((await rpc('agenda_family_parent')).reports.length,2);
 await as(teacher);await rpc('agenda_family_revoke',[rid]);
 await as(parent);await denied(rpc('agenda_family_read',[rid]));assert.equal((await rpc('agenda_family_parent')).reports.length,1);
 await as(teacher);await publish([link],{},['e1']);
 await as(father);await denied(rpc('agenda_family_read',[rid]));
 await as(parent);await rpc('agenda_family_leave',[link]);assert.deepEqual((await rpc('agenda_family_parent')).reports,[]);await denied(rpc('agenda_family_read',[rid]));
 await as(teacher);await rpc('agenda_family_review',[link,'s1','active']);await publish();
 // Revoked consent suppresses a previously queued mail. A late/foreign lease
 // acknowledgement cannot mark a later worker's delivery as sent.
 await as(parent);await rpc('agenda_family_preference',[false]);
 await as(null,'service_role');assert.deepEqual(await rpc('agenda_family_mail_claim'),[]);
 await as(parent);await rpc('agenda_family_preference',[true]);
 await as(teacher);await publish();
 await as(null,'service_role');const leased=(await rpc('agenda_family_mail_claim'))[0];assert.ok(leased);
 await rpc('agenda_family_mail_finish',[leased.id,'99999999-9999-4999-8999-999999999999',true]);
 await db.exec('reset role');assert.equal((await db.query('select status from public.agenda_family_mail where id=$1',[leased.id])).rows[0].status,'leased');
 await db.query('update public.agenda_family_mail set available_at=now()-interval \'1 minute\' where id=$1',[leased.id]);
 await as(null,'service_role');const reLeased=(await rpc('agenda_family_mail_claim'))[0];assert.notEqual(reLeased.lease_id,leased.lease_id);
 await rpc('agenda_family_mail_finish',[leased.id,leased.lease_id,true]);
 await db.exec('reset role');assert.equal((await db.query('select status from public.agenda_family_mail where id=$1',[leased.id])).rows[0].status,'leased');
 await as(teacher);await publish([link],{class_average:true,rank:true},['e3']);
 await as(parent);snapshot=await rpc('agenda_family_read',[zero.id]);assert.ok(!('class_average'in snapshot));assert.ok(!('rank'in snapshot));
 await db.exec('reset role');await db.query('update auth.users set email_confirmed_at=null where id=$1',[parent]);
 await as(parent);assert.deepEqual((await rpc('agenda_family_parent')).reports,[]);await denied(rpc('agenda_family_read',[rid]));
 await as(teacher);await assert.rejects(rpc('agenda_family_review',[link,'s1','active']));
 await db.exec('reset role');await db.query('update auth.users set email_confirmed_at=now() where id=$1',[parent]);
 await as(teacher);await rpc('agenda_family_review',[link,'s1','active']);
 assert.equal((await publish([fatherLink],{counts:true,class_average:true,rank:true},['book1'])).published,1);
 await as(father);mine=await rpc('agenda_family_parent');
 const book=mine.reports.find(row=>row.title==='Ornek kitap');assert.ok(book);
 snapshot=await rpc('agenda_family_read',[book.id]);
 assert.equal(snapshot.exam_type,'Kitap değerlendirmesi');assert.equal(snapshot.total.percent,60);
 assert.equal(snapshot.total.d,6);assert.ok(!('rank' in snapshot));assert.ok(!('class_average' in snapshot));
 await as(parent);await denied(rpc('agenda_family_read',[book.id]));
 await db.exec('reset role');await db.query("update public.teacher_agenda_states set agenda_state=jsonb_set(agenda_state,'{students}', $1) where user_id=$2",[JSON.stringify(students.slice(1)),teacher]);
 await as(parent);assert.deepEqual((await rpc('agenda_family_parent')).reports,[]);await denied(rpc('agenda_family_read',[rid]));
 await as(null,'service_role');queue=await rpc('agenda_family_mail_claim');assert.deepEqual(queue,[]);
 await as(teacher);const rotated=await rpc('agenda_family_invite',['c1',true,false]);assert.notEqual(rotated.code,invite.code);
 await as(stranger);await assert.rejects(rpc('agenda_family_request',[rotated.code,'Child 2','2','mother']));await assert.rejects(rpc('agenda_family_request',[invite.code,'Child 2','2','mother']));
 console.log('Family reports PostgreSQL: ownership, RLS, book snapshots, recipient scopes, email consent, revocation, roster removal and queue leases passed.');
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
