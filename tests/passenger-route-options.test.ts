import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { createTomTomAdapter, normalizeProviderRouteOptions, providerCanonicalId } from '../gateway/tomtom.ts';
import { createGateway } from '../gateway/server.ts';
import { readFileSync } from 'node:fs';
import { gatewayConfig } from '../gateway/config.ts';
import { createAuthConfig } from '../gateway/matching/auth.ts';
import { createQuoteService } from '../gateway/pricing/service.ts';
import { createApiClient, ApiError } from '../src/services/api/client.ts';
import { createGeospatialClient } from '../src/services/geospatial/client.ts';
import { createPassengerLiveGateway } from '../src/services/geospatial/passengerGateway.ts';
import { createMatchingClient } from '../src/services/matching/client.ts';
import { decodeQuoteResponse } from '../src/services/pricing/normalize.ts';
import { syntheticDraft, syntheticPricing, syntheticRoute } from './support/pricing-fixture.ts';

const draft = { ...syntheticDraft, operationId: 'route-options-example-1' };
const profile = { status: 'ready' as const, config: syntheticPricing() };
const primaryPath = [[0.2, 0.2], [0.4, 0.5], [0.8, 0.8]];
const alternatePath = [[0.2, 0.2], [0.6, 0.3], [0.8, 0.8]];
const providerRoute = (coordinates: number[][], lengthInMeters: number, travelDurationInSeconds: number, trafficDelayDurationInSeconds: number, sections: unknown) => ({
  summary: { lengthInMeters, travelDurationInSeconds, trafficDelayDurationInSeconds },
  legs: [{ path: { type: 'LineString', coordinates } }], sections,
});
const primary = providerRoute(primaryPath, 18_000, 1100, 240, { traffic: [
  { iconCategory: 'jam' }, { iconCategory: 'roadWorks', eventId: 'synthetic-1' }, { iconCategory: 'roadWorks' },
] });
const alternate = providerRoute(alternatePath, 11_000, 1150, 70, { traffic: [{ iconCategory: 'accident' }, { iconCategory: 'laneClosed' }], toll: [{}] });
const signal = () => ({ signal: new AbortController().signal });

test('Orbis groups real alternatives in one live route request and omits duplicate paths', async () => {
  const calls: unknown[] = [];
  const adapter = createTomTomAdapter('test-key', gatewayConfig({}), async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return Response.json({ routes: [primary, alternate, primary] });
  });
  const points = { origin: draft.origin.coordinate, destination: draft.destination.coordinate, stops: [] };
  const options = await adapter.routeOptions(points, signal());
  assert.equal(calls.length, 1);
  assert.equal((calls[0] as { maxPathAlternativeRoutes: number }).maxPathAlternativeRoutes, 2);
  assert.equal((calls[0] as { traffic: string }).traffic, 'live');
  assert.equal(options.length, 2);
  assert.deepEqual(options[0]?.conditions, { tollRoad: false, notices: ['traffic', 'works'] });
  assert.deepEqual(options[1]?.conditions, { tollRoad: true, notices: ['accident', 'laneClosed'] });
  assert.equal(options[1]?.trafficDurationSeconds, 1150);
  assert.equal(options[1]?.durationSeconds, 1080);
  assert.equal((await adapter.route(points, signal())).conditions, undefined);
  assert.equal((calls[1] as { maxPathAlternativeRoutes: number }).maxPathAlternativeRoutes, 0);
});

test('a provider rejecting alternatives falls back to one route without retrying quota failures', async () => {
  const points = { origin: draft.origin.coordinate, destination: draft.destination.coordinate, stops: [] };
  for (const status of [400, 429]) {
    const calls: number[] = [];
    const adapter = createTomTomAdapter('test-key', gatewayConfig({}), async (_url, init) => {
      const { maxPathAlternativeRoutes } = JSON.parse(String(init?.body));
      calls.push(maxPathAlternativeRoutes);
      return maxPathAlternativeRoutes ? new Response(null, { status }) : Response.json({ routes: [primary] });
    });
    if (status === 429) {
      await assert.rejects(adapter.routeOptions(points, signal()), { code: 'network_recoverable' });
      assert.deepEqual(calls, [2]);
    } else {
      const routes = await adapter.routeOptions(points, signal());
      assert.equal(routes.length, 1);
      assert.deepEqual(routes[0]?.geometry.geometry.coordinates, primaryPath);
      assert.deepEqual(calls, [2, 0]);
    }
  }
});

const bombateviId = 'Lb6JLxler7sJScmwmKcHlA';
const bombateviCoordinate = [-99.881, 19.8124] as const;
const jazminPublicOrigin = [-99.878706, 19.808601] as const;
const mainRoadEntrance = [-99.881197, 19.812271] as const;
const boulevardEntrance = [-99.88099, 19.81214] as const;
const bombateviPath = [[...jazminPublicOrigin], [-99.879389, 19.808311], [-99.88038, 19.81042], [-99.8812489, 19.8122498]];
const bombateviAlternative = [[...jazminPublicOrigin], [-99.878143, 19.809168], [-99.879739, 19.809071], [-99.8812489, 19.8122498]];

const bombateviPricing = { status: 'ready' as const, config: { ...profile.config, regions: [{ id: 'atlacomulco',
  polygon: [[-100, 19], [-99, 19], [-99, 20], [-100, 20], [-100, 19]] as const }] } };

test('quotes Bombatevi through its preferred carretera entrance without changing the destination pin or ID', async () => {
  const calls: Record<string, unknown>[] = [];
  const cfg = gatewayConfig({});
  const adapter = createTomTomAdapter('test-key', cfg, async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return Response.json({ routes: [providerRoute(bombateviPath, 556, 126, 0, {}),
      providerRoute(bombateviAlternative, 724, 168, 0, {})] });
  });
  const service = createQuoteService(adapter, cfg, bombateviPricing);
  const ids = [bombateviId, providerCanonicalId('pois', bombateviId)];
  for (const [index, id] of ids.entries()) {
    const requested = { ...draft, operationId: 'bombatevi-access-test-' + index,
      origin: { ...draft.origin, coordinate: jazminPublicOrigin },
      destination: { id, name: 'Gasolinera Bombatevi', address: '', coordinate: bombateviCoordinate } };
    const quoted = await service.quote(requested, signal(), 'rider', true);
    assert.equal(quoted.status, 'priced');
    assert.deepEqual(quoted.quote.destination, requested.destination);
    assert.equal(quoted.quote.route.distanceMeters, 556);
    assert.deepEqual(quoted.quote.route.geometry.geometry.coordinates, bombateviPath);
    assert.equal(quoted.alternatives?.[0]?.route.distanceMeters, 724);
    assert.deepEqual(calls[index]?.routePlanningLocations, { origin: { type: 'Point', coordinates: jazminPublicOrigin },
      destination: { type: 'Point', coordinates: bombateviCoordinate } });
    assert.deepEqual(calls[index]?.legs, [{ routeStop: { preferredEntryPointIndex: 0,
      entryPoints: { type: 'MultiPoint', coordinates: [mainRoadEntrance, boulevardEntrance] } } }]);
    assert.equal(calls[index]?.traffic, 'live');
  }
  assert.equal(calls.length, 2);
});

test('preferred entrances do not affect nearby POIs, moved pins or itineraries with stops', async () => {
  const requests: Record<string, unknown>[] = [];
  const adapter = createTomTomAdapter('test-key', gatewayConfig({}), async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json({ routes: [providerRoute(bombateviPath, 556, 126, 0, {})] });
  });
  const service = createQuoteService(adapter, gatewayConfig({}), bombateviPricing);
  const origin = { ...draft.origin, coordinate: jazminPublicOrigin };
  const destination = { id: bombateviId, name: 'Gasolinera Bombatevi', address: '', coordinate: bombateviCoordinate };
  const stop = { id: 'paseo', name: 'Paseo del Jazmín', address: '', coordinate: [-99.879389, 19.808311] };
  for (const [i, quote] of [
    { destination: { ...destination, id: 'other-business' }, stops: [] },
    { destination: { ...destination, coordinate: [-99.8801, 19.8128] }, stops: [] },
    { destination, stops: [stop] },
  ].entries()) {
    await service.quote({ ...quote, origin, operationId: 'bombatevi-other-test-' + i }, signal(), 'rider', true);
  }
  assert.equal(requests.length, 3);
  assert.ok(requests.every(body => body.legs === undefined));
});

test('Orbis may reject the preferred access without breaking the original route or retrying a quota error', async () => {
  for (const status of [422, 429]) {
    const attempts: boolean[] = [];
    const adapter = createTomTomAdapter('test-key', gatewayConfig({}), async (_url, init) => {
      const hasPreferred = !!JSON.parse(String(init?.body)).legs;
      attempts.push(hasPreferred);
      return hasPreferred ? new Response(null, { status }) : Response.json({ routes: [primary] });
    });
    const result = adapter.routeOptions({ origin: jazminPublicOrigin, destination: bombateviCoordinate, stops: [],
      destinationEntryPoints: [mainRoadEntrance, boulevardEntrance] }, signal());
    if (status === 422) { assert.equal((await result).length, 1); assert.deepEqual(attempts, [true, false]); }
    else { await assert.rejects(result, { code: 'network_recoverable' }); assert.deepEqual(attempts, [true]); }
  }
});

test('option quotes expire together, stay idempotent and reject cross-draft options on decode', async () => {
  let now = 1_800_000_000_000, calls = 0;
  const adapter = createTomTomAdapter('test-key', gatewayConfig({}), async () => {
    calls++;
    return Response.json({ routes: [primary, alternate] });
  });
  const quotes = createQuoteService(adapter, gatewayConfig({}), profile, () => now);
  const [first, retry] = await Promise.all([quotes.quote(draft, signal(), 'rider', true), quotes.quote(draft, signal(), 'rider', true)]);
  assert.equal(calls, 1);
  assert.deepEqual(first, retry);
  assert.equal(first.status, 'priced');
  const other = first.alternatives![0]!;
  assert.notEqual(first.quote.id, other.id);
  assert.notEqual(first.quote.price.totalMinor, other.price.totalMinor);
  assert.deepEqual(quotes.store.lookupOwned(other.id, 'rider'), { status: 'priced', quote: other });
  assert.equal(quotes.store.lookupOwned(other.id, 'other'), undefined);
  assert.deepEqual(decodeQuoteResponse(first), first);
  assert.throws(() => decodeQuoteResponse({ ...first, alternatives: [{ ...other, id: first.quote.id }] }));
  assert.throws(() => decodeQuoteResponse({ ...first, alternatives: [{ ...other, destination: { ...draft.destination, coordinate: [0.7, 0.9] } }] }));
  now = first.quote.expiresAt;
  assert.equal(quotes.store.lookup(first.quote.id), undefined);
  assert.equal(quotes.store.lookup(other.id), undefined);
});

test('Passenger submits the chosen option ID and the active trip returns that exact route and price', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'vima-route-options-test-'));
  const rider = 'f'.repeat(40), stranger = 'e'.repeat(40);
  const cfg = { ...gatewayConfig({}), runtimeDir: directory };
  const adapter = createTomTomAdapter('test-key', cfg, async () => Response.json({ routes: [primary, alternate] }));
  const server = createGateway(cfg, adapter, { configured: true, pricing: profile, auth: createAuthConfig({ accounts: [
    { accountId: 'route-owner', role: 'passenger', token: rider }, { accountId: 'another-account', role: 'passenger', token: stranger },
  ] }) });
  t.after(async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); await rm(directory, { recursive: true, force: true }); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  const transport = (token: string | null) => createApiClient('https://gateway.test', async () => token, {
    fetcher: (url, init) => {
      const { pathname, search } = new URL(String(url));
      return fetch(base + pathname + search, init);
    },
  });
  const anonymous = await fetch(base + '/v1/passenger/quote-options', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
  assert.equal(anonymous.status, 401);
  const api = transport(rider);
  const client = createGeospatialClient(api, 4000);
  const matching = createMatchingClient(api);
  const mobile = createPassengerLiveGateway(client, async () => null, undefined, undefined, undefined,
    { matching, accountId: 'route-owner', available: true, compareRoutes: true });
  const options = await mobile.quote(syntheticDraft, undefined, draft.operationId);
  const chosen = options.alternatives?.[0];
  assert.ok(chosen?.pricing?.status === 'priced');
  const chosenQuote = chosen.pricing.quote;
  const notOwner = createMatchingClient(transport(stranger));
  await assert.rejects(notOwner.request(chosen.id, 'example-request-by-non-owner'));
  const trip = await mobile.request(chosen, 'example-chosen-route-request');
  assert.equal(trip.quote.id, chosenQuote.id);
  assert.deepEqual(trip.quote.route, chosenQuote.route.geometry);
  assert.equal(trip.quote.price?.amount ?? (trip.quote.pricing?.status === 'priced' ? trip.quote.pricing.quote.price.totalMinor / 100 : undefined),
    chosenQuote.price.totalMinor / 100);
  const restored = await mobile.activeRequest?.();
  assert.equal(restored?.quote.id, chosenQuote.id);
  assert.deepEqual(restored?.quote.route, chosenQuote.route.geometry);
  const legacy = await client.quote({ ...draft, operationId: 'route-legacy-single-1' });
  assert.ok(legacy.status === 'priced' && legacy.alternatives === undefined);
});

test('a client on a previous Gateway falls back only when the route-options endpoint is absent', async () => {
  const path: string[] = [];
  const client = createGeospatialClient({ request: async req => {
    path.push(req.path);
    if (req.path.endsWith('/quote-options')) throw new ApiError(404, 'no_result');
    return req.decode({ status: 'unpriced', reason: 'pricing_not_configured',
      routePreview: { ...draft, route: syntheticRoute, id: 'single', createdAt: 1, expiresAt: 1000 } });
  } }, 1000);
  const v = await client.quote(draft, undefined, true);
  assert.equal(v.status, 'unpriced');
  assert.deepEqual(path, ['/v1/passenger/quote-options', '/v1/passenger/quotes']);
});

test('ranks roads by hierarchy throughout Atlacomulco, independent of destination and street name', () => {
  const { roads } = JSON.parse(readFileSync(new URL('../gateway/data/atlacomulco-road-hierarchy.json', import.meta.url), 'utf8')) as {
    roads: [number, string, string, number[][]][];
  };
  const local = roads.find(([id]) => id === 288652057)!;
  for (const id of [60438781, 137741264]) {
    const arterial = roads.find(([roadId]) => roadId === id)!;
    const previous = providerRoute(local[3], 1500, 300, 0, {});
    const preferred = providerRoute(arterial[3], 1560, 315, 0, {});
    const routes = normalizeProviderRouteOptions({ routes: [previous, preferred] });
    assert.equal(routes[0]?.conditions?.roadSource, 'openstreetmap');
    assert.equal(routes[0]?.conditions?.mainRoad, arterial[2]);
    assert.equal(routes[0]?.distanceMeters, 1560);
    assert.equal(routes[1]?.distanceMeters, 1500);
    for (const extra of [providerRoute(arterial[3], 2100, 315, 0, {}), providerRoute(arterial[3], 1560, 550, 0, {}),
      providerRoute(arterial[3], 1560, 315, 0, { traffic: [{ iconCategory: 'roadClosed' }] })]) {
      assert.equal(normalizeProviderRouteOptions({ routes: [previous, extra] })[0]?.distanceMeters, 1500);
    }
  }
});

test('falls back to meaningful provider motorway sections outside the regional road data', () => {
  const general = providerRoute([[-98, 19], [-98.01, 19], [-98.02, 19]], 2300, 300, 0, {});
  const motorway = providerRoute([[-98, 19], [-98.01, 19.001], [-98.02, 19]], 2350, 310, 0, {
    motorway: [{ startPathIndex: 0, endPathIndex: 2 }],
  });
  const routes = normalizeProviderRouteOptions({ routes: [general, motorway] });
  assert.equal(routes[0]?.conditions?.mainRoad, 'autopista');
  assert.equal(routes[0]?.distanceMeters, 2350);
});
