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
