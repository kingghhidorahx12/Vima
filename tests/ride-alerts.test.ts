import test from 'node:test';
import assert from 'node:assert/strict';
import { rideAlerts } from '../gateway/rideAlerts.ts';
import { productDriverFixture } from './support/product-driver-fixture.ts';

const device = {token:'mock'.repeat(32),lease:'a'.repeat(36)};
test('alerts recheck session, expiration, offer and device ownership', async () => {
  const bodies:string[] = [];
  const a = rideAlerts(()=>5000, async msg=>{ bodies.push(msg.data.body); return 'ok'; });
  let valid = true;
  const offer = { owner:'d',event:'OFFER' as const,current:()=>true,expires:20000 };
  a.register(device,'d',()=>valid);
  a.notify(offer); valid=false;
  await Promise.resolve();
  a.register(device,'d',()=>true);
  a.notify({...offer,expires:5001});
  a.notify({...offer,current:()=>false});
  await Promise.resolve();
  a.register(device,'p',()=>true);
  a.notify(offer);
  await Promise.resolve();
  assert.deepEqual(bodies,[]);
  assert.throws(()=>a.register({...device,owner:'d'},'p',()=>true));
});
test('authenticated driver offer, passenger assignment and arrival only once', async () => {
  const sent:string[] = [];
  const f=await productDriverFixture(async msg=>{sent.push(msg.token[0]+':'+msg.data.body.split(' ')[0]);return 'ok';});
  try {
    await f.admin('approve');
    for(const [prefix,client] of [['P',f.passenger],['D',f.driver]] as const) {
      await client.auth.api.request({method:'POST',path:'/v1/ride-alerts',body:{...device,token:prefix+device.token},decode:x=>x});
    }
    const trip=await f.request(), offer=await f.offer(), dm=f.driver.matching('driver');
    const a=await dm.offerAction(offer.id,'accept','accept');
    await dm.offerAction(offer.id,'accept','accept');
    await dm.lifecycleCommand(trip.id,a.assignment!.value.id,'arrival',{name:'arrive'});
    assert.deepEqual(sent,['D:Nueva','P:Tu','P:Tu']);
  } finally {await f.close();}
});
