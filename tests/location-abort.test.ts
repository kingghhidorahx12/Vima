import { freshFix } from '../src/services/location/freshFix.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { GeospatialError } from '../src/services/geospatial/contracts.ts';

const require = createRequire(import.meta.url);
const { transformSync } = require('@babel/core') as {
  transformSync: (source: string, options: Record<string, unknown>) => { code?: string } | null;
};
const filename = fileURLToPath(new URL('../src/services/location/currentPlace.ts', import.meta.url));

function loadLocation(location: Record<string, unknown>) {
  const transformed = transformSync(readFileSync(filename, 'utf8'), { filename, configFile: false, babelrc: false,
    presets: [['@babel/preset-typescript', { allExtensions: true }]], plugins: ['@babel/plugin-transform-modules-commonjs'] })?.code;
  assert.ok(transformed);
  const module = { exports: {} as Record<string, unknown> };
  new Function('require', 'module', 'exports', transformed)((id: string) => id === 'expo-location' ? location :
    id === './freshFix' ? { freshFix } : id === '../geospatial/contracts' ? { GeospatialError } : assert.fail(`Unexpected import: ${id}`), module, module.exports);
  return {
    locate: module.exports.locateCurrentPlace as (signal?: AbortSignal) => Promise<unknown>,
    coordinates: module.exports.locateCoordinates as (
      signal?: AbortSignal, unavailable?: (reason: string) => void
    ) => Promise<unknown>,
  };
}

test('location reaches permissions and coordinates with a Hermes-style signal lacking throwIfAborted', async () => {
  const calls: string[] = [];
  const { locate } = loadLocation({ Accuracy: { High: 3 },
    async requestForegroundPermissionsAsync() { calls.push('permission'); return { granted: true }; },
    async getCurrentPositionAsync() { calls.push('position'); return { timestamp: Date.now(), coords: { accuracy: 10, longitude: -99.88, latitude: 19.79 } }; },
    async reverseGeocodeAsync() { calls.push('reverse'); return [{ street: 'Centro', city: 'Atlacomulco' }]; } });
  const signal = { aborted: false } as AbortSignal;
  assert.equal('throwIfAborted' in signal, false);
  const place = await locate(signal) as { coordinate: readonly number[]; address: string };
  assert.deepEqual(calls, ['permission', 'position', 'reverse']);
  assert.deepEqual(place.coordinate, [-99.88, 19.79]);
  assert.ok(place.address.includes('Atlacomulco'));
});

test('location cancellation checks aborted before permissions and after an asynchronous permission response', async () => {
  let permissionCalls = 0; let positionCalls = 0;
  const signal = { aborted: true } as AbortSignal;
  const { locate } = loadLocation({ Accuracy: { High: 3 },
    async requestForegroundPermissionsAsync() { permissionCalls++; (signal as { aborted: boolean }).aborted = true; return { granted: true }; },
    async getCurrentPositionAsync() { positionCalls++; return { timestamp: Date.now(), coords: { accuracy: 10, longitude: -99.88, latitude: 19.79 } }; } });
  await assert.rejects(locate(signal), { code: 'cancelled' });
  assert.equal(permissionCalls, 0);
  (signal as { aborted: boolean }).aborted = false;
  await assert.rejects(locate(signal), { code: 'cancelled' });
  assert.equal(permissionCalls, 1); assert.equal(positionCalls, 0);
});

test('foreground acquisition skips coarse and stale readings and releases the watch on a usable fix',async()=>{
  let stopped=0;
  const { locate }=loadLocation({Accuracy:{High:4},getForegroundPermissionsAsync:async()=>({granted:true}),
    watchPositionAsync:async(_:unknown,emit:(value:unknown)=>void)=>{
      for(const [age,accuracy,longitude] of [[0,300,-90],[60000,5,-91],[0,8,-99.8]] as const)
        emit({timestamp:Date.now()-age,coords:{accuracy,longitude,latitude:19.8}});
      return {remove:()=>{stopped++;}};
    }});
  assert.deepEqual((await locate() as {coordinate:number[]}).coordinate,[-99.8,19.8]);
  assert.equal(stopped,1);
});

test('cancelled GPS stops a late subscription without retaining the callback',async()=>{
  const abort=new AbortController();
  let stopped=0;
  const { locate }=loadLocation({Accuracy:{High:4},getForegroundPermissionsAsync:async()=>({granted:true}),
    watchPositionAsync:async()=>{abort.abort();return {remove:()=>{stopped++;}};}});
  await assert.rejects(locate(abort.signal),{code:'cancelled'});
  assert.equal(stopped,1);
});

test('Android approximate access reports a permission issue without starting GPS or reprompting', async () => {
  const reasons: string[] = [];
  const { coordinates } = loadLocation({
    getForegroundPermissionsAsync: async () => ({ granted: true, android: { accuracy: 'coarse' } }),
    requestForegroundPermissionsAsync: () => assert.fail('unexpected permission request'),
    watchPositionAsync: () => assert.fail('unexpected GPS watch'),
  });
  assert.equal(await coordinates(undefined, reason => reasons.push(reason)), null);
  assert.deepEqual(reasons, ['permission']);
});

test('a recent accurate cached fix can win while the GPS watch is starting', async () => {
  let stopped = 0;
  const { locate } = loadLocation({ Accuracy: { High: 4 }, getForegroundPermissionsAsync: async () => ({ granted: true }),
    getLastKnownPositionAsync: async () => ({ timestamp: Date.now(), coords: { accuracy: 10, longitude: -99.8, latitude: 19.8 } }),
    watchPositionAsync: async () => ({ remove: () => { stopped++; } }) });
  assert.deepEqual((await locate() as {coordinate:number[]}).coordinate, [-99.8, 19.8]);
  assert.equal(stopped, 1);
});

test('a GPS watch failure does not discard a pending valid cached fix', async () => {
  let resolveCached!: (fix: unknown) => void;
  const cached = new Promise(resolve => { resolveCached = resolve; });
  const { locate } = loadLocation({ Accuracy: { High: 4 }, getForegroundPermissionsAsync: async () => ({ granted: true }),
    getLastKnownPositionAsync: () => cached, watchPositionAsync: async () => { throw new Error('unavailable'); } });
  const result = locate();
  await new Promise(resolve => setTimeout(resolve, 0));
  resolveCached({ timestamp: Date.now(), coords: { accuracy: 10, longitude: -99.8, latitude: 19.8 } });
  assert.deepEqual((await result as {coordinate:number[]}).coordinate, [-99.8, 19.8]);
});
