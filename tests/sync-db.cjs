const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');
const a = '00000000-0000-0000-0000-000000000001';
const b = '00000000-0000-0000-0000-000000000002';
const setup = `
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated, anon;
create table public.karol_os_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null, updated_at timestamptz not null default now()
);
alter table public.karol_os_data enable row level security;
create policy own on public.karol_os_data for all to authenticated using (auth.uid()=user_id);
grant select,insert,update on public.karol_os_data to authenticated;
insert into auth.users values ('${a}'),('${b}');
insert into public.karol_os_data (user_id,payload) values ('${a}',
 '{"tasks":[{"id":"old","name":"original","date":"2026-12-04"}],
   "fitnessChecks":[{"date":"2026-12-04","name":"Academia","done":true}],
   "extra":{"preserved":true}}');
`;
const migration = () => fs.readFileSync(path.join(__dirname, '../supabase/01_granular.sql'), 'utf8');
const rollback = () => fs.readFileSync(path.join(__dirname, '../supabase/02_rollback.sql'), 'utf8');
async function database() {
  const db = new PGlite();
  await db.exec(setup);
  await db.exec(migration());
  return db;
}
async function role(db,user,action) {
  await db.exec('begin');
  try {
    await db.exec('set local role ' + (user ? 'authenticated' : 'anon'));
    if (user) await db.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
    const result = await action(db);
    await db.exec('commit');
    return result;
  } catch (error) {
    await db.exec('rollback');
    throw error;
  }
}
const applySQL = 'select public.karol_apply($1,$2,$3,$4,$5,$6,$7,$8) as result';
async function apply(db,user,fields) {
  return role(db,user,async db => (await db.query(applySQL,fields)).rows[0].result);
}
module.exports = {a,b,database,setup,migration,rollback,role,apply};

if (require.main === module) (async () => {
  const db = await database();
  const old = {id:'old',name:'original',date:'2026-12-04'};
  const edited = {...old,done:true};
  const op = crypto.randomUUID();
  assert.equal((await role(db,a,db=>db.query('select * from public.karol_records'))).rows.length,2);
  assert.equal((await role(db,b,db=>db.query('select * from public.karol_records'))).rows.length,0);
  await assert.rejects(role(db,null,db=>db.query('select * from public.karol_records')), {code:'42501'});
  await assert.rejects(role(db,a,db=>db.query('update public.karol_records set payload = null')), {code:'42501'});
  await assert.rejects(role(db,a,db=>db.query('update public.karol_os_data set payload = null')), {code:'42501'});
  await assert.rejects(apply(db,b,[a,op,'tasks','old',1,old,edited,false]), {code:'42501'});
  const done = await apply(db,a,[a,op,'tasks','old',1,old,edited,false]);
  assert.equal(done.status,'applied');
  assert.equal(done.row.revision,2);
  assert.ok(done.row.change_id>2);
  const replay = await apply(db,a,[a,op,'tasks','old',1,old,edited,false]);
  assert.equal(replay.status,'duplicate');
  assert.equal(replay.row.revision,2);
  const stale = await apply(db,a,[a,crypto.randomUUID(),'tasks','old',1,old,null,false]);
  assert.equal(stale.status,'stale');
  const removed = await apply(db,a,[a,crypto.randomUUID(),'tasks','old',2,edited,null,false]);
  assert.equal(removed.row.payload,null);
  const zombie = await apply(db,a,[a,crypto.randomUUID(),'tasks','old',3,null,old,false]);
  assert.equal(zombie.status,'stale');
  const workspaceMigration = fs.readFileSync(path.join(__dirname, '../supabase/03_workspace.sql'), 'utf8');
  await db.exec(workspaceMigration);
  const workspaceOp = [a,crypto.randomUUID(),'workspace','follow-test',0,null,
    {id:'follow-test',type:'follow',name:'Teste isolado'},false];
  await assert.rejects(apply(db,a,workspaceOp), {code:'42501'});
  await db.query('insert into public.karol_workspace_members values ($1)',[a]);
  assert.equal((await apply(db,a,workspaceOp)).status,'applied');
  await assert.rejects(apply(db,a,[a,crypto.randomUUID(),'workspace','blocked',0,null,
    {id:'blocked',type:'baby',category:'Consulta'},false]), {code:'22023'});
  assert.equal((await role(db,b,db=>db.query("select * from public.karol_records where collection='workspace'"))).rows.length,0);
  await db.query('delete from public.karol_workspace_members where user_id=$1',[a]);
  assert.equal((await role(db,a,db=>db.query("select * from public.karol_records where collection='workspace'"))).rows.length,0);
  await db.exec(rollback());
  const [legacy] = (await role(db,a,db=>db.query('select payload from public.karol_os_data'))).rows;
  assert.deepEqual(legacy.payload.tasks,[]);
  assert.deepEqual(legacy.payload.extra,{preserved:true});
  assert.equal(legacy.payload.fitnessChecks.length,1);
  await assert.rejects(role(db,a,db=>db.query('select * from public.karol_records')), {code:'42501'});
  await role(db,a,db=>db.query("update public.karol_os_data set updated_at = now()"));
  await db.close();
  const corrupt = new PGlite();
  await corrupt.exec(setup);
  await corrupt.exec("update public.karol_os_data set payload='{\"tasks\":[{\"id\":\"a\"},{\"id\":\"a\"}]}'");
  await assert.rejects(corrupt.exec(migration()),{code:'23505'});
  await corrupt.exec('rollback');
  assert.equal((await corrupt.query("select to_regclass('public.karol_records') as relation")).rows[0].relation,null);
  await corrupt.close();
  console.log('PASS: migração com registros legados, RLS, isolamento, privilégios, CAS, reenvio idempotente, tombstone, rollback e falha atômica em IDs duplicados.');
})().catch(error=>{ console.error(error); process.exitCode=1; });
