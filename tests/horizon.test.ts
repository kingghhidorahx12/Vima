import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { readFileSync } from 'node:fs';
import { remainingEstimate } from '../src/features/driver/travelDisplay.ts';
const require = createRequire(import.meta.url);
const {createHarness} = require('./support/passenger-renderer.cjs');
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

test('Horizon layers share one symmetric mask with four distinct peaks', () => {
  const {PNG}=require('pngjs');
  const {data,width,height}=PNG.sync.read(readFileSync('assets/passenger/horizon-mask.png'));
  const alpha=(x:number,y:number)=>data[(x+y*width)*4+3];
  assert.equal(height,252);
  for(let y=0;y<height;y+=2) for(let x=0;x<width/2;x+=3) assert.equal(alpha(x,y),alpha(width-1-x,y));
  assert.ok(alpha(600,12)>0 && alpha(316,12)===0);
  assert.ok(alpha(316,42)>0 && alpha(884,42)>0);
  assert.ok(alpha(600,65)>alpha(600,40));
  // Rear slope crosses each side at y≈74. Both inner tips end under the front.
  for (const x of [316, 883]) assert.equal(alpha(x,42), alpha(x,90));
  for (const x of [500, 699]) assert.equal(alpha(x,135), alpha(600,135));
  assert.equal(alpha(600,135), Math.round(255 * 0.68));
});
test('GPS progress is derived from a real route and rejected far away',()=>{
  const route:Parameters<typeof remainingEstimate>[0] = {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[[0,0],[0.01,0]]}};
  assert.ok(Math.abs(remainingEstimate(route,[0.005,0])!.fraction!-0.5)<0.001);
  assert.equal(remainingEstimate(route,[1,1]),undefined);
});
for(const reduced of [true,false]) test('Both roles fold, restore by tap and reset on another trip or recovery, reduced='+reduced,async()=>{
  const h=createHarness({}, {reduced,realRideSheet:true});
  const {useJourneyPanel}=h.load('src/design/components/useJourneyPanel.ts');
  let panel!: ReturnType<typeof useJourneyPanel>;
  const base={height:720,targetOffset:460,allowedOffsets:[360,460],maxOffset:460};
  function Harness({id}:{id?:string}){
    panel=useJourneyPanel(base,id,16);
    return null;
  }
  let tree!: ReactTestRenderer;
  await act(async()=>{tree=create(React.createElement(Harness,{id:'A'}))});
  assert.equal(panel.interaction.settle(650),672);
  await act(async()=>panel.onSnap(672));
  assert.equal(panel.folded,true);
  assert.equal(panel.interaction.targetOffset,672);
  assert.equal(panel.openHeight,260);
  await act(async()=>panel.toggle());
  assert.equal(panel.interaction.targetOffset,460);
  await act(async()=>panel.toggle());
  await act(async()=>tree.update(React.createElement(Harness,{})));
  assert.equal(panel.folded,false);
  await act(async()=>tree.update(React.createElement(Harness,{id:'A'})));
  assert.equal(panel.folded,true);
  for(const id of ['B',undefined,'C']){
    await act(async()=>tree.update(React.createElement(Harness,{id})));
    assert.equal(panel.folded,false);
    assert.equal(panel.enabled,!!id);
    if(id)await act(async()=>panel.toggle());
  }
  await act(async()=>tree.unmount());
});
