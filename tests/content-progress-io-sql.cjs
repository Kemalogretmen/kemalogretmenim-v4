// Isolated PostgreSQL only. No production endpoint or credentials.
const assert=require('node:assert/strict'),fs=require('node:fs'),{PGlite}=require(process.argv[2]||'@electric-sql/pglite');
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create table public.user_content_progress(id int primary key,content_id text,score numeric,detail_json jsonb,completed_at timestamptz,updated_at timestamptz);
 create function public.touch_user_content_progress_updated_at() returns trigger language plpgsql as $$begin new.updated_at:=now();return new;end;$$;
 create trigger trg_user_content_progress_updated_at before update on public.user_content_progress for each row execute function public.touch_user_content_progress_updated_at();
 insert into public.user_content_progress values(1,'read-1',75,'{"page":2}','2026-12-01','2026-12-02'),(2,'matematik-vadisi:worlds:v1',null,'{"gameState":{}}',null,'2026-12-02');`);
 for(let i=0;i<2;i++)await db.exec(fs.readFileSync('supabase-ilerleme-io-20261208.sql','utf8'));
 let result=await db.query("update user_content_progress set updated_at='2026-12-02',completed_at='2026-12-02' where id=1 returning *");assert.equal(result.rows.length,0);
 assert.equal((await db.query("select updated_at,completed_at from user_content_progress where id=1")).rows[0].completed_at.toISOString(),'2026-12-01T00:00:00.000Z');
 result=await db.query("update user_content_progress set score=80,updated_at='2026-12-01' where id=1 returning score");assert.equal(result.rows.length,1);assert.equal(Number(result.rows[0].score),80,'real score changes are never suppressed by an old timestamp');
 result=await db.query("update user_content_progress set detail_json='{\"page\":3}',updated_at='2026-12-01' where id=1 returning *");assert.equal(result.rows.length,1);
 result=await db.query("update user_content_progress set updated_at='2099-01-01' where id=1 returning *");assert.equal(result.rows.length,1,'a genuinely new visit timestamp remains an update');
 result=await db.query("update user_content_progress set updated_at='2026-12-02' where id=2 returning *");assert.equal(result.rows.length,1,'world CAS protocol retains its row result');
 await db.exec('set role anon');await assert.rejects(db.query('select public.user_progress_skip_unchanged()'),e=>e.code==='42501');
 console.log('PASS: repeatable progress no-op guard, unchanged timestamps preserved, real score/content/visit updates accepted, world CAS unchanged, direct calls denied.');
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
