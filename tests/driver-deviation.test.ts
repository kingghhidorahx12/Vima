import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { createRequire } from 'node:module';
import { deviationGuard } from '../src/features/driver/navigation.ts';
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
