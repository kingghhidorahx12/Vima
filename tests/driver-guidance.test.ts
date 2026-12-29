import assert from 'node:assert/strict';
import test from 'node:test';
import { guidanceProperties, nextTurn, readTurns } from '../src/services/geospatial/guidance.ts';
import { rankingReason } from '../src/services/geospatial/regionalRanking.ts';

test('voice only for provider turns on an approaching corridor', () => {
  const step = { maneuver: 'turnRight', maneuverPoint: { latitude: 0, longitude: 0.002 }, routeOffsetInMeters: 222 };
  const steps = readTurns(guidanceProperties([step, { ...step, maneuver: 'unknown' }]).vimaTurns);
  assert.equal(steps.length, 1);
  const path = [[0, 0], [0.002, 0]];
  assert.equal(nextTurn(path, steps, [0.0008, 0], [0.001, 0])?.message, 'En 110 metros, gira a la derecha');
  assert.equal(nextTurn(path, steps, [0.0012, 0], [0.001, 0]), undefined);
  assert.equal(nextTurn(path, steps, [0.0008, 0.001], [0.001, 0.001]), undefined);
  assert.equal(nextTurn(path, steps, [0.001, 0], [0.001, 0]), undefined);
  assert.deepEqual(readTurns('invalid'), []);
});

test('brand punctuation and local municipality qualify as title matches', () => {
  const place = { id: 'local', name: "Waldo's", address: 'Atlacomulco' };
  assert.equal(rankingReason(place, 'waldos').relevance, 0);
  assert.equal(rankingReason({ ...place, name: 'Super Garis' }, 'Garis Atlacomulco').relevance, 1);
  assert.notEqual(rankingReason({ ...place, name: 'Super Garis', address: 'Toluca' }, 'Garis Atlacomulco').relevance, 1);
});

test('Orbis turns preserve the next street, reject malformed metadata and keep historical turns', () => {
  for (const [maneuver, canonical] of [['turnSharpLeft','sharpLeft'],['turnSharpRight','sharpRight'],['keepRight','bearRight'],['turnLeft','turnLeft']]) {
    const step = {maneuver, maneuverPoint: {latitude:0, longitude:0.002}, routeOffsetInMeters:222,
      nextRoadInformation: {streetName:{text:'Av. José María'}}};
    const steps = readTurns(guidanceProperties([step]).vimaTurns);
    assert.equal(steps[0]?.turn,canonical);
    const turn = nextTurn([[0,0],[0.002,0]],steps,[0.0008,0],[0.001,0]);
    assert.equal(turn?.street,'Av. José María');
    assert.match(turn!.message,/hacia Av. José María/);
    assert.equal(readTurns(JSON.stringify([{...steps[0], street:'<bad>'}]))[0]?.street,undefined);
  }
});

test('live Orbis Point survives normalization and produces a spoken turn', () => {
  const turn = {maneuver:'turnLeft', maneuverPoint:{type:'Point',coordinates:[0.002,0]}, routeOffsetInMeters:222};
  const steps = readTurns(guidanceProperties([turn]).vimaTurns);
  assert.equal(steps.length,1);
  assert.match(nextTurn([[0,0],[0.002,0],[0.002,0.001]],steps,[0.0008,0],[0.001,0])!.message,/izquierda/);
  assert.deepEqual(guidanceProperties([{...turn,maneuverPoint:{type:'Point',coordinates:[0,101]}}]), {});
});

test('leg preview starts while stationary well before the voice threshold, without guessing turns',async()=>{
  const {upcomingTurn}=await import('../src/services/geospatial/guidance.ts');
  const steps=readTurns(JSON.stringify([{offset:556,point:[.005,0],turn:'turnRight',street:'Calle A'}]));
  assert.equal(upcomingTurn(steps,0,[0,0])?.meters,560);
  assert.equal(upcomingTurn(steps,0,[0,0])?.street,'Calle A');
  assert.equal(upcomingTurn(steps,undefined,[0,0]),undefined);
  assert.equal(upcomingTurn(steps,560,[.005,0]),undefined);
  assert.equal(upcomingTurn(steps,0,[1,1]),undefined);
  assert.equal(upcomingTurn([],0,[0,0]),undefined);
});
