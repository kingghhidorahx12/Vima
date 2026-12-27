import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchCoordinator } from '../src/services/geospatial/searchCoordinator.ts';
import { approvedLocalPlaces } from '../src/services/geospatial/localPlaces.ts';
import { geospatialClientConfig } from '../src/services/geospatial/config.ts';

test('local and personal results are immediate, while only compatible stale remote results remain', () => {
  const coordinator = createSearchCoordinator(approvedLocalPlaces);
  const favorite = { id: 'favorite', name: 'Mercado Atlacomulco', address: 'Centro, Atlacomulco' };
  assert.equal(coordinator.visible('merc', [favorite], [])[0]?.id, 'favorite');
  assert.equal(coordinator.visible('UAEM', [], [])[0]?.id, 'vima-local:cu-uaem-atlacomulco');
  const remote = [{ id: 'remote', name: 'Mercado Municipal', address: 'Atlacomulco' }];
  coordinator.remember('merc', remote);
  assert.ok(coordinator.visible('merc', [], []).some(place => place.id === 'remote'));
  assert.deepEqual(coordinator.visible('universidad', [], [], remote).filter(place => place.id === 'remote'), []);
  assert.deepEqual(coordinator.visible('   ', [favorite], [], remote), []);
  assert.equal(geospatialClientConfig.debounceMs, 200);
});

test('optional image metadata and an image loading failure never change search order', () => {
  const coordinator = createSearchCoordinator(approvedLocalPlaces);
  const places = [{ id: 'one', name: 'Mercado Atlacomulco', address: 'Centro' },
    { id: 'two', name: 'Mercado Municipal', address: 'Centro' }];
  const before = coordinator.visible('merc', places, []).map(place => place.id);
  const withImage = [{ ...places[0]!, image: { source: 'vima' as const, assetId: 'mercado', version: 1 } }, places[1]!];
  const after = coordinator.visible('merc', withImage, []).map(place => place.id);
  assert.deepEqual(after, before);
  assert.equal(coordinator.visible('merc', withImage, [])[0]?.image?.source, 'vima');
});

test('search uses nearby matches without a city suffix and separates distances cached for different locations', () => {
  const coordinator = createSearchCoordinator(approvedLocalPlaces);
  const atlacomulco = [-99.878, 19.801] as const;
  const cdmx = [-99.225, 19.32] as const;
  const query = 'Iglesia del Señor del Huerto';
  const remote = { id: 'cdmx', name: query, address: 'Ciudad de México', distanceMeters: 86_000 };
  coordinator.remember(query, [remote], atlacomulco);
  const matches = coordinator.visible(query, [], [], undefined, undefined, atlacomulco);
  assert.equal(matches[0]?.id, 'vima-local:santuario-senor-del-huerto-atlacomulco');
  assert.ok((matches[0]?.distanceMeters ?? Infinity) < 1000);
  assert.equal(matches[1]?.id, 'cdmx');
  assert.equal(coordinator.visible(query, [], [], undefined, undefined, cdmx).some(place => place.id === 'cdmx'), false);
  const nearCdmx = { ...remote, distanceMeters: 200 };
  assert.equal(coordinator.visible(query, [], [], [nearCdmx], query, cdmx)[0]?.id, 'cdmx');
  const providerDuplicate = { id: 'provider-near', canonicalId: 'tomtom:e25500d9b13c9a4da3d8a5c417bb2ba5',
    name: 'Santuario del Señor del Huerto', address: 'Avenida Miguel Hidalgo 8, Atlacomulco', distanceMeters: 615 };
  assert.deepEqual(coordinator.visible(query, [], [], [providerDuplicate, remote], query, atlacomulco).map(place => place.id),
    ['vima-local:santuario-senor-del-huerto-atlacomulco', 'cdmx']);
});
