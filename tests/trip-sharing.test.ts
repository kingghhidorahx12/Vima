import assert from 'node:assert/strict';
import test from 'node:test';
import { productDriverFixture } from './support/product-driver-fixture.ts';
import { tripSharing } from '../gateway/tripSharing.ts';
import { Script } from 'node:vm';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

test('Android native share only receives a fragment link after explicit confirmation', async () => {
  const compile = createRequire(import.meta.url)('./support/compile-ui.cjs');
  const js = compile(resolve('src/features/safety/tripActions.ts'));
  const actions = new Map<string,()=>void>();
  const sent:string[]=[];
  const native = {
    Alert:{alert:(_t:string,_m:string,buttons:{text:string;onPress:()=>void}[]=[])=>{
      for(const b of buttons) actions.set(b.text,b.onPress);
    }},
    Share:{share:async ({message}:{message:string})=>{sent.push(message);}},
  };
  class MobileURL extends URL { override get hash(){return super.hash;} }
  const exports = new Script('(function(require,exports,process,URL){'+js+';return exports;})')
    .runInNewContext()(()=>native,{}, {env:{EXPO_PUBLIC_VIMA_API_BASE_URL:'https://gateway.test'}},MobileURL);
  const token='u'.repeat(43);
  const api={request:async({decode}:{decode:(v:unknown)=>string})=>decode({active:true,token})};
  exports.showTripSafety('private summary',false,{api,requestId:'r',assignmentId:'a'});
  actions.get('Compartir')!();
  actions.get('Seguimiento')!();
  assert.equal(sent.length,0);
  actions.get('Crear enlace')!();
  await new Promise(done=>setImmediate(done));
  assert.equal(sent.length,1);
  assert.equal(sent[0]!.split('\n').at(-1),'https://gateway.test/viaje#'+token);
  assert.ok(!sent[0]!.includes('private summary'));
});

test('sharing is private to the passenger, opt-in after PIN, ends before payment and never returns raw details', async () => {
  const f=await productDriverFixture();
  try {
    const page=await fetch(f.base+'/viaje');
    assert.equal(page.status,200);
    assert.equal(page.headers.get('referrer-policy'),'no-referrer');
    assert.match(page.headers.get('content-security-policy')!,/frame-ancestors 'none'/);
    new Script((await page.text()).match(/<script nonce="[^"]+">([\s\S]+)<\/script>/)![1]!);
    await f.admin('approve');
    const trip=await f.request(), offer=await f.offer();
    const dm=f.driver.matching('driver');
    await dm.offerAction(offer.id,'accept','accept');
    const a=(await f.passenger.matching('passenger').fetch(trip.id)).assignment!;
    const change=(action:string,device=f.passenger,context:'passenger'|'driver'='passenger')=>device.auth.api.request({
      path:'/v1/passenger/share',method:'POST',operationalContext:context,
      body:{action,requestId:trip.id,assignmentId:a.id},decode:x=>x as {token:string;active:boolean},
    });
    const read=(token:string)=>fetch(f.base+'/v1/shared-trip/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});
    await assert.rejects(change('start'));
    await dm.lifecycleCommand(trip.id,a.id,'arrive',{name:'arrive'});
    await dm.lifecycleCommand(trip.id,a.id,'start',{name:'start',pin:a.pin});
    await assert.rejects(change('start',f.driver,'driver'));
    await assert.rejects(change('start',f.driver));
    const first=await change('start');
    const second=await change('start');
    assert.equal((await read(first.token)).status,410);
    const ok=await read(second.token);
    assert.equal(ok.headers.get('cache-control'),'no-store');
    assert.deepEqual(await ok.json(),{age:0,remaining:900000,point:a.sample.coordinate.map(n=>Number(n.toFixed(3)))});
    f.advance(31000);
    assert.deepEqual(await (await read(second.token)).json(),{remaining:869000});
    assert.equal((await change('stop')).active,false);
    assert.equal((await read(second.token)).status,410);
    const third=await change('start');
    await dm.telemetry(trip.id,a.id,{sequence:1,capturedAt:f.now,coordinate:trip.quote.origin.coordinate});
    assert.ok((await (await read(third.token)).json()).point);
    await dm.lifecycleCommand(trip.id,a.id,'finish',{name:'finish',kind:'early',finalTelemetrySequence:1});
    assert.equal((await read(third.token)).status,410);
    await assert.rejects(change('start'));
  } finally { await f.close(); }
});

test('expired links, revoked sessions and restarted gateways immediately lose visibility',()=>{
  let now=0,valid=true;
  const share=tripSharing(()=>now);
  const issue=()=>share.change({requestId:'r',assignmentId:'a',action:'start'},'p',()=>valid,()=>true).token!;
  const observe=()=>({coordinate:[-99.76543,19.87654],capturedAt:now});
  const token=issue();
  assert.deepEqual(share.read({token},observe)?.point,[-99.765,19.877]);
  assert.equal(tripSharing(()=>now).read({token},observe),undefined);
  now+=900000;
  assert.equal(share.read({token},observe),undefined);
  const next=issue();
  valid=false;
  assert.equal(share.read({token:next},observe),undefined);
  valid=true;
  assert.equal(share.read({token:next},observe),undefined);
});
