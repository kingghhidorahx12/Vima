import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { createRequire } from 'node:module';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { fixturePlaces, fixtureQuote, fixtureAssignment } from '../src/dev/passenger/fixtures.ts';
import { createPassengerFixtureGateway } from '../src/dev/passenger/gateway.ts';
import type { PassengerTrip } from '../src/features/passenger/model.ts';
import { priceTrip } from '../gateway/pricing/engine.ts';
import { syntheticPricing, syntheticRoute } from './support/pricing-fixture.ts';
const require = createRequire(import.meta.url);
const { createHarness } = require('./support/passenger-renderer.cjs');
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
const quote = fixtureQuote({ origin: fixturePlaces[0]!, destination: fixturePlaces[1]!, stops: [] });
const assignment = fixtureAssignment(quote, 1);
const base: PassengerTrip = { id: 'visual-trip', revision: 1, phase: 'assigned', requestState: 'ASSIGNED', quote, assignment };
const text = (tree: ReactTestRenderer) => tree.root.findAllByType('Text' as never).map(n => n.props.children).flat().join('');
const press = (tree: ReactTestRenderer, label: string) => tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === label)!;

test('destination summary uses real name/address and semantic media fallback without a second selection', async () => {
  const h = createHarness(); const { DestinationSummary } = h.load('src/features/passenger/PassengerJourneySummary.tsx');
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(DestinationSummary, { place: quote.destination })); });
  try {
    assert.ok(text(tree).includes(quote.destination.name)); assert.ok(text(tree).includes(quote.destination.address));
    assert.equal(tree.root.findAllByType('ExpoImage' as never).length, 0);
    assert.equal(tree.root.findAllByType('Pressable' as never).length, 0);
  } finally { await act(async () => tree.unmount()); }
});

test('completion uses settlement meter and total, never estimated quote metrics or invented rating actions, in both themes', async () => {
  const price = priceTrip({ config: syntheticPricing(), profile: 'URBANO', routeMetrics: syntheticRoute }).price;
  const trip: PassengerTrip = { ...base, phase: 'completed', requestState: 'COMPLETED', lifecycle: { completedStops: 0, incurredAdditionCodes: [], settlement: {
    kind: 'normal', assignmentId: assignment.id, createdAt: Date.now(), finalTelemetrySequence: 1,
    metrics: { lastSequence: 1, distanceMeters: 0, durationSeconds: 60 }, incurredAdditionCodes: [], price,
    pricingBasisId: 'test', configVersion: 'test', profile: 'URBANO' } } };
  for (const themeName of ['light', 'dark']) {
    const h = createHarness({}, { themeName, reduced: true }); const { JourneyClosure } = h.load('src/features/passenger/PassengerJourneySummary.tsx');
    let home = 0; let tree!: ReactTestRenderer;
    await act(async () => { tree = create(React.createElement(JourneyClosure, { trip, onHome: () => home++ })); });
    try {
      assert.ok(text(tree).includes('0 km confirmados')); assert.ok(text(tree).includes('Total en efectivo'));
      assert.equal(text(tree).includes(`${quote.distanceKm} km`), false);
      assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'Calificar viaje' }).length, 0);
      await act(async () => press(tree, 'Volver al inicio').props.onPress()); assert.equal(home, 1);
      await act(async () => tree.update(React.createElement(JourneyClosure, { trip: { ...trip, lifecycle: undefined }, onHome() {} })));
      assert.equal(tree.root.findAllByProps({ testID: 'passenger-settlement-summary' }).length, 0);
    } finally { await act(async () => tree.unmount()); }
  }
});

test('pickup estimate follows fresh progress and stops reporting minutes on stale GPS', async () => {
  const h = createHarness();
  const {JourneyStatus} = h.load('src/features/passenger/PassengerJourneySummary.tsx');
  const view = (capturedAt:number) => React.createElement(JourneyStatus,{trip:{...base,assignment:{
    ...assignment,sample:{...assignment.sample,coordinate:quote.origin.coordinate,capturedAt}
  }}});
  let tree!: ReactTestRenderer;
  await act(async()=>{tree=create(view(Date.now()));});
  try {
    assert.ok(text(tree).includes('Hasta el punto de recogida'));
    assert.ok(!text(tree).includes('4 min'));
    await act(async()=>tree.update(view(Date.now()-40000)));
    assert.ok(text(tree).includes('Última ubicación hace'));
    assert.ok(!text(tree).includes('Hasta el punto de recogida'));
  } finally { await act(async()=>tree.unmount()); }
});

test('assigned, arrival, in progress and completion revisions preserve shell/map and gate pre-PIN actions', async () => {
  const f = createPassengerFixtureGateway({ after: () => () => {}, delay: async () => {} });
  let current = { ...base, assignment: { ...assignment, vehicle: { name: 'Honda City 2020', color: 'Azul Marino', plate: 'TEST-ONLY' } } };
  const h = createHarness();
  const tree: ReactTestRenderer = await h.render({ ...f.gateway, source: 'server', activeRequest: async () => current, fetch: async () => current });
  try {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    assert.ok(text(tree).includes('Tiempo estimado de recogida:'));
    assert.ok(tree.root.findAllByProps({ accessibilityLabel: 'PIN 4 8 2 6' }).length);
    assert.ok(tree.root.findAllByProps({ accessibilityLabel: 'Ilustración del modelo del vehículo' }).length);
    assert.ok(text(tree).includes('Ilustración del modelo'));
    assert.equal(press(tree, 'Llamar'), undefined); assert.equal(press(tree, 'Seguridad'), undefined);
    assert.equal(press(tree, 'Cancelar viaje').props.disabled, false);
    for (const state of ['ARRIVED_PICKUP', 'IN_PROGRESS', 'PAYMENT_PENDING', 'COMPLETED'] as const) {
      current = { ...current, revision: current.revision + 1, requestState: state, phase: state === 'COMPLETED' ? 'completed' : 'assigned' };
      await act(async () => { await h.client.invalidateQueries({ queryKey: ['trip'] }); });
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)); });
      if (state === 'ARRIVED_PICKUP') {
        assert.ok(text(tree).includes('Tu conductor llegó'));
        assert.equal(press(tree, 'Cancelar viaje').props.disabled, false);
      }
      else assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'PIN 4 8 2 6' }).length, 0);
      if (state === 'IN_PROGRESS') {
        assert.ok(text(tree).includes('Viaje en curso'));
        assert.ok(text(tree).includes('Si necesitas terminar antes, avisa al conductor.'));
        assert.equal(press(tree, 'Cancelar viaje'), undefined);
      }
      if (state === 'COMPLETED') {
        assert.ok(tree.root.findByProps({ testID: 'passenger-journey-closure' }));
        assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'Cancelar viaje' }).length, 0);
      }
    }
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); h.client.clear(); f.controls.dispose(); }
});
