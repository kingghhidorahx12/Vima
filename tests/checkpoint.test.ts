import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rehearseRecovery } from '../gateway/recovery.ts';
import { createProductAuth } from '../gateway/productAuth.ts';
import { productDriverFixture } from './support/product-driver-fixture.ts';

test('reloading a vehicle from reordered JSON preserves the administrative receipt', async () => {
  const f = await productDriverFixture();
  const directory = await mkdtemp(join(tmpdir(), 'vima-json-order-'));
  try {
    await f.admin('approve');
    const auth = JSON.parse(await readFile(join(f.directory, 'auth-v1.json'), 'utf8'));
    const profile = auth.users.find((u:{driver?:object}) => u.driver).driver.profile;
    const {name,plate,color} = profile.vehicle;
    profile.vehicle = {color,plate,name};
    await writeFile(join(directory, 'auth-v1.json'), JSON.stringify(auth));
    const restored = createProductAuth({runtimeDir:directory,secret:f.secret,
      provider:{start:async()=>{throw Error();},verify:async()=>false}});
    await restored.ready;
    assert.equal(restored.authConfig.eligibleDriver?.(f.d.accountId),true);
    profile.vehicle.plate = 'DIFFERENT';
    await writeFile(join(directory, 'auth-v1.json'), JSON.stringify(auth));
    const altered = createProductAuth({runtimeDir:directory,secret:f.secret,
      provider:{start:async()=>{throw Error();},verify:async()=>false}});
    await assert.rejects(altered.ready,/invalid_product_auth_store/);
  } finally { await f.close(); await rm(directory,{recursive:true,force:true}); }
});

test('isolated drill reconciles a live trip, pending and disputed cash, catalog and suspended driver', async () => {
  const f = await productDriverFixture();
  try {
    await f.admin('approve');
    const trip = await f.request();
    const offer = await f.offer();
    const dm = f.driver.matching('driver');
    await dm.offerAction(offer.id,'accept','accept');
    const a = (await f.passenger.matching('passenger').fetch(trip.id)).assignment!;
    const file = join(f.directory,'public-points.v1.json');
    const point = {id:'personal-1000000000',name:'Café',category:'cafe',address:'Centro',coordinate:[0,0]};
    const proposal = {author:f.p.accountId,point:{...point,id:'personal-1000000001'}};
    await writeFile(file,JSON.stringify({version:1,points:[point],proposals:[proposal]}));
    const drill = () => rehearseRecovery(f.directory,f.secret);
    await dm.lifecycleCommand(trip.id,a.id,'arrive',{name:'arrive'});
    await dm.lifecycleCommand(trip.id,a.id,'start',{name:'start',pin:a.pin});
    await f.admin('suspend');
    const active = await drill();
    assert.equal(active.active,1);
    assert.equal(active.proposals,1);
    assert.equal(active.points,1);
    assert.equal(active.accounts,2);
    assert.equal(active.driverProfiles,1);
    await assert.rejects(dm.lifecycleCommand(trip.id,a.id,'invalid',{name:'finish',kind:'early',finalTelemetrySequence:0}));
    f.advance(1000);
    await dm.telemetry(trip.id,a.id,{sequence:1,capturedAt:f.now,coordinate:trip.quote.origin.coordinate});
    const finished = await dm.lifecycleCommand(trip.id,a.id,'finish',{name:'finish',kind:'early',finalTelemetrySequence:1});
    const total = finished.assignment!.lifecycle.settlement!.price.totalMinor;
    assert.ok(total<=offer.preview!.totalMinor);
    const pending = await drill();
    assert.equal(pending.totals.pendingMinor,total);
    await dm.lifecycleCommand(trip.id,a.id,'payment',{name:'cash_problem'});
    const matching = join(f.directory,'matching-v1.json');
    const before = await readFile(matching,'utf8');
    const final = await drill();
    assert.equal(final.completed,1);
    assert.equal(final.active,0);
    assert.deepEqual(final.totals,{receivedMinor:0,pendingMinor:0,disputedMinor:total,incidents:1,early:1,meters:0});
    assert.equal(await readFile(matching,'utf8'),before);
    assert.ok(!JSON.stringify(final).includes(f.p.accountId));
    await assert.rejects(rehearseRecovery(f.directory,'different'.repeat(6)));
    const damaged = JSON.parse(before);
    damaged.requests[trip.id].lifecycle.settlement.price.totalMinor++;
    await writeFile(matching,JSON.stringify(damaged));
    await assert.rejects(drill());
    await writeFile(matching,before);
    await writeFile(file,JSON.stringify({version:1,points:[point,point]}));
    await assert.rejects(drill(),/inconsistent_catalog/);
  } finally { await f.close(); }
});

test('private operations never disclose credentials, coordinates or identities and reject public requests', async () => {
  const f = await productDriverFixture();
  try {
    await f.admin('approve');
    const trip = await f.request();
    const headers = {Authorization:'Bearer ' + f.secret};
    assert.notEqual((await fetch(f.base+'/operations',{headers})).status,200);
    assert.equal((await fetch(f.adminBase+'/operations')).status,401);
    const response = await fetch(f.adminBase+'/operations',{headers});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    const data = await response.json();
    assert.equal(data.approved,1);
    assert.equal(data.active,1);
    assert.equal(data.requests,1);
    const {report}=createRequire(import.meta.url)('../scripts/operations-report.cjs');
    const html = report({...data, ignored:'<script>fail</script>'});
    for (const privateValue of [f.secret, f.p.accountId, f.d.accountId, trip.id, 'TEST-ONLY','<script>']) {
      assert.equal(html.includes(privateValue),false);
      assert.equal(JSON.stringify(data).includes(privateValue),false);
    }
    assert.throws(()=>report({...data,active:'<script>'}));
    await f.admin('security_block');
    const next = await (await fetch(f.adminBase+'/operations',{headers})).json();
    assert.equal(next.approved,0);
    assert.equal(next.blocked,1);
  } finally {await f.close();}
});
