import test from 'node:test';
import assert from 'node:assert/strict';
import { freshFix } from '../src/services/location/freshFix.ts';
import { routeProgress } from '../src/map/remainingRoute.ts';
import type { RouteFeature } from '../src/map/routeGeometry.ts';

test('GPS rejects stale, future and imprecise fixes', () => {
  assert.equal(freshFix(10000, 10, 40000), true);
  for (const [time, accuracy] of [[9999,10],[43000,1],[39999,51],[39999,null]] as const)
    assert.equal(freshFix(time,accuracy,40000),false);
});
test('remaining geometry leaves authoritative coordinates intact and ignores ambiguous or remote fixes', () => {
  const route: RouteFeature = {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[[0,0],[0.01,0]]}};
  const result = routeProgress(route,[0.005,0]);
  assert.ok(result && Math.abs(result.remaining - 556) < 1);
  assert.deepEqual(result.feature.geometry.coordinates[0],[0.005,0]);
  assert.deepEqual(route.geometry.coordinates[0],[0,0]);
  assert.equal(routeProgress(route,[0.005,0.005]),undefined);
  route.geometry = {type:'MultiLineString', coordinates:[[[0,0],[0.01,0]],[[0.01,0.0001],[0,0.0001]]]};
  assert.equal(routeProgress(route,[0.005,0]),undefined);
});
