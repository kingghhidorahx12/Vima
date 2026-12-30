import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRequire } from 'node:module';
import { deviationGuard, followsStops, turnAnnouncements } from '../src/features/driver/navigation.ts';
import type { RouteFeature } from '../src/map/routeGeometry.ts';
const { createMapHarness } = createRequire(import.meta.url)('./support/map-renderer.cjs');
const route: RouteFeature = {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[[0,0],[0.01,0]]}};
test('isolated, duplicate, near, stopped or stale fixes cannot cause repeated reroutes', () => {
  const guard = deviationGuard();
  const sample = (sec:number,x:number,y=0.001,age=0) => guard(route,{receivedAt:sec*1000,coordinate:[x,y]},sec*1000+age);
  assert.equal(sample(0,0),'observe');
  assert.equal(sample(0,0),'ignore');
  assert.equal(sample(4,0.0001,0.0002),'on-route');
  assert.equal(sample(8,0.0001),'observe');
  assert.equal(sample(12,0.0001),'observe');
  assert.equal(sample(16,0.0001),'observe');
  assert.equal(sample(20,0.0004),'reroute');
  assert.equal(sample(24,0.0005),'observe');
  assert.equal(sample(28,0.0006),'observe');
  assert.equal(sample(32,0.0008),'wait');
  assert.equal(sample(36,0.001,0.001,12000),'ignore');
});
for (const switchTrip of [false,true]) test('reroute preserves pending stops, trip switched=' + switchTrip,async () => {
  const h=createMapHarness();
  const {useNavigationRoute}=h.load('src/features/driver/useNavigationRoute.ts');
  const calls: {input:{stops:number[][]};signal:AbortSignal;resolve:(data:unknown)=>void}[]=[];
  const calc=(input:{stops:number[][]},signal:AbortSignal)=>new Promise(resolve=>calls.push({input,signal,resolve}));
  const now=Date.now();
  let current: RouteFeature | undefined;
  function Scene({index,id}:{index:number;id:string}) {
    const state={accountId:'a',location:{coordinate:[index*0.00015,0.001],receivedAt:now-8000+index*4000},
      assignment:{value:{id},state:'IN_PROGRESS',lifecycle:{completedStops:1},journey:{destination:{coordinate:[0.01,0]}},
        stops:[{coordinate:[0.002,0]},{coordinate:[0.007,0]}]}};
    current=useNavigationRoute(state,route,true,calc).route;
    return null;
  }
  const render=(index:number,id='one')=>React.createElement(Scene,{index,id});
  const tree=await h.render(render(0));
  try {
    await h.act(async()=>tree.update(render(1)));
    await h.act(async()=>tree.update(render(2)));
    assert.equal(calls.length,1);
    assert.deepEqual(calls[0]!.input.stops,[[0.007,0]]);
    if (switchTrip) await h.act(async()=>tree.update(render(2,'two')));
    assert.equal(calls[0]!.signal.aborted,switchTrip);
    const replacement:RouteFeature={...route,geometry:{type:'LineString',coordinates:[[0.0003,0.001],[0.007,0],[0.01,0]]}};
    await h.act(async()=>calls[0]!.resolve({geometry:replacement}));
    assert.equal(current,switchTrip ? route : replacement);
    assert.deepEqual(route.geometry.coordinates,[[0,0],[0.01,0]]);
  } finally {await h.act(async()=>tree.unmount());}
});

test('reroute must preserve stop order even along a single segment', () => {
  assert.ok(followsStops(route,[[0.002,0],[0.007,0]]));
  assert.ok(!followsStops(route,[[0.007,0],[0.002,0]]));
  assert.ok(!followsStops(route,[[0.007,0.003]]));
});

test('bad future fix cannot silence subsequent observations', () => {
  const guard = deviationGuard();
  assert.equal(guard(route,{coordinate:[0,0],receivedAt:500000},1000),'ignore');
  assert.equal(guard(route,{coordinate:[NaN,0],receivedAt:2000},2000),'ignore');
  assert.equal(guard(route,{coordinate:[0,0],receivedAt:1500},2000),'on-route');
});

test('one close cue after an early instruction, without repeating at rest or guessing another bend', () => {
  const announce = turnAnnouncements();
  assert.equal(announce({id:1,meters:170},0),true);
  assert.equal(announce({id:1,meters:50},4000),false);
  assert.equal(announce({id:1,meters:40},9000),true);
  assert.equal(announce({id:1,meters:30},20000),false);
  assert.equal(announce({id:2,meters:180},30000,80),true);
  assert.equal(announce({id:2,meters:100},39000,80),true);
  assert.equal(announce({id:3,meters:160},41000,40,false),true);
  assert.equal(announce({id:3,meters:30},55000,40,false),false);
});

test('interrupted recalculation exits busy state on reconnect and clears on route recovery', async () => {
  const h = createMapHarness();
  const {useNavigationRoute} = h.load('src/features/driver/useNavigationRoute.ts');
  let status: string | undefined;
  let signal: AbortSignal | undefined;
  const calculate = (_: unknown, abort: AbortSignal) => new Promise(() => { signal = abort; });
  const now = Date.now();
  function Scene({index,active}:{index:number;active:boolean}) {
    const state = {accountId:'d',location:{coordinate:[index*0.00015,index===3?0:0.001],receivedAt:now-8000+Math.min(8100,index*4000)},
      assignment:{state:'ASSIGNED',value:{id:'pickup'},pickup:{coordinate:[0.01,0]}}};
    status = useNavigationRoute(state,route,active,calculate).status;
    return null;
  }
  const scene = (index:number,active=true) => React.createElement(Scene,{index,active});
  const tree = await h.render(scene(0));
  try {
    for (const index of [1,2]) await h.act(async()=>tree.update(scene(index)));
    assert.equal(status,'Recalculando…');
    await h.act(async()=>tree.update(scene(2,false)));
    assert.equal(signal?.aborted,true);
    await h.act(async()=>tree.update(scene(2)));
    assert.equal(status,'Fuera de ruta · Sin guía');
    await h.act(async()=>tree.update(scene(3)));
    assert.equal(status,undefined);
  } finally { await h.act(async()=>tree.unmount()); }
});
