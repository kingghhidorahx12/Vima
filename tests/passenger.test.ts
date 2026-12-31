import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import { createPassengerFixtureGateway, type FixtureClock } from '../src/dev/passenger/gateway.ts';
import { fixturePlaces, fixtureQuote } from '../src/dev/passenger/fixtures.ts';
import { canRequest, passengerPhase, type PassengerGateway, type PassengerTrip, type Place, type RideQuote } from '../src/features/passenger/model.ts';
import { matchingPolicy } from '../src/features/passenger/matchingPolicy.ts';
import { createPlaceMediaResolver } from '../src/services/geospatial/placeMedia.ts';
import { manualClock } from './support/manualClock.ts';
import { requestPassengerRide } from '../src/features/passenger/requests.ts';
import { executeConfirmedCommand, tripKey } from '../src/features/trip/queries.ts';
import { approvedLocalPlaces } from '../src/services/geospatial/localPlaces.ts';
import { createGeospatialClient } from '../src/services/geospatial/client.ts';
import { createPassengerLiveGateway } from '../src/services/geospatial/passengerGateway.ts';
import type { ReactTestRenderer, ReactTestInstance } from 'react-test-renderer';

const require = createRequire(import.meta.url);
const { createHarness } = require('./support/passenger-renderer.cjs');
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
const clock: FixtureClock = { after: () => () => {}, delay: async () => {} };
const quote = fixtureQuote({ origin: fixturePlaces[0]!, destination: fixturePlaces[1]!, stops: [] });

test('request remains pending until confirmation; ambiguous errors retain the same draft and no cached success', async () => {
  let finish!: () => void;
  const fixture = createPassengerFixtureGateway({ ...clock, delay: () => new Promise<void>((resolve) => { finish = resolve; }) });
  const client = new QueryClient();
  const pending = requestPassengerRide(fixture.gateway, quote, 'test-request');
  assert.equal(client.getQueryCache().getAll().length, 0);
  assert.equal(passengerPhase(undefined, false, true, true), 'requesting');
  finish();
  const result = await pending;
  assert.equal(result.phase, 'searching');
  assert.equal(client.getQueryData(tripKey(result.id)), undefined); // Request helper has no cache side effect.
  fixture.controls.setConnection('offline');
  const rejected = requestPassengerRide(fixture.gateway, quote, 'same-retry-id');
  finish(); await assert.rejects(rejected);
  assert.equal(client.getQueryData(tripKey(result.id)), undefined); // Request helper has no cache side effect.
  client.clear(); fixture.controls.dispose();
});

test('prolonged search continues without a command; editing requires cancellation and a new request', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const client = new QueryClient();
  const first = await requestPassengerRide(fixture.gateway, quote, 'request-1');
  fixture.controls.advance('prolonged');
  const prolonged = await fixture.gateway.fetch(first.id);
  assert.equal(prolonged.quote, quote);
  fixture.controls.advance('assigned');
  const assigned = await fixture.gateway.fetch(first.id);
  assert.equal(passengerPhase(assigned, true, true, false), 'assigned');
  assert.ok(assigned.assignment?.pin);
  fixture.controls.driverCancels();
  assert.equal((await fixture.gateway.fetch(first.id)).phase, 'reassigning');
  await executeConfirmedCommand(client, fixture.gateway, { tripId: first.id, commandId: 'edit-cancel', name: 'cancel', payload: { reason: 'edit' } });
  const revised = await requestPassengerRide(fixture.gateway, quote, 'edit-1');
  assert.notEqual(revised.id, first.id);
  assert.equal(revised.phase, 'searching');
  assert.equal(canRequest(quote, 'offline', false), false);
  client.clear(); fixture.controls.dispose();
});

test('fixture request ID is idempotent and rejects unapproved phases/actions', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const first = await fixture.gateway.request(quote, 'stable-id');
  const retry = await fixture.gateway.request(quote, 'stable-id');
  assert.equal(first.id, retry.id);
  await assert.rejects(fixture.gateway.execute({ tripId: first.id, commandId: 'bad', name: 'start-trip', payload: {} }));
  fixture.controls.dispose();
});

test('new fixture sessions cannot inherit an assigned trip from a previous session cache', async () => {
  const first = createPassengerFixtureGateway(clock);
  const second = createPassengerFixtureGateway(clock);
  const client = new QueryClient();
  const oldTrip = await requestPassengerRide(first.gateway, quote, 'request-old');
  first.controls.advance('assigned');
  client.setQueryData(tripKey(oldTrip.id), await first.gateway.fetch(oldTrip.id));
  const newTrip = await requestPassengerRide(second.gateway, quote, 'request-new');
  assert.notEqual(first.gateway.scope, second.gateway.scope);
  assert.notEqual(oldTrip.id, newTrip.id);
  assert.equal(client.getQueryData(tripKey(newTrip.id)), undefined);
  client.clear(); first.controls.dispose(); second.controls.dispose();
});

function press(tree: ReactTestRenderer, label: string) {
  const button = tree.root.findAll((node: ReactTestInstance) => String(node.type) === 'Pressable' &&
    (node.props.accessibilityLabel === label || node.findAll((child) => String(child.type) === 'Text' && child.props.children === label).length > 0))
    .find((node) => typeof node.props.onPress === 'function' && node.props.accessibilityRole !== 'adjustable');
  assert.ok(button, `Button not found: ${label}`);
  assert.ok(!button.props.disabled, `Button is disabled: ${label}`);
  button.props.onPress();
}
function text(tree: ReactTestRenderer) {
  return tree.root.findAll((node) => String(node.type) === 'Text')
    .flatMap((node) => [node.props.children].flat(Infinity)).filter((value) => typeof value === 'string' || typeof value === 'number').join(' ');
}
function nativeNode(tree: ReactTestRenderer, name: string) { return tree.root.find((node) => String(node.type) === name); }
function nativeNodes(tree: ReactTestRenderer, name: string) { return tree.root.findAll((node) => String(node.type) === name); }
async function settle(harness: ReturnType<typeof createHarness>) {
  await harness.act(async () => { await new Promise((resolve) => setTimeout(resolve, 25)); });
}

async function reachMatching(harness: ReturnType<typeof createHarness>, tree: ReactTestRenderer) {
  await settle(harness);
  await harness.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`));
  await settle(harness);
  await harness.act(async () => press(tree, 'Confirmar ubicaciones'));
  await settle(harness);
  await harness.act(async () => press(tree, 'Solicitar viaje'));
  await settle(harness);
}

test('cancel then search the same destination obtains a fresh authoritative quote without remounting', async () => {
  const fixture = createPassengerFixtureGateway(clock); let quotes = 0;
  const gateway: PassengerGateway = { ...fixture.gateway, quote: async draft => ({ ...fixtureQuote(draft), id: `fresh-${++quotes}` }) };
  const h = createHarness(); const tree = await h.render(gateway);
  try {
    await reachMatching(h, tree);
    await h.act(async () => press(tree, 'Cancelar')); await settle(h);
    await h.act(async () => press(tree, 'Volver')); await settle(h);
    await h.act(async () => press(tree, '¿A dónde vamos?'));
    await h.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Parque')); await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(h);
    assert.equal(quotes, 2, 'A cancelled trip must not donate its infinitely cached quote to a new selection');
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.quote.id, 'fresh-2');
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('cancel preserves draft places and automatically quotes a reconstructed snapshot without needing reselection', async () => {
  const fixture = createPassengerFixtureGateway(clock); let quotes = 0;
  // Matching snapshots strip optional place metadata: same identity/coordinate,
  // but a different query key from the selected rich place.
  const plain = (place: Place) => ({ id: place.id, name: place.name, address: place.address, coordinate: place.coordinate });
  const gateway: PassengerGateway = { ...fixture.gateway,
    recentPlaces: async () => fixturePlaces.slice(1).map(p => ({ ...p, category: 'park' })),
    quote: async draft => ({ ...fixtureQuote(draft), id: `current-${++quotes}` }),
    execute: async command => {
      const result = await fixture.gateway.execute(command) as PassengerTrip;
      return { ...result, quote: { ...result.quote, origin: plain(result.quote.origin), destination: plain(result.quote.destination) } };
    },
  };
  const h = createHarness(); const tree = await h.render(gateway);
  try {
    await reachMatching(h, tree); await h.act(async () => press(tree, 'Cancelar')); await settle(h);
    assert.equal(quotes, 2);
    const map = nativeNode(tree, 'PassengerMapContent').props;
    assert.equal(map.quote.id, 'current-2'); assert.equal(map.destination.id, map.quote.destination.id);
    assert.deepEqual(map.quote.route.geometry.coordinates.at(-1), map.destination.coordinate);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('Plaza search chooses the reviewed identity and sends its exact coordinate to quote/map without provider Details', async () => {
  const plaza = approvedLocalPlaces[0]!; const fixture = createPassengerFixtureGateway(clock);
  let details = 0; let chosen: Place | undefined;
  const h = createHarness(); const tree = await h.render({ ...fixture.gateway,
    locate: async () => fixturePlaces[2]!, recentPlaces: async () => [],
    suggestPlaces: async () => plaza.providerRefs!.map((canonicalId, i) => ({ id: `external-${i}`, canonicalId,
      name: plaza.name, address: 'Circuito Vial Jorge Jiménez Cantú 1288, Atlacomulco', regionId: 'atlacomulco' })),
    resolvePlace: async () => { details++; throw new Error('Misplaced external Details must not be selected'); },
    quote: async (draft: Parameters<PassengerGateway['quote']>[0]) => { chosen = draft.destination; return fixtureQuote(draft); },
  });
  try {
    await settle(h);
    await h.act(async () => press(tree, '¿A dónde vamos?'));
    await h.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Plaza Atlacomulco')); await settle(h);
    const rows = tree.root.findAll((n: ReactTestInstance) => String(n.type) === 'Pressable' &&
      String(n.props.accessibilityLabel).startsWith('Plaza Atlacomulco,'));
    assert.equal(rows.length, 1);
    await h.act(async () => press(tree, `${plaza.name}, ${plaza.address}`)); await settle(h);
    assert.equal(details, 0); assert.equal(chosen?.id, plaza.id);
    assert.deepEqual(chosen?.coordinate, plaza.coordinate);
    const map = nativeNode(tree, 'PassengerMapContent').props;
    assert.deepEqual(map.destination.coordinate, plaza.coordinate);
    assert.deepEqual(map.quote.route.geometry.coordinates.at(-1), plaza.coordinate);
  } finally { await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('normal search and popular local suggestions select and quote verified destinations through the live adapter', async () => {
  for (const local of approvedLocalPlaces) for (const entry of ['search', 'popular']) {
    const origin = { id: 'gps-origin', name: 'Tu ubicación', address: 'Atlacomulco', coordinate: [-99.875, 19.8] as const };
    let quoted: Place | undefined; const paths: string[] = [];
    const client = createGeospatialClient({ async request(input) {
      paths.push(input.path);
      if (input.path.startsWith('/v1/geospatial/discovery')) return input.decode({ popular: [{ id: local.id,
        canonicalId: local.id, name: local.name, address: local.address, provenance: 'vima-local', regionId: local.regionId }], featured: [] });
      if (input.path.endsWith('/sessions')) return input.decode({ sessionId: 'search-local' });
      if (input.method === 'DELETE') return input.decode({});
      if (input.path.endsWith('/autocomplete')) return input.decode({ suggestions: [] });
      assert.equal(input.path, '/v1/passenger/quotes');
      const draft = input.body as { origin: Place; destination: Place; stops: [] }; quoted = draft.destination;
      const now = Date.now();
      return input.decode({ status: 'unpriced', reason: 'pricing_not_configured', routePreview: {
        ...draft, id: `local-quote-${entry}`, createdAt: now, expiresAt: now + 300000,
        route: { geometry: { type: 'Feature', properties: {}, geometry: { type: 'LineString',
          coordinates: [origin.coordinate, local.coordinate] } }, bounds: { southwest: [-100, 19], northeast: [-99, 20] },
        distanceMeters: 1200, durationSeconds: 180 },
      } });
    } }, 500);
    const gateway = createPassengerLiveGateway(client, async () => origin);
    const h = createHarness(); const tree = await h.render(gateway);
    try {
      await settle(h);
      await h.act(async () => press(tree, '¿A dónde vamos?')); await settle(h);
      assert.ok(!text(tree).includes('Vima Local'));
      if (entry === 'search') {
        await h.act(async () => nativeNode(tree, 'TextInput').props.onChangeText(local.name)); await settle(h);
      }
      await h.act(async () => press(tree, `${local.name}, ${local.address}`)); await settle(h);
      assert.equal(quoted?.id, local.id, `${entry}: ${local.id}`);
      assert.deepEqual(quoted?.coordinate, local.coordinate);
      const map = nativeNode(tree, 'PassengerMapContent').props;
      assert.equal(map.destination.id, local.id);
      assert.deepEqual(map.quote.route.geometry.coordinates.at(-1), local.coordinate);
      assert.ok(!paths.some(path => path.endsWith('/resolve')), 'no provider Details for a verified local ID');
      assert.equal(h.mounted.map, 1);
    } finally { await h.act(async () => tree.unmount()); h.client.clear(); gateway.closePlaces?.(); }
  }
});

test('a new destination hides the previous route while pending; an absent route fails closed and recovers', async () => {
  const fixture = createPassengerFixtureGateway(clock); let calls = 0;
  const next = deferred<RideQuote>(); let currentDraft: Parameters<PassengerGateway['quote']>[0] | undefined;
  const h = createHarness(); const tree = await h.render({ ...fixture.gateway,
    quote: async (draft: Parameters<PassengerGateway['quote']>[0]) => {
      currentDraft = draft;
      if (++calls === 1) return fixtureQuote(draft);
      if (calls === 2) return next.promise;
      if (calls === 3) return quote; // The previous trip's geometry/destination is not a successful retry.
      return { ...fixtureQuote(draft), id: 'recovered-current-route' };
    },
  });
  try {
    await reachMatching(h, tree);
    await h.act(async () => press(tree, 'Cancelar')); await settle(h);
    await h.act(async () => press(tree, 'Volver')); await settle(h);
    await h.act(async () => press(tree, 'Ver todos')); await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[2]!.name}, ${fixturePlaces[2]!.address}`)); await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.quote, undefined);
    assert.ok(tree.root.findAllByProps({ accessibilityLabel: 'Calculando ruta y tarifa' }).length);
    const confirm = tree.root.findAll((n: ReactTestInstance) => String(n.type) === 'Pressable' && n.props.accessibilityLabel === 'Confirmar ubicaciones')[0]!;
    assert.equal(confirm.props.disabled, true);
    await h.act(async () => next.resolve({ ...fixtureQuote(currentDraft!), route: undefined } as unknown as RideQuote)); await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.quote, undefined);
    const retry = tree.root.findAll((n: ReactTestInstance) => String(n.type) === 'Pressable' &&
      String(n.props.accessibilityLabel).includes('Reintenta'))[0]!;
    assert.ok(retry); await h.act(async () => retry.props.onPress()); await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.quote, undefined);
    await h.act(async () => press(tree, 'No pudimos calcular la ruta. Reintenta.')); await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.quote.id, 'recovered-current-route');
    assert.deepEqual(nativeNode(tree, 'PassengerMapContent').props.quote.destination, currentDraft!.destination);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('a late quote for the previous selection cannot replace the currently rendered route', async () => {
  const fixture = createPassengerFixtureGateway(clock); const late = deferred<RideQuote>();
  let oldDraft: Parameters<PassengerGateway['quote']>[0] | undefined;
  const h = createHarness(); const tree = await h.render({ ...fixture.gateway,
    quote: async (draft: Parameters<PassengerGateway['quote']>[0]) => {
      if (draft.destination.id === fixturePlaces[1]!.id) { oldDraft = draft; return late.promise; }
      return { ...fixtureQuote(draft), id: 'current-destination-route' };
    },
  });
  try {
    await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.quote, undefined);
    await h.act(async () => press(tree, `Destino ${fixturePlaces[1]!.name}`));
    await h.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Centro')); await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[2]!.name}, ${fixturePlaces[2]!.address}`)); await settle(h);
    const before = nativeNode(tree, 'PassengerMapContent').props.quote;
    assert.equal(before.id, 'current-destination-route');
    await h.act(async () => late.resolve(fixtureQuote(oldDraft!))); await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.quote, before);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('a destination becomes recent only after explicit location confirmation', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const recorded: string[] = [];
  const gateway: PassengerGateway = { ...fixture.gateway,
    recordConfirmedDestination: async place => { recorded.push(place.id); } };
  const harness = createHarness(); const tree: ReactTestRenderer = await harness.render(gateway);
  try {
    await settle(harness);
    await harness.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`));
    await settle(harness);
    assert.deepEqual(recorded, []);
    await harness.act(async () => press(tree, 'Confirmar ubicaciones'));
    await settle(harness);
    assert.deepEqual(recorded, [fixturePlaces[1]!.id]);
  } finally { await harness.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('no-result map choice uses only settled center when Reverse has no address', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const gateway: PassengerGateway = { ...fixture.gateway, findPlaces: async () => [],
    reversePlace: async () => null };
  const harness = createHarness(); const tree: ReactTestRenderer = await harness.render(gateway);
  try {
    await settle(harness);
    await harness.act(async () => press(tree, '¿A dónde vamos?'));
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('sin resultado'));
    await settle(harness);
    assert.ok(text(tree).includes('No encontramos resultados'));
    const layout = tree.root.findAllByType('View' as never).find(node => node.props.onLayout && node.props.style?.flex === 1)!;
    await harness.act(async () => layout.props.onLayout({ nativeEvent: { layout: { width:390, height:800 } } }));
    harness.projection.unproject = ([x,y]: number[]) => { assert.ok(x! > 150 && y! > 0 && y! < 400); return [-99.81,19.81]; };
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await harness.act(async () => press(tree, 'En el mapa'));
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onPress({ nativeEvent: { lngLat: [-99.8, 19.8] } }));
    const event = { nativeEvent: { userInteraction: true, center: [-99.8,19.8], bearing:0 } };
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onRegionWillChange(event));
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onRegionDidChange(event));
    await harness.act(async () => press(tree, 'Confirmar ubicación'));
    assert.deepEqual(nativeNode(tree, 'PassengerMapContent').props.destination.coordinate, [-99.81, 19.81]);
  } finally { await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose(); }
});

test('a contributed place can be used immediately without making it a public catalog entry', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const submissions: { name: string; coordinate: readonly [number, number]; key: string }[] = [];
  const gateway: PassengerGateway = { ...fixture.gateway, findPlaces: async () => [],
    contributePlace: async (input, key) => {
      submissions.push({ name: input.name, coordinate: input.coordinate, key });
      return { id: 'contribution:pending', name: input.name, address: input.reference ?? '', coordinate: input.coordinate };
    } };
  const harness = createHarness(); const tree: ReactTestRenderer = await harness.render(gateway);
  try {
    await settle(harness);
    await harness.act(async () => press(tree, '¿A dónde vamos?'));
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Lugar nuevo'));
    await settle(harness);
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await harness.act(async () => press(tree, 'Agregar lugar'));
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onPress({ nativeEvent: { lngLat: [-99.82, 19.82] } }));
    await harness.act(async () => press(tree, 'Continuar'));
    await harness.act(async () => press(tree, 'Guardar'));
    await settle(harness);
    assert.equal(submissions.length, 1);
    assert.equal(submissions[0]!.name, 'Lugar nuevo');
    assert.deepEqual(submissions[0]!.coordinate, [-99.82, 19.82]);
    await harness.act(async () => press(tree, 'Usar ahora'));
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination.id, 'contribution:pending');
  } finally { await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose(); }
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('live suggestions resolve before selection; stale selection cannot overwrite a newer query', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const resolution = deferred<Place>();
  let count = 0;
  const gateway: PassengerGateway = { ...fixture.gateway, source: 'server',
    suggestPlaces: async () => [{ id: 'suggestion', name: 'Suggestion', address: 'Atlacomulco' }],
    resolvePlace: async () => ++count === 1 ? resolution.promise : fixturePlaces[2]!, closePlaces() {} };
  const harness = createHarness(); const tree: ReactTestRenderer = await harness.render(gateway);
  try {
    await settle(harness);
    await harness.act(async () => press(tree, '¿A dónde vamos?'));
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Suggestion'));
    await settle(harness);
    await harness.act(async () => press(tree, 'Suggestion, Atlacomulco'));
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('new query'));
    await harness.act(async () => resolution.resolve(fixturePlaces[1]!));
    await settle(harness);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
    await harness.act(async () => press(tree, 'Suggestion, Atlacomulco'));
    await settle(harness);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination.id, fixturePlaces[2]!.id);
    assert.equal(harness.mounted.map, 1);
  } finally { await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose(); }
});

test('clearing or whitespace-only search cancels Suggest, removes loading and ignores a late result', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const old = deferred<readonly { id: string; name: string; address: string }[]>();
  const calls: string[] = []; let closes = 0;
  const gateway: PassengerGateway = { ...fixture.gateway, source: 'server',
    suggestPlaces: async (query) => { calls.push(query); return query === 'old' ? old.promise : []; },
    closePlaces() { closes++; } };
  const harness = createHarness(); const tree: ReactTestRenderer = await harness.render(gateway);
  // The independent launch-progress indicator is not a Suggest loading state.
  const searchSpinners = () => tree.root.findByProps({ testID: 'passenger-sheet-header' }).findAllByProps({ testID: 'vima-busy' });
  try {
    await settle(harness);
    await harness.act(async () => press(tree, '¿A dónde vamos?'));
    await settle(harness);
    assert.deepEqual(calls, []); assert.equal(searchSpinners().length, 0);
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('old'));
    await settle(harness);
    assert.deepEqual(calls, ['old']); assert.equal(searchSpinners().length, 1);
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText(''));
    await settle(harness);
    assert.equal(searchSpinners().length, 0);
    await harness.act(async () => old.resolve([{ id: 'old', name: 'Old result', address: 'Atlacomulco' }]));
    await settle(harness);
    assert.ok(!text(tree).includes('Old result'));
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('   '));
    await settle(harness);
    assert.deepEqual(calls, ['old']); assert.equal(searchSpinners().length, 0);
    assert.ok(closes > 0);
  } finally { await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose(); }
});

test('Passenger receives the GPS fix before the address and ignores geocoder coordinate drift', async () => {
  const address = deferred<Place | null>();
  const gps = { ...fixturePlaces[0]!, id: 'current-location:here', address: '' };
  const fixture = createPassengerFixtureGateway(clock, { locate: async () => gps });
  const h = createHarness();
  const tree: ReactTestRenderer = await h.render({ ...fixture.gateway, reversePlace: () => address.promise });
  try {
    await settle(h);
    const map = () => nativeNode(tree, 'PassengerMapContent').props;
    assert.deepEqual(map().currentLocation.coordinate, gps.coordinate);
    assert.equal(map().origin.address, '');
    await h.act(async () => address.resolve(fixturePlaces[1]!)); await settle(h);
    assert.equal(map().origin.address, fixturePlaces[1]!.address);
    assert.equal(map().origin.id, gps.id);
    assert.deepEqual(map().origin.coordinate, gps.coordinate);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('destination is editable while locating; late automatic origin never overwrites manual choice', async () => {
  const location = deferred<Place | null>();
  const fixture = createPassengerFixtureGateway(clock, { locate: () => location.promise });
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    assert.ok(text(tree).includes('Obteniendo tu ubicación...'));
    await harness.act(async () => press(tree, '¿A dónde vamos?'));
    const input = nativeNode(tree, 'TextInput');
    await harness.act(async () => input.props.onChangeText('Parque'));
    await settle(harness);
    await harness.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`));
    assert.ok(text(tree).includes('Obteniendo tu ubicación...'));
    await harness.act(async () => press(tree, 'Origen'));
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Centro'));
    await settle(harness);
    await harness.act(async () => press(tree, `${fixturePlaces[2]!.name}, ${fixturePlaces[2]!.address}`));
    await harness.act(async () => location.resolve(fixturePlaces[0]!));
    await settle(harness);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.origin.id, fixturePlaces[2]!.id);
    assert.ok(!text(tree).includes('Obteniendo tu ubicación...'));
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('denied GPS offers settings and can recover pickup without reopening Vima', async () => {
  let granted = false;
  const fixture = createPassengerFixtureGateway(clock);
  const locate: PassengerGateway['locate'] = async (_, unavailable) => {
    if (granted) return fixturePlaces[0]!;
    unavailable?.('permission');
    return null;
  };
  const h = createHarness();
  const tree: ReactTestRenderer = await h.render({ ...fixture.gateway, locate });
  try {
    await settle(h);
    await h.act(async () => press(tree, 'Origen'));
    assert.ok(text(tree).includes('Permite la ubicación precisa'));
    assert.ok(text(tree).includes('Abrir ajustes de Vima'));
    granted = true;
    await h.act(async () => press(tree, 'Reintentar GPS'));
    await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.origin.id, fixturePlaces[0]!.id);
    assert.ok(!text(tree).includes('Abrir ajustes de Vima'));
  } finally {
    await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose();
  }
});

test('geolocation failure permits manual origin without a permission requirement', async () => {
  const fixture = createPassengerFixtureGateway(clock, { locate: async () => { throw new Error('Device location unavailable'); } });
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render({ ...fixture.gateway, recentPlaces: async () => [] });
  try {
    await settle(harness);
    assert.ok(text(tree).includes('No se pudo obtener tu ubicación'));
    assert.ok(!text(tree).includes('Device location unavailable'));
    await harness.act(async () => press(tree, 'Origen'));
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Plaza'));
    await settle(harness);
    await harness.act(async () => press(tree, `${fixturePlaces[0]!.name}, ${fixturePlaces[0]!.address}`));
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.origin.id, fixturePlaces[0]!.id);
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('matching thresholds and 15-minute terminal limit use an injected clock, not real waiting', async () => {
  const time = manualClock();
  const fixture = createPassengerFixtureGateway(time.clock);
  const trip = await fixture.gateway.request(quote, 'policy');
  const phase = async () => (await fixture.gateway.fetch(trip.id)).phase;
  time.advance(59_999); assert.equal(await phase(), 'searching');
  time.advance(1); assert.equal(await phase(), 'expanding');
  time.advance(59_999); assert.equal(await phase(), 'expanding');
  time.advance(1); assert.equal(await phase(), 'prolonged');
  time.advance(matchingPolicy.limitMs - 120_001); assert.equal(await phase(), 'prolonged');
  time.advance(1); assert.equal(await phase(), 'expired');
  fixture.controls.advance('assigned'); assert.equal(await phase(), 'expired');
  assert.deepEqual((await fixture.gateway.fetch(trip.id)).quote, quote);
  fixture.controls.dispose();
});

test('alternatives appear at 120 seconds, search continues, and shell/map never remount', async () => {
  const time = manualClock();
  const fixture = createPassengerFixtureGateway(time.clock);
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    await reachMatching(harness, tree);
    for (const elapsed of [60_000, 59_999]) {
      await harness.act(async () => time.advance(elapsed)); await settle(harness);
      assert.ok(!text(tree).includes('Programar'));
      assert.ok(!text(tree).includes('Seguir buscando'));
    }
    assert.ok(text(tree).includes('Aún no hay un conductor asignado.'));
    await harness.act(async () => time.advance(1)); await settle(harness);
    for (const label of ['Aún buscamos un conductor', 'Editar', 'Programar', 'Cancelar']) assert.ok(text(tree).includes(label));
    assert.ok(!text(tree).includes('Seguir buscando'));
    await harness.act(async () => time.advance(60_000)); await settle(harness);
    assert.ok(text(tree).includes('Aún buscamos un conductor'));
    await harness.act(async () => fixture.controls.advance('assigned')); await settle(harness);
    assert.ok(text(tree).includes('Tu conductor va en camino'));
    assert.ok(text(tree).includes('4826'));
    assert.ok(text(tree).includes('ABC-123'));
    assert.equal(tree.root.findAll(n => n.props.accessibilityLabel === 'Imagen del vehículo no disponible').length, 1);
    for (const label of ['Llamar', 'Seguridad']) {
      assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === label).length, 0);
    }
    assert.equal(harness.mounted.map, 1); assert.equal(harness.mounted.sheet, 1);
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('matching without a scheduling boundary keeps cancellation available and never promises a booking', async () => {
  const time = manualClock(); const fixture = createPassengerFixtureGateway(time.clock);
  const harness = createHarness({ schedule: undefined }); const tree = await harness.render(fixture.gateway);
  try {
    await reachMatching(harness, tree);
    assert.ok(text(tree).includes('Buscamos conductores disponibles.'));
    await harness.act(async () => time.advance(120_000)); await settle(harness);
    assert.ok(!text(tree).includes('Programar'));
    assert.ok(text(tree).includes('15 minutos'));
    await harness.act(async () => press(tree, 'Cancelar')); await settle(harness);
    assert.ok(text(tree).includes('Viaje cancelado'));
    assert.equal(harness.mounted.map, 1); assert.equal(harness.mounted.sheet, 1);
  } finally { await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose(); }
});

test('editing waits for authoritative cancellation, preserves draft and submits a fresh request', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const cancellation = deferred<void>();
  let oldId = '';
  const gateway: PassengerGateway = { ...fixture.gateway, execute: async (command) => {
    oldId = command.tripId; await cancellation.promise; return fixture.gateway.execute(command);
  } };
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(gateway);
  try {
    await reachMatching(harness, tree);
    await harness.act(async () => fixture.controls.advance('prolonged')); await settle(harness);
    await harness.act(async () => press(tree, 'Editar'));
    assert.equal((await fixture.gateway.fetch(oldId)).phase, 'prolonged');
    assert.ok(text(tree).includes('Aún buscamos un conductor'));
    assert.equal(nativeNodes(tree, 'TextInput').length, 0);
    await harness.act(async () => cancellation.resolve()); await settle(harness);
    assert.equal((await fixture.gateway.fetch(oldId)).phase, 'cancelled');
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.origin.id, quote.origin.id);
    await harness.act(async () => press(tree, 'Confirmar ubicaciones')); await settle(harness);
    await harness.act(async () => press(tree, 'Solicitar viaje')); await settle(harness);
    const trips = harness.client.getQueryCache().findAll({ queryKey: ['trip'] });
    assert.ok(trips.some((item: { state: { data?: PassengerTrip } }) => item.state.data?.phase === 'searching' && item.state.data.id !== oldId));
    assert.equal(harness.mounted.map, 1);
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('schedule cancels immediate search before handing the complete draft to its boundary', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  fixture.controls.setStop(true);
  let delivered: RideQuote | undefined;
  let cancellationId = '';
  const gateway: PassengerGateway = { ...fixture.gateway, execute: async (command) => {
    cancellationId = command.tripId; return fixture.gateway.execute(command);
  } };
  const harness = createHarness({ schedule: (draft: RideQuote) => { delivered = draft; } });
  const tree: ReactTestRenderer = await harness.render(gateway);
  try {
    await reachMatching(harness, tree);
    await harness.act(async () => fixture.controls.advance('prolonged')); await settle(harness);
    await harness.act(async () => press(tree, 'Programar')); await settle(harness);
    const stopped = await fixture.gateway.fetch(cancellationId);
    assert.equal(stopped.phase, 'cancelled');
    assert.deepEqual(delivered, stopped.quote); assert.equal(delivered!.stops.length, 1);
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('assignment winning an edit cancellation prevents editing the assigned trip', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const cancellation = deferred<void>();
  const gateway: PassengerGateway = { ...fixture.gateway, execute: async (command) => {
    await cancellation.promise; return fixture.gateway.execute(command);
  } };
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(gateway);
  try {
    await reachMatching(harness, tree);
    await harness.act(async () => fixture.controls.advance('prolonged')); await settle(harness);
    await harness.act(async () => press(tree, 'Editar'));
    await harness.act(async () => fixture.controls.advance('assigned')); await settle(harness);
    await harness.act(async () => cancellation.resolve()); await settle(harness);
    assert.ok(text(tree).includes('Tu conductor va en camino'));
    assert.ok(!text(tree).includes('Confirmar ubicaciones'));
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('a failed edit cancellation leaves the request searching and the draft closed', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    await reachMatching(harness, tree);
    await harness.act(async () => fixture.controls.advance('prolonged')); await settle(harness);
    fixture.controls.failNext();
    await harness.act(async () => press(tree, 'Editar')); await settle(harness);
    assert.ok(text(tree).includes('Aún buscamos un conductor'));
    assert.ok(!text(tree).includes('Confirmar ubicaciones'));
    assert.equal(nativeNodes(tree, 'TextInput').length, 0);
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('expiry stops the pulse and reuses location review with the complete draft on the same shell', async () => {
  const time = manualClock();
  const fixture = createPassengerFixtureGateway(time.clock);
  fixture.controls.setStop(true);
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    await reachMatching(harness, tree);
    await harness.act(async () => time.advance(matchingPolicy.limitMs)); await settle(harness);
    assert.ok(!text(tree).includes('Buscando un conductor'));
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
    await harness.act(async () => press(tree, 'Confirmar ubicaciones')); await settle(harness);
    assert.ok(text(tree).includes(fixturePlaces[3]!.name));
    assert.equal(harness.mounted.map, 1); assert.equal(harness.mounted.sheet, 1);
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('keyboard dismissal blurs on background, map touch and drag while first result tap still selects', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    await settle(harness);
    await harness.act(async () => press(tree, '¿A dónde vamos?')); await settle(harness);
    const input = nativeNode(tree, 'TextInput');
    let inputTouchStopped = false;
    input.props.onTouchStart({ stopPropagation: () => { inputTouchStopped = true; } });
    assert.ok(inputTouchStopped); assert.ok(harness.mounted.inputFocused);
    await harness.act(async () => nativeNode(tree, 'ScrollView').props.onTouchStart());
    assert.ok(!harness.mounted.inputFocused);
    const before = harness.mounted.keyboardDismiss;
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onTouchStart());
    await harness.act(async () => nativeNode(tree, 'ScrollView').props.onScrollBeginDrag());
    assert.equal(harness.mounted.keyboardDismiss, before + 2);
    assert.ok(harness.mounted.blur >= 3);
    assert.equal(nativeNode(tree, 'ScrollView').props.keyboardShouldPersistTaps, 'always');
    await harness.act(async () => input.props.onChangeText('Parque')); await settle(harness);
    await harness.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(harness);
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
    assert.equal(nativeNodes(tree, 'TextInput').length, 0);
  } finally {
    await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose();
  }
});

test('rendered passenger flow preserves the actual shell/map instance across matching, assignment, offline and reassignment', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    await settle(harness);
    const mapViewport = tree.root.findAll((node) => String(node.type) === 'View'
      && typeof node.props.onLayout === 'function' && node.props.style?.flex === 1)[0];
    assert.ok(mapViewport);
    await harness.act(async () => mapViewport.props.onLayout({ nativeEvent: { layout: { height: 1000 } } }));
    const assertSingleSheetSnap = () => {
      const sheet = tree.root.findAll((node) => String(node.type) === 'SheetBoundary')[0];
      assert.ok(sheet);
      const interaction = sheet.props.interaction;
      assert.deepEqual(interaction.allowedOffsets, [interaction.targetOffset]);
      assert.equal(tree.root.findAll((node) => node.props.accessibilityRole === 'adjustable').length, 0);
    };
    assert.equal(nativeNode(tree, 'SheetBoundary').props.interaction.allowedOffsets.length, 2);
    assert.ok(text(tree).includes('¿A dónde vamos?'));
    const lockup = tree.root.findByProps({ testID: 'passenger-top-chrome' }).findAll((node) => String(node.type) === 'Image' &&
      String(node.props.source).endsWith('vima_header_lockup_final.png'));
    assert.equal(lockup.length, 0);
    assert.ok(tree.root.findAllByType('Pressable' as never).some(node => node.props.accessibilityLabel === 'Cambiar a modo oscuro'));
    assert.ok(!text(tree).includes('Vima'));
    for (const label of ['Casa', 'Trabajo', 'Favoritos']) {
      assert.ok(tree.root.findAllByType('Pressable' as never).some(node => node.props.accessibilityLabel === label));
    }
    assert.ok(!text(tree).includes('Datos de prueba'));
    await harness.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`));
    await settle(harness);
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
    assert.ok(!text(tree).includes('Solicitar viaje'));
    await harness.act(async () => press(tree, 'Confirmar ubicaciones'));
    await settle(harness);
    assert.ok(text(tree).includes('Confirma tu viaje'));
    assertSingleSheetSnap();
    assert.ok(text(tree).includes('Duración'));
    assert.ok(text(tree).includes('Distancia'));
    assert.ok(text(tree).includes('Precio estimado'));
    await harness.act(async () => press(tree, 'Solicitar viaje'));
    await settle(harness);
    assert.ok(text(tree).includes('Buscando un conductor'));
    assertSingleSheetSnap();
    assert.ok(text(tree).includes('Buscamos conductores disponibles.'));
    await harness.act(async () => fixture.controls.advance('prolonged'));
    await settle(harness);
    assert.ok(!text(tree).includes('Seguir buscando'));
    assert.ok(text(tree).includes('Editar'));
    await harness.act(async () => fixture.controls.advance('assigned'));
    await settle(harness);
    assert.ok(text(tree).includes('Tu conductor va en camino'));
    assert.ok(text(tree).includes('4826'));
    assert.equal(harness.mounted.haptics.filter((event: string) => event === 'driverFound').length, 1);
    await harness.act(async () => fixture.controls.setConnection('offline'));
    await settle(harness);
    assert.ok(text(tree).includes('4826'));
    assert.ok(text(tree).includes('Sin conexión'));
    await harness.act(async () => fixture.controls.driverCancels());
    await settle(harness);
    assert.ok(text(tree).includes('4826')); // Keep last known context until reconnect/refetch.
    await harness.act(async () => fixture.controls.setConnection('online'));
    await settle(harness);
    assert.ok(text(tree).includes('Buscando un conductor'));
    assert.equal(harness.mounted.map, 1);
    assert.equal(harness.mounted.unmountedMap, 0);
    assert.equal(harness.mounted.sheet, 1);
    assert.ok(!text(tree).includes('Iniciar viaje'));
    assert.ok(!text(tree).includes('Aceptar conductor'));
  } finally {
    await harness.act(async () => tree.unmount());
    harness.client.clear(); fixture.controls.dispose();
  }
});

test('compact map layers start off and persist user toggles locally', async () => {
  const previous = process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY;
  process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY = 'display-test-only';
  const fixture = createPassengerFixtureGateway(clock);
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    await settle(harness);
    const viewport = tree.root.findAll((node) => String(node.type) === 'View' &&
      typeof node.props.onLayout === 'function' && node.props.style?.flex === 1)[0]!;
    await harness.act(async () => viewport.props.onLayout({ nativeEvent: { layout: { height: 1000 } } }));
    await harness.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await harness.act(async () => press(tree, 'Capas del mapa'));
    const toggle = (label: string) => tree.root.findAll((node) => node.props.accessibilityRole === 'switch' &&
      node.props.accessibilityLabel === label)[0]!;
    assert.equal(toggle('Tráfico').props.accessibilityState.checked, false);
    assert.equal(toggle('Incidentes').props.accessibilityState.checked, false);
    await harness.act(async () => press(tree, 'Tráfico'));
    assert.equal(toggle('Tráfico').props.accessibilityState.checked, true);
    assert.deepEqual(JSON.parse(harness.kv.get('vima.map-layers.v1')), { traffic: true, incidents: false });
    await harness.act(async () => press(tree, 'Incidentes'));
    assert.deepEqual(JSON.parse(harness.kv.get('vima.map-layers.v1')), { traffic: true, incidents: true });
  } finally {
    await harness.act(async () => tree.unmount());
    harness.client.clear(); fixture.controls.dispose();
    if (previous === undefined) delete process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY;
    else process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY = previous;
  }
});

test('missing location requires an explicit valid origin; recoverable request failure preserves quote and destinations', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  fixture.controls.setLocationAvailable(false);
  const harness = createHarness();
  const tree: ReactTestRenderer = await harness.render(fixture.gateway);
  try {
    await settle(harness);
    await harness.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`));
    await settle(harness);
    assert.ok(!text(tree).includes('Confirma tu viaje'));
    await harness.act(async () => press(tree, 'Origen'));
    await harness.act(async () => nativeNode(tree, 'TextInput').props.onChangeText('Plaza'));
    await settle(harness);
    await harness.act(async () => press(tree, `${fixturePlaces[0]!.name}, ${fixturePlaces[0]!.address}`));
    await settle(harness);
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
    await harness.act(async () => press(tree, 'Confirmar ubicaciones'));
    await settle(harness);
    assert.ok(text(tree).includes('Confirma tu viaje'));
    fixture.controls.failNext();
    await harness.act(async () => press(tree, 'Solicitar viaje'));
    await settle(harness);
    assert.ok(text(tree).includes('No pudimos completar la acción. Reintenta.'));
    assert.equal(text(tree).includes('Error recuperable'), false);
    assert.ok(text(tree).includes(fixturePlaces[1]!.name));
    assert.ok(text(tree).includes('Confirma tu viaje'));
    await harness.act(async () => press(tree, 'Solicitar viaje'));
    await settle(harness);
    assert.ok(text(tree).includes('Buscando un conductor'));
    assert.equal(harness.mounted.map, 1);
  } finally {
    await harness.act(async () => tree.unmount());
    harness.client.clear(); fixture.controls.dispose();
  }
});

test('header and Android back return drafts home without unmounting the shell or cancelling active rides', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const h = createHarness(); const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(h);
    for (const confirmed of [false, true]) {
      await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`));
      await settle(h);
      if (confirmed) await h.act(async () => press(tree, 'Confirmar ubicaciones'));
      await h.act(async () => confirmed ? assert.equal(h.back(), true) : press(tree, 'Volver'));
      assert.ok(text(tree).includes('¿A dónde vamos?'));
      assert.ok(tree.root.findByProps({ accessibilityLabel: 'Expandir destinos' }));
      assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
      assert.equal(h.mounted.map, 1);
    }
    await h.act(async () => press(tree, '¿A dónde vamos?'));
    await h.act(async () => assert.equal(h.back(), true));
    assert.equal(nativeNodes(tree, 'TextInput').length, 0);
    await reachMatching(h, tree);
    await h.act(async () => assert.equal(h.back(), true));
    assert.ok(text(tree).includes('Buscando un conductor'));
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
  assert.equal(h.back(), undefined);
});

test('incident detail closes by outside tap, close button and Android back, including sparse data', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const h = createHarness(); const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(h);
    const layout = tree.root.findAllByType('View' as never).find(node => node.props.onLayout && node.props.style?.flex === 1)!;
    await h.act(async () => layout.props.onLayout({ nativeEvent: { layout: { width: 390, height: 700 } } }));
    for (const close of ['button', 'outside', 'back']) {
      await h.act(async () => nativeNode(tree, 'PassengerMapContent').props.onIncidentSelect({ category: 'Obras', description: 'Obras en la vía', severity: 'Tráfico lento' }));
      assert.ok(text(tree).includes('Obras en la vía'));
      await h.act(async () => {
        if (close === 'button') press(tree, 'Cerrar detalle del incidente');
        else if (close === 'back') h.back();
        else nativeNode(tree, 'NativeMapBoundary').props.onPress({ nativeEvent: { lngLat: [-99, 19] } });
      });
      assert.ok(!text(tree).includes('Obras en la vía'));
    }
    await h.act(async () => nativeNode(tree, 'PassengerMapContent').props.onIncidentSelect({}));
    assert.ok(text(tree).includes('Incidente'));
    await h.act(async () => press(tree, 'Cerrar detalle del incidente'));
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('recenter acknowledges only the native completion at the requested coordinate', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(h);
    const layout = tree.root.findAllByType('View' as never).find(node => node.props.onLayout && node.props.style?.flex === 1)!;
    await h.act(async () => layout.props.onLayout({ nativeEvent: { layout: { width: 390, height: 700 } } }));
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    h.projection.point = [190, 680];
    await h.act(async () => { await new Promise(resolve => setTimeout(resolve, 180)); });
    await h.act(async () => press(tree, 'Tu ubicación'));
    assert.ok(!text(tree).includes('Ubicación centrada'));
    assert.equal(tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Tu ubicación')!
      .props.accessibilityState.busy, true);
    const coordinate = nativeNode(tree, 'PassengerMapContent').props.recenter.coordinate;
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.recenter.zoom, 16);
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onRegionDidChange({ nativeEvent: { center: [0, 0], userInteraction: false } }));
    assert.ok(!text(tree).includes('Ubicación centrada'));
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onRegionDidChange({ nativeEvent: { center: coordinate, userInteraction: false } }));
    assert.ok(text(tree).includes('Ubicación centrada'));
    assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === 'Tu ubicación').length, 1);
    assert.equal(text(tree).split('Ubicación centrada').length - 1, 1);
    await h.act(async () => { await new Promise(resolve => setTimeout(resolve, 1100)); });
    assert.ok(!text(tree).includes('Ubicación centrada'));
    await h.act(async () => press(tree, 'Tu ubicación'));
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onRegionDidChange({ nativeEvent: { center: coordinate, userInteraction: false } }));
    assert.equal(text(tree).split('Ubicación centrada').length - 1, 1);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('explicit location confirmation still emits a full route fit after its actual sheet is measured', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(h);
    const layout = tree.root.findAllByType('View' as never).find(node => node.props.onLayout && node.props.style?.flex === 1)!;
    await h.act(async () => layout.props.onLayout({ nativeEvent: { layout: { width: 390, height: 700 } } }));
    await h.act(async () => press(tree, '¿A dónde vamos?'));
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.fitRoute, undefined);
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`));
    await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.fitRoute, undefined);
    await h.act(async () => press(tree, 'Confirmar ubicaciones'));
    await settle(h);
    // Hiding the nav changes the measured surface height; wait for that layout before fitting.
    await h.act(async () => layout.props.onLayout({ nativeEvent: { layout: { width: 390, height: 772 } } }));
    const measured = (testID: string) => tree.root.find(n => typeof n.type === 'string' && n.props.testID === testID);
    const measure = async () => {
      await h.act(async () => {
        measured('passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height: 280 } } });
        measured('passenger-sheet-header').props.onLayout({ nativeEvent: { layout: { height: 28 } } });
      });
      const interaction = nativeNode(tree, 'SheetBoundary').props.interaction;
      await h.act(async () => measured('passenger-sheet-viewport').props.onLayout({ nativeEvent: {
        layout: { height: interaction.height - interaction.targetOffset - 28 } } }));
      // Layout size alone no longer claims the sheet's translate has finished.
      await h.act(async () => nativeNode(tree, 'SheetBoundary').props.onVisibleHeightChange(
        interaction.height - interaction.targetOffset));
    };
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await measure();
    const fit = nativeNode(tree, 'PassengerMapContent').props.fitRoute;
    assert.ok(fit);
    assert.equal(fit.coordinates[0][0], fixturePlaces[0]!.coordinate[0]);
    assert.equal(fit.coordinates.at(-1)[0], fixturePlaces[1]!.coordinate[0]);
    assert.ok(fit.coordinates.length >= 3);
    const sequence = fit.sequence;
    await measure();
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.fitRoute.sequence, sequence);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

// Quote fixtures stay inside tests and never enter the mobile production dependency graph.
test('ambiguous live create retries the original quote/id after refresh and cannot abandon the unconfirmed request', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const { priceTrip } = await import('../gateway/pricing/engine.ts');
  const { syntheticPricing, syntheticRoute } = await import('./support/pricing-fixture.ts');
  let quotes = 0; const attempts: { quote: string; id: string }[] = [];
  const gateway: PassengerGateway = { ...fixture.gateway, source: 'server', paymentReady: true, tripRequestAvailable: true,
    quote: async draft => {
      const now = Date.now(); const id = `server-${++quotes}`;
      return { ...fixtureQuote(draft), id, pricing: { status: 'priced', quote: { ...draft, id, createdAt: now, expiresAt: now + 300000,
        route: syntheticRoute, configVersion: 'SYNTHETIC_PRICING_TEST_ONLY', profile: 'URBANO', distanceMeters: syntheticRoute.distanceMeters,
        ...priceTrip({ config: syntheticPricing(), profile: 'URBANO', routeMetrics: syntheticRoute }) } } };
    }, request: async (snapshot, id) => {
      attempts.push({ quote: snapshot.id, id });
      const result = await fixture.gateway.request(snapshot, id);
      if (attempts.length === 1) throw new Error('Lost create response');
      return result;
    } };
  const h = createHarness(); const tree: ReactTestRenderer = await h.render(gateway);
  try {
    await reachMatching(h, tree);
    assert.equal(attempts.length, 1); assert.ok(text(tree).includes('No pudimos completar la acción. Reintenta.'));
    assert.equal(text(tree).includes('Lost create response'), false);
    await h.act(async () => { h.back(); });
    assert.ok(text(tree).includes('Solicitar viaje'));
    await h.act(async () => { await h.client.invalidateQueries({ queryKey: ['passenger', gateway.scope, 'quote'] }); });
    await settle(h); assert.equal(quotes, 2);
    await h.act(async () => press(tree, 'No pudimos completar la acción. Reintenta.')); await settle(h);
    assert.equal(attempts.length, 2); assert.deepEqual(attempts[0], attempts[1]);
    assert.ok(text(tree).includes('Buscando un conductor'));
  } finally { await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('live quote UI keeps valid snapshots across reconnect and requires a new review after expiry', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  let calls = 0; const operations: string[] = [];
  const gateway: PassengerGateway = { ...fixture.gateway, source: 'server', paymentReady: false, tripRequestAvailable: false,
    quote: async (draft, _signal, operationId) => {
      calls++; operations.push(operationId!);
      const { priceTrip } = await import('../gateway/pricing/engine.ts');
      const { syntheticPricing, syntheticRoute } = await import('./support/pricing-fixture.ts');
      const priced = priceTrip({ config: syntheticPricing(), profile: 'URBANO', routeMetrics: syntheticRoute });
      const now = Date.now();
      return { ...fixtureQuote(draft), price: undefined, paymentMethod: undefined, id: `server-${calls}`,
        pricing: { status: 'priced', quote: { ...draft, id: `server-${calls}`, createdAt: now, expiresAt: now + (calls === 1 ? 800 : 300000),
          route: syntheticRoute, configVersion: 'SYNTHETIC_PRICING_TEST_ONLY', profile: 'URBANO', distanceMeters: syntheticRoute.distanceMeters, ...priced } } };
    } };
  const h = createHarness(); const tree: ReactTestRenderer = await h.render(gateway);
  try {
    await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(h);
    await h.act(async () => press(tree, 'Confirmar ubicaciones')); await settle(h);
    assert.ok(text(tree).includes('6.66'));
    const submit = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Solicitar viaje')!;
    assert.equal(submit.props.disabled, true);
    await h.act(async () => fixture.controls.setConnection('offline'));
    await h.act(async () => fixture.controls.setConnection('online')); await settle(h);
    assert.equal(calls, 1);
    await h.act(async () => { await new Promise(resolve => setTimeout(resolve, 850)); }); await settle(h);
    assert.equal(calls, 2); assert.notEqual(operations[0], operations[1]);
    assert.ok(text(tree).includes('La cotización venció'));
    assert.ok(text(tree).includes('Confirmar ubicaciones'));
    await h.act(async () => press(tree, 'Confirmar ubicaciones')); assert.ok(!text(tree).includes('La cotización venció'));
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('map control press feedback and layer switches use approved timing and obey Reduced Motion', async context => {
  const previous = process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY;
  process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY = 'display-test-only';
  context.after(() => { if (previous === undefined) delete process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY;
    else process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY = previous; });
  for (const reduced of [false, true]) {
    const fixture = createPassengerFixtureGateway(clock); const h = createHarness({}, { reduced });
    const tree: ReactTestRenderer = await h.render(fixture.gateway);
    try {
      await settle(h);
      const layout = tree.root.findAllByType('View' as never).find(node => node.props.onLayout && node.props.style?.flex === 1)!;
      await h.act(async () => layout.props.onLayout({ nativeEvent: { layout: { width: 390, height: 700 } } }));
      await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
      const button = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Capas del mapa')!;
      const paint = (node: ReactTestInstance, pressed: boolean) => Object.assign({}, ...node.props.style({ pressed }).filter(Boolean));
      assert.equal(paint(button, false).backgroundColor, '#FFFFFF');
      assert.equal(paint(button, true).backgroundColor, '#F7F8F7');
      assert.equal(paint(button, false).width, 44);
      const before = h.animations.length;
      await h.act(async () => button.props.onPressIn());
      assert.equal(h.animations.length > before, !reduced);
      if (!reduced) assert.equal(h.animations.at(-1).duration, 110);
      await h.act(async () => button.props.onPressOut());
      await h.act(async () => press(tree, 'Capas del mapa'));
      assert.equal(tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Capas del mapa')!
        .props.accessibilityState.expanded, true);
      const layersButton = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Capas del mapa')!;
      assert.equal(paint(layersButton, false).backgroundColor, '#FFFFFF');
      assert.equal(paint(layersButton, false).borderColor, '#6456A8');
      assert.equal(paint(layersButton, true).backgroundColor, '#F7F8F7');
      assert.ok(text(tree).includes('Tráfico')); assert.ok(text(tree).includes('Incidentes'));
      assert.ok(!text(tree).includes('Siniestros'));
    } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
  }
});

test('the persistent recenter button highlights an offscreen location without commanding the camera', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  const recenter = () => tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Tu ubicación')!;
  const highlighted = () => Object.assign({}, ...recenter().props.style({ pressed: false }).filter(Boolean)).borderColor === '#206CAB';
  const settleProjection = () => h.act(async () => { await new Promise(resolve => setTimeout(resolve, 180)); });
  const region = () => nativeNode(tree, 'NativeMapBoundary').props.onRegionDidChange({ nativeEvent: { center: [0, 0], userInteraction: true } });
  try {
    await settle(h);
    const layout = tree.root.findAllByType('View' as never).find(n => n.props.onLayout && n.props.style?.flex === 1)!;
    await h.act(async () => layout.props.onLayout({ nativeEvent: { layout: { width: 390, height: 700 } } }));
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await settleProjection(); assert.equal(highlighted(), false);
    h.projection.point = [195, 535]; // Covered by the compact Home card, revealed by the smaller reported height below.
    await h.act(async () => region()); await settleProjection();
    assert.equal(highlighted(), true);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.recenter, undefined);
    await h.act(async () => nativeNode(tree, 'SheetBoundary').props.onVisibleHeightChange(100));
    await settleProjection(); assert.equal(highlighted(), false);
    await h.act(async () => nativeNode(tree, 'SheetBoundary').props.onVisibleHeightChange(400));
    await settleProjection(); assert.equal(highlighted(), true);
    h.projection.point = [195, 120];
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onRegionWillChange());
    await settleProjection(); assert.equal(highlighted(), true); // Do not chatter mid-gesture.
    await h.act(async () => region()); await settleProjection(); assert.equal(highlighted(), false);
    let finish: (point: number[]) => void = () => {};
    h.projection.project = () => new Promise(resolve => { finish = resolve; });
    await h.act(async () => region()); await settleProjection();
    await h.act(async () => nativeNode(tree, 'NativeMapBoundary').props.onRegionWillChange());
    await h.act(async () => finish([195, 680]));
    assert.equal(highlighted(), false); // Ignore an obsolete native reply.
    assert.equal(h.mounted.map, 1);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('bottom Inicio exists only in Home, and internal back returns there from selection/search', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(h);
    await h.act(async () => press(tree, 'Origen'));
    assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === 'Inicio').length, 0);
    await h.act(async () => h.back()); await settle(h);
    assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === 'Inicio').length, 0);
    await h.act(async () => press(tree, 'Volver')); await settle(h);
    await h.act(async () => press(tree, 'Inicio')); await settle(h);
    assert.ok(text(tree).includes('¿A dónde vamos?'));
    assert.equal(tree.root.findAllByType('TextInput' as never).length, 0);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
    assert.equal(tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Inicio')!.props.accessibilityState.selected, true);
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(h);
    await h.act(async () => press(tree, 'Confirmar ubicaciones')); await settle(h);
    await h.act(async () => press(tree, 'Solicitar viaje')); await settle(h);
    assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === 'Inicio').length, 0);
    assert.equal(h.mounted.map, 1);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('Home previews a destination and keeps full details, saved slots and direct selection', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  let slots: { home: Place | null; work: Place | null } = { home: null, work: null };
  let searches = 0;
  const recent = [{ ...fixturePlaces[1]!, image: { source: 'vima' as const, assetId: 'recent-one', version: 1 } },
    ...fixturePlaces.slice(2), { ...fixturePlaces[1]!, id: 'fourth', name: 'Cuarto reciente' }];
  const gateway: PassengerGateway = { ...fixture.gateway,
    recentPlaces: async () => recent,
    resolvePlaceMedia: createPlaceMediaResolver('https://vima.example'),
    savedSlots: async () => slots,
    saveSavedSlot: async (slot, place) => { slots = { ...slots, [slot]: place }; },
    removeSavedSlot: async slot => { slots = { ...slots, [slot]: null }; },
    findPlaces: async (query, signal) => { searches++; return fixture.gateway.findPlaces(query, signal); },
  };
  const tree: ReactTestRenderer = await h.render(gateway);
  try {
    await settle(h);
    await h.act(async () => tree.root.findByProps({ testID: 'passenger-map-surface' }).props.onLayout({ nativeEvent: { layout: { height: 1000, width: 390 } } }));
    assert.ok(!text(tree).includes('Lugares guardados'));
    assert.ok(!text(tree).includes('Destinos recientes'));
    assert.equal(text(tree).includes('Frecuentes'), false);
    assert.equal(text(tree).includes('Cuarto reciente'), false);
    assert.equal(tree.root.findAllByType('ExpoImage' as never).length, 0);
    assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === 'Favoritos').length, 1);
    const all = tree.root.findAllByType('Pressable' as never).filter(n =>
      n.findAll(c => String(c.type) === 'Text' && c.props.children === 'Ver todos').length > 0);
    assert.equal(all.length, 1);
    await h.act(async () => all[0]!.props.onPress()); await settle(h);
    assert.ok(text(tree).includes('Cuarto reciente'));
    assert.equal(tree.root.findAllByType('ExpoImage' as never).length, 1);
    await h.act(async () => h.back()); await settle(h);
    await h.act(async () => press(tree, `${recent[0]!.name}, ${recent[0]!.address}`)); await settle(h);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination.id, recent[0]!.id);
    assert.equal(searches, 0);
    await h.act(async () => h.back()); await settle(h);
    assert.ok(tree.root.findAllByType('Pressable' as never).some(n => n.props.accessibilityLabel === 'Casa'));
    await h.act(async () => press(tree, 'Casa')); await settle(h);
    assert.equal(searches, 0); // Opening the slot picker never searches for the word "Casa".
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(h);
    assert.equal(slots.home?.id, fixturePlaces[1]!.id);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
    assert.ok(tree.root.findAllByType('Pressable' as never).some(n => n.props.accessibilityLabel === 'Casa'));
    await h.act(async () => press(tree, 'Casa')); await settle(h);
    assert.equal(searches, 0);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination.id, fixturePlaces[1]!.id);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('Profile opens the existing saved places manager without setting a trip destination', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const h = createHarness();
  let handled = 0;
  const tree: ReactTestRenderer = await h.render(fixture.gateway, {
    onOpenSavedPlacesHandled: () => { handled++; },
  });
  try {
    await settle(h);
    assert.equal(handled, 1);
    assert.ok(text(tree).includes('Agregar favorito'));
    assert.ok(text(tree).includes('Casa'));
    assert.ok(text(tree).includes('Trabajo'));
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
    await h.act(async () => press(tree, 'Volver'));
    assert.ok(text(tree).includes('¿A dónde vamos?'));
    assert.equal(handled, 1);
  } finally {
    await h.act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose();
  }
});

test('Casa and Trabajo reuse current location and reverse address through the existing saved-slot path', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const h = createHarness();
  let slots: { home: Place | null; work: Place | null } = { home: null, work: null };
  let reverseCalls = 0;
  const gateway: PassengerGateway = { ...fixture.gateway,
    savedSlots: async () => slots,
    saveSavedSlot: async (slot, place) => { slots = { ...slots, [slot]: place }; },
    reversePlace: async coordinate => { reverseCalls++; return { ...fixturePlaces[1]!, coordinate }; },
  };
  const tree: ReactTestRenderer = await h.render(gateway);
  try {
    await settle(h);
    await h.act(async () => press(tree, 'Casa')); await settle(h);
    await h.act(async () => press(tree, 'Usar mi ubicación actual')); await settle(h);
    assert.equal(slots.home?.id, fixturePlaces[0]!.id);
    assert.equal(reverseCalls, 0); // Located place already carries an address.
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
    await h.act(async () => press(tree, 'Trabajo')); await settle(h);
    assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === 'Usar mi ubicación actual').length, 1);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }

  const unresolved = createPassengerFixtureGateway(clock, { locate: async () => ({ ...fixturePlaces[0]!, address: '' }) });
  const second = await h.render({ ...gateway, scope: `${gateway.scope}-reverse`, locate: unresolved.gateway.locate });
  try {
    await settle(h);
    await h.act(async () => press(second, 'Trabajo')); await settle(h);
    await h.act(async () => press(second, 'Usar mi ubicación actual')); await settle(h);
    assert.equal(reverseCalls, 1);
    assert.equal(slots.work?.address, fixturePlaces[1]!.address);
    assert.deepEqual(slots.work?.coordinate, fixturePlaces[0]!.coordinate);
  } finally { await h.act(async () => second.unmount()); unresolved.controls.dispose(); }
});

test('saved-slot current-location action stays disabled when location is unavailable and search remains usable', async () => {
  const fixture = createPassengerFixtureGateway(clock, { locate: async () => null });
  const h = createHarness();
  let saved = false;
  const tree: ReactTestRenderer = await h.render({ ...fixture.gateway,
    savedSlots: async () => ({ home: null, work: null }), saveSavedSlot: async () => { saved = true; },
  });
  try {
    await settle(h);
    await h.act(async () => press(tree, 'Casa')); await settle(h);
    const current = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Usar mi ubicación actual')!;
    assert.ok(current.props.disabled);
    assert.ok(text(tree).includes('Ubicación no disponible'));
    assert.equal(saved, false);
    assert.equal(nativeNode(tree, 'TextInput').props.placeholder, 'Buscar un lugar o dirección');
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('saved-place management changes and deletes slots, manages real favorites, and back returns Home', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  let slots: { home: Place | null; work: Place | null } = { home: fixturePlaces[1]!, work: null };
  const readHome = () => slots.home;
  let favorites: Place[] = [];
  const gateway: PassengerGateway = { ...fixture.gateway,
    savedSlots: async () => slots,
    saveSavedSlot: async (slot, place) => { slots = { ...slots, [slot]: place }; },
    removeSavedSlot: async slot => { slots = { ...slots, [slot]: null }; },
    favoritePlaces: async () => favorites,
    saveFavorite: async (place,replaceId) => { favorites = [place, ...favorites.filter(p=>(p.canonicalId??p.id)!==replaceId)]; },
    removeFavorite: async id => { favorites = favorites.filter(place => (place.canonicalId ?? place.id) !== id); },
  };
  const tree: ReactTestRenderer = await h.render(gateway);
  try {
    await settle(h);
    await h.act(async () => press(tree, 'Favoritos')); await settle(h);
    assert.ok(text(tree).includes('Agregar favorito'));
    await h.act(async () => press(tree, 'Agregar favorito')); await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[2]!.name}, ${fixturePlaces[2]!.address}`)); await settle(h);
    assert.equal(favorites[0]?.id, fixturePlaces[2]!.id);
    assert.equal(nativeNode(tree, 'PassengerMapContent').props.destination, null);
    await h.act(async()=>press(tree,'Cambiar ubicación')); await settle(h);
    await h.act(async()=>press(tree,fixturePlaces[1]!.name+', '+fixturePlaces[1]!.address)); await settle(h);
    assert.deepEqual(favorites.map(p=>p.id),[fixturePlaces[1]!.id]);
    await h.act(async () => press(tree, 'Eliminar '+fixturePlaces[1]!.name)); await settle(h);
    assert.deepEqual(favorites, []);
    await h.act(async () => h.back()); await settle(h);
    await h.act(async () => press(tree, 'Favoritos')); await settle(h);
    assert.ok(text(tree).includes('Lugares guardados'));
    assert.ok(text(tree).includes('Configurar'));
    await h.act(async () => press(tree, 'Eliminar')); await settle(h);
    assert.equal(slots.home, null);
    await h.act(async () => press(tree, 'Configurar')); await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`)); await settle(h);
    assert.equal(readHome()?.id, fixturePlaces[1]!.id);
    await h.act(async () => press(tree, 'Cambiar')); await settle(h);
    await h.act(async () => press(tree, `${fixturePlaces[2]!.name}, ${fixturePlaces[2]!.address}`)); await settle(h);
    assert.equal(readHome()?.id, fixturePlaces[2]!.id);
    await h.act(async () => press(tree, 'Volver')); await settle(h);
    assert.ok(text(tree).includes('¿A dónde vamos?'));
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('personal map point can be selected directly and does not submit a public contribution', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const harness = createHarness();
  let sent = false;
  const tree: ReactTestRenderer = await harness.render({...fixture.gateway,scope:'vima-geospatial-live:personal-test',
    contributePlace: async () => {sent=true; throw new Error();}});
  try {
    await settle(harness);
    await harness.act(async () => press(tree,'¿A dónde vamos?'));
    await harness.act(async () => nativeNode(tree,'NativeMapBoundary').props.onDidFinishLoadingMap());
    const layout=tree.root.findAllByType('View' as never).find(node=>node.props.onLayout && node.props.style?.flex===1)!;
    await harness.act(async()=>layout.props.onLayout({nativeEvent:{layout:{width:390,height:800}}}));
    harness.projection.unproject=()=>[-99.82,19.82];
    assert.ok(!nativeNodes(tree,'Pressable').some(n=>n.props.accessibilityLabel==='Mi ubicación'));
    await harness.act(async () => press(tree,'Agregar punto de interés'));
    await settle(harness);
    assert.ok(tree.root.findByProps({testID:'passenger-fixed-pin'}));
    await harness.act(async()=>press(tree,'Filtrar lugares'));
    await harness.act(async()=>press(tree,'Ninguno'));
    await harness.act(async()=>tree.root.findByProps({accessibilityLabel:'Banco'}).props.onPress());
    assert.deepEqual(nativeNode(tree,'PassengerMapContent').props.pointCategories,['bank']);
    await harness.act(async()=>press(tree,'Todos'));
    await harness.act(async()=>press(tree,'Ver mapa'));
    assert.ok(nativeNode(tree,'PassengerMapContent').props.pointCategories.length>1);
    assert.equal(nativeNode(tree,'PassengerMapContent').props.placingPoint,true);
    await harness.act(async () => nativeNode(tree,'NativeMapBoundary').props.onPress({nativeEvent:{lngLat:[-99.82,19.82]}}));
    await harness.act(async () => press(tree,'Continuar'));
    await harness.act(async () => press(tree,'Otro  ▾'));
    await harness.act(async () => press(tree,'Iglesia'));
    await harness.act(async () => nativeNodes(tree,'TextInput').find(n=>n.props.accessibilityLabel==='Nombre del lugar')!.props.onChangeText('Templo'));
    harness.projection.unproject=()=>[-99.821,19.82];
    await harness.act(async()=>press(tree,'Marcar acceso vehicular'));
    await settle(harness);
    assert.equal(nativeNode(tree,'PassengerMapContent').props.placingPoint,true);
    assert.deepEqual(nativeNode(tree,'PassengerMapContent').props.manualSelection.coordinate,[-99.82,19.82]);
    await harness.act(async()=>press(tree,'Continuar'));
    assert.equal(nativeNodes(tree,'TextInput').some(n=>n.props.accessibilityLabel==='Calle de acceso'),false);
    await harness.act(async () => press(tree,'Guardar'));
    await settle(harness);
    assert.equal(sent,false);
    assert.equal(nativeNode(tree,'PassengerMapContent').props.personalPoints[0].category,'place_of_worship');
    await harness.act(async () => press(tree,'Usar ahora'));
    assert.equal(nativeNode(tree,'PassengerMapContent').props.destination.name,'Templo');
    assert.deepEqual(nativeNode(tree,'PassengerMapContent').props.destination.coordinate,[-99.821,19.82]);
  } finally { await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose(); }
});

test('pilot synchronizes pre-existing device points once and a second account only reads',async()=>{
  const React=require('react'); const renderer=require('react-test-renderer');
  const h=createHarness();
  const {SharedPoints,usePublishPoints}=h.load('src/services/storage/sharedPoints.tsx');
  const {usePersonalPoints}=h.load('src/services/storage/personalPoints.ts');
  const point={id:'personal-1700000000001',name:'Terminal',address:'Zona centro',coordinate:[-99.87,19.8],category:'terminal'};
  const published:unknown[]=[];
  for(const account of ['pilot','reader']) {
    const own=account==='pilot'?point:{...point,id:'personal-1700000000002',name:'Privado'};
    h.kv.set('vima.personalPoints.v1.'+account,JSON.stringify([own]));
    let visible:unknown[]=[];
    function Probe() {
      const local=usePersonalPoints(account);
      visible=usePublishPoints(local.points).points;
      return null;
    }
    const api={request:async({method,body,decode}:{method:string;body:unknown;decode:(v:unknown)=>unknown})=>{
      if(method==='POST'){published.push(body);return decode(body);}
      return decode({canPublish:account==='pilot',points:[...published]});
    }};
    let tree!:ReactTestRenderer;
    await h.act(async()=>{tree=renderer.create(React.createElement(SharedPoints,{api},React.createElement(Probe)));});
    try {
      await settle(h);
      await h.act(async()=>h.setAppState('active'));
      await settle(h);
      assert.deepEqual(published,[point]);
      assert.deepEqual(visible,[point]);
    } finally {await h.act(async()=>tree.unmount());}
  }
  h.client.clear();
});

test('tapping a map landmark opens details and routes to the entrance instead of the building',async()=>{
  const fixture=createPassengerFixtureGateway(clock);
  const h=createHarness();
  const point={id:'personal-1777777777777',name:'Banco',category:'bank',address:'Centro',coordinate:[-99.82,19.82],
    entrance:{street:'Acceso vehicular',coordinate:[-99.821,19.82]}};
  h.kv.set('vima.personalPoints.v1.tap',JSON.stringify([point]));
  const tree:ReactTestRenderer=await h.render({...fixture.gateway,scope:'vima-geospatial-live:tap'});
  try {
    await settle(h);
    await h.act(async()=>nativeNode(tree,'PassengerMapContent').props.onPointPress(point));
    await h.act(async()=>press(tree,'Viajar aquí'));
    await settle(h);
    assert.deepEqual(nativeNode(tree,'PassengerMapContent').props.destination.coordinate,point.entrance.coordinate);
  }finally{await h.act(async()=>tree.unmount());h.client.clear();fixture.controls.dispose();}
});

test('automatic pickup renewal submits once only when the confirmed coordinates still match', async () => {
  for (const moved of [false,true]) {
    let fixes=0, requests=0;
    const gps={...fixturePlaces[0]!,id:'current-location:here'};
    const fixture=createPassengerFixtureGateway(clock,{locate:async()=> ++fixes>1 && moved ? fixturePlaces[2]! : gps});
    const gateway: PassengerGateway={...fixture.gateway,request:async(...args)=>{
      requests++;
      return fixture.gateway.request(...args);
    }};
    const h=createHarness();
    const tree: ReactTestRenderer=await h.render(gateway);
    const original=Date.now;
    try {
      await settle(h);
      await h.act(async()=>press(tree,fixturePlaces[1]!.name+', '+fixturePlaces[1]!.address));
      await settle(h);
      await h.act(async()=>press(tree,'Confirmar ubicaciones'));
      await settle(h);
      Date.now=()=>original()+31000;
      await h.act(async()=>press(tree,'Solicitar viaje'));
      await settle(h);
      assert.equal(fixes,2);
      assert.equal(requests,moved ? 0 : 1);
      assert.equal(h.mounted.alerts.length,moved ? 1 : 0);
    } finally { Date.now=original; await h.act(async()=>tree.unmount()); fixture.controls.dispose(); }
  }
});

test('quick map actions keep the pressed point and dismiss before a new selection', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const harness = createHarness();
  const saved: unknown[] = [];
  const tree: ReactTestRenderer = await harness.render({...fixture.gateway,scope:'vima-geospatial-live:quick-test',
    saveFavorite: async (place: unknown) => { saved.push(place); }});
  try {
    await settle(harness);
    const map = () => nativeNode(tree,'NativeMapBoundary').props;
    await harness.act(async () => map().onDidFinishLoadingMap());
    const lngLat = [-99.82,19.82];
    const hold = async (drag=false) => {
      await harness.act(async () => map().onTouchStart());
      await harness.act(async () => map().onLongPress({nativeEvent:{lngLat,point:[120,200]}}));
      assert.equal(nativeNode(tree,'PassengerMapContent').props.manualSelection.lifted,true);
      assert.equal(tree.root.findAllByProps({accessibilityLabel:'Viajar aquí'}).length,0);
      assert.equal(map().dragPan,false);
      if (drag) {
        harness.projection.unproject=([x]:number[])=>[-99.8,x!/10];
        await harness.act(async () => map().onTouchMove({nativeEvent:{locationX:190,locationY:220,touches:[{}]}}));
        assert.deepEqual(nativeNode(tree,'PassengerMapContent').props.manualSelection.coordinate,[-99.8,19]);
      }
      await harness.act(async () => map().onTouchEnd(drag ? {nativeEvent:{locationX:200,locationY:225}} : undefined));
      assert.equal(map().dragPan,true);
      assert.equal(nativeNode(tree,'PassengerMapContent').props.manualSelection.pressed,true);
    };
    const tap = (label:string) => harness.act(async () => press(tree,label));
    await hold();
    assert.deepEqual(nativeNode(tree,'PassengerMapContent').props.manualSelection.coordinate,lngLat);
    await tap('Accesos rápidos');
    assert.ok(tree.root.findByProps({accessibilityLabel:'Establecer como Casa'}));
    assert.ok(tree.root.findByProps({accessibilityLabel:'Establecer como Trabajo'}));
    await tap('Cerrar');
    assert.ok(!nativeNode(tree,'PassengerMapContent').props.manualSelection);
    await hold();
    await tap('Agregar a Favoritos');
    await settle(harness);
    assert.deepEqual((saved[0] as {coordinate:unknown}).coordinate,lngLat);
    await tap('Cerrar');
    await hold(true);
    assert.deepEqual(nativeNode(tree,'PassengerMapContent').props.manualSelection.coordinate,[-99.8,20]);
    await tap('Cerrar');
    await hold();
    await tap('Agregar punto de interés');
    assert.equal(map().onLongPress,undefined);
    await tap('Otro  ▾');
  } finally { await harness.act(async () => tree.unmount()); harness.client.clear(); fixture.controls.dispose(); }
});
