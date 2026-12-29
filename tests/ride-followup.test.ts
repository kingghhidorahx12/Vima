import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceWindow, adjustedMinutes, type ProgressReading } from '../src/features/driver/arrivalEstimate.ts';

test('ETA follows recent progress, bounds traffic effects and resets after a gap', () => {
  const read = (step: number) => Array.from({length:7},(_,i)=>({timestamp:i*10000, remaining:2000+(6-i)*step}));
  assert.equal(adjustedMinutes(read(0),300),7);
  assert.equal(adjustedMinutes(read(150),300),4);
  assert.equal(adjustedMinutes(read(0).slice(0,2),300),5);
  assert.equal(adjustedMinutes([{timestamp:10,remaining:12}],300),0);
  let history:readonly ProgressReading[] = [];
  for (const point of read(55)) history=advanceWindow(history,point);
  assert.equal(history.length,7);
  assert.equal(advanceWindow(history,{timestamp:50000,remaining:10}),history);
  assert.equal(advanceWindow(history,{timestamp:62000,remaining:25}).length,1);
  assert.equal(advanceWindow(history,{timestamp:98000,remaining:1999}).length,1);
});

test('driver chase camera leaves more road ahead and returns to a flat compass view',async()=>{
  const {driveView}=await import('../src/features/driver/travelDisplay.ts');
  for(const [height,sheet] of [[800,260],[620,340]] as const){
    const follow=driveView(height,sheet,false,false);
    const y=(height+follow.padding.top-follow.padding.bottom)/2;
    assert.ok(y>(height-sheet)*0.65 && y<(height-sheet)*0.8);
    assert.ok(follow.pitch>=35 && follow.pitch<=55);
    assert.equal(driveView(height,sheet,true,false).pitch,0);
    assert.ok(driveView(height,sheet,false,true).zoom<follow.zoom);
  }
});

test('rear sedan uses the assigned vehicle color and a neutral unknown finish',async()=>{
  const {vehiclePaint}=await import('../src/map/vehiclePaint.ts');
  assert.equal(vehiclePaint('Azul Marino'),'blue');
  assert.equal(vehiclePaint('Rojo metálico'),'red');
  assert.equal(vehiclePaint('Blanco Perla'),'white');
  assert.equal(vehiclePaint('Café'),'brown');
  assert.equal(vehiclePaint('Gris Plata'),'silver');
  assert.equal(vehiclePaint(undefined),'gray');
  assert.equal(vehiclePaint('Desconocido'),'gray');
});
