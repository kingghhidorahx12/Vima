import test from 'node:test';
import assert from 'node:assert/strict';
import { guidanceProperties, nextTurn, readTurns, routeBends } from '../src/services/geospatial/guidance.ts';
import { guidancePath, motionReading, remainingEstimate } from '../src/features/driver/travelDisplay.ts';
import { tripSummary } from '../src/features/passenger/tripShare.ts';

test('roundabouts require exit and preserve next maneuver for older clients', () => {
  const base = {maneuver:'roundaboutRight', maneuverPoint:{latitude:0,longitude:0.002}, routeOffsetInMeters:222};
  assert.deepEqual(guidanceProperties([base]), {});
  const p = guidanceProperties([{...base,roundaboutExitNumber:2},{...base,maneuver:'turnLeft',routeOffsetInMeters:270}]);
  assert.equal(readTurns(p.vimaTurns).length,1);
  const t = nextTurn([[0,0],[0.003,0]], [...readTurns(p.vimaCircles),...readTurns(p.vimaTurns)], [0.0008,0],[0.001,0]);
  assert.equal(t?.action,'Glorieta · salida 2');
  assert.equal(t?.then,'Gira a la izquierda');
});
test('GPS speed, course and proportional remaining estimate', () => {
  assert.equal(motionReading('a',0,10,90).speed,36);
  assert.equal(motionReading('a',0,1,90).bearing,undefined);
  assert.equal(motionReading('a',0,-1,90).speed,undefined);
  assert.equal(remainingEstimate({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[[0,0],[0.01,0]]}},[0.005,0],600)?.minutes,5);
});
test('share only public trip fields during active assignment', () => {
  const trip = {requestState:'ASSIGNED',pin:'1234',assignment:{driver:{name:'Ana'},vehicle:{name:'City',color:'Azul',plate:'ABC'}},quote:{origin:{name:'Centro'},destination:{name:'Plaza'}}};
  const share = () => tripSummary(trip as unknown as Parameters<typeof tripSummary>[0]);
  assert.equal(share(),['Mi viaje en Vima','De Centro a Plaza','Conduce Ana','City · Azul · ABC'].join('\n'));
  trip.requestState='COMPLETED';
  assert.equal(share(),undefined);
});

test('guidance joins only contiguous legs without bridging gaps', () => {
  const path = (x:number) => guidancePath({type:'MultiLineString', coordinates:[[[0,0],[1,0]],[[x,0],[2,0]]]});
  assert.deepEqual(path(1),[[0,0],[1,0],[2,0]]);
  assert.equal(path(1.01), undefined);
});

test('route bends describe isolated changes only and require forward travel', () => {
  const path = [[0,0],[0.002,0],[0.002,0.002]];
  const bends = routeBends(path);
  assert.equal(bends.length,1);
  assert.equal(nextTurn(path,bends,[0.001,0],[0.0012,0])?.left,true);
  assert.equal(nextTurn(path,bends,[0.0012,0],[0.001,0]),undefined);
  assert.equal(nextTurn(path,bends,[0.001,0],[0.001,0]),undefined);
  assert.equal(routeBends([[0,0],[0.001,0],[0.001,0.0003],[0.002,0.0003]]).length,0);
  assert.deepEqual(routeBends([[0,0],[0.001,0],[0.002,0]]),[]);
  assert.equal(nextTurn([...path,[0.0011,-0.002]],bends,[0.0009,0],[0.00155,0]),undefined);
});
test('end of route has no phantom minute', () => {
  assert.equal(remainingEstimate({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[[0,0],[0.01,0]]}},[0.01,0],600)?.minutes,0);
});
