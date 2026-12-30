// Standalone PostgreSQL fixture. Install PGlite only in the ignored drill directory.
import { PGlite } from '../.validation/pg-drill/node_modules/@electric-sql/pglite/dist/index.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const db = new PGlite();
try {
await db.exec(`create schema vima;create role anon; create role authenticated; create role vima_replica;
create table vima.accounts(account_id text primary key,name text,created_ms bigint,google_hash text,phone_hash text);
create table vima.drivers(account_id text primary key,status text,blocked boolean,profile jsonb);
create table vima.sessions(id text primary key,account_id text,access_hash text,refresh_hash text,access_expires_ms bigint,refresh_expires_ms bigint,revoked_ms bigint);
create table vima.trips(id text primary key,passenger_id text,created_ms bigint,revision bigint,state text,snapshot jsonb);`);
for(const part of ['mirror','catalog','catalog']) await db.exec(readFileSync('gateway/supabase-'+part+'.sql','utf8'));
const a={version:2,users:[{accountId:'a',name:'Test',createdAt:1}],sessions:[]}, m={version:4,requests:{demo:{id:'demo',revision:2,state:'COMPLETED',createdAt:1,owner:'a'}}}, c={version:1,points:[]};
const save=(catalog=c)=>db.query('select vima.save_checkpoint_with_catalog($1::jsonb,$2::jsonb,$3::jsonb)',[a,m,catalog].map(v=>JSON.stringify(v)));
for(const role of ['anon','authenticated']) {
 await db.exec('set role '+role);
 await assert.rejects(save(),{code:'42501'});
 await db.exec('reset role');
}
await db.exec('set role vima_replica');
await save();
await assert.rejects(db.query('select * from vima.checkpoints'),{code:'42501'});
await assert.rejects(save({version:1,points:3}),/invalid catalog/);
m.requests.demo.revision=1;
await assert.rejects(save(),/snapshot regression/);
m.requests.demo.revision=2;
await db.exec('reset role');
const checkpoints=async()=> (await db.query('select *, saved_at=catalog_saved_at synced from vima.checkpoints order by slot')).rows;
const [current,initial]=await checkpoints();
assert.equal(initial.catalog_state,null);
assert.equal(current.synced,true);
assert.deepEqual(current.identity_state,a);
assert.deepEqual(current.trip_state,m);
assert.deepEqual(current.catalog_state,c);
await db.query('select vima.save_checkpoint($1::jsonb,$2::jsonb)',[JSON.stringify(a),JSON.stringify(m)]);
assert.equal((await checkpoints())[0].synced,false);
await save();
assert.equal((await checkpoints())[0].synced,true);
assert.deepEqual((await checkpoints())[1],initial);
console.log('PASS SQL migration x2, ACL, atomic snapshot, revision regression, legacy writer and resync');
} catch (e) { console.error(e.message,e.code,e.detail);process.exitCode=1; } finally {await db.close()}
