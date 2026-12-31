import { cameraBounds, fitBounds as rawBounds } from '../src/map/models.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import React from 'react';
import { create, act, type ReactTestRenderer } from 'react-test-renderer';
import { driverSheetInteraction } from '../src/features/driver/driverViewport.ts';
import { advanceAssignmentView, initialAssignmentView } from '../src/features/passenger/assignmentMapView.ts';
import type { DriverState } from '../src/services/matching/contracts.ts';
import type { Assignment } from '../src/features/passenger/model.ts';
const require = createRequire(import.meta.url);
const { createMapHarness } = require('./support/map-renderer.cjs');
const { createHarness } = require('./support/passenger-renderer.cjs');
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
const pickup = { id: 'pickup', name: 'Recogida', address: 'Referencia pública', coordinate: [-99.88, 19.79] as const };
const route = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const,
  coordinates: [[-99.89, 19.8], [-99.885, 19.8], [-99.88, 19.79]] as [number, number][] } };
const assignment: Assignment = { id: 'assignment', pin: '1234', driver: { name: 'Driver', rating: 5 },
  vehicle: { name: 'Sedán', color: 'Blanco', plate: 'TEST' }, etaMinutes: 4, routeToOrigin: route,
  sample: { coordinate: [-99.9, 19.81], sequence: 1, heading: 45, capturedAt: Date.now() } };
const state = (phase: string, revision = 1): DriverState => ({ accountId: 'driver', revision,
  availability: ['ASSIGNED', 'ARRIVED_PICKUP', 'IN_PROGRESS'].includes(phase) ? 'ASSIGNED' : 'AVAILABLE', expiryCount: 0,
  profile: assignment, location: { coordinate: [-99.9 + revision / 10000, 19.81], receivedAt: Date.now() },
  ...(phase === 'OFFER' ? { offer: { id: 'offer', requestId: 'request', expiresAt: Date.now() + 10000, etaMinutes: 4, pickup } } : {}),
  ...(['ASSIGNED', 'ARRIVED_PICKUP', 'IN_PROGRESS'].includes(phase) ? { assignment: { requestId: 'request', state: phase as 'ASSIGNED',
    value: assignment, pickup, lifecycle: { completedStops: 0, incurredAdditionCodes: [] }, stops: [], additionCodes: [] } } : {}) });
const flatten = (styles: unknown): Record<string, unknown> => Object.assign({}, ...[styles].flat(Infinity).filter(Boolean));

test('Driver approved proportions and local snap range scale with useful Android frame, with no residual common height', () => {
  for (const height of [520, 640, 800]) for (const [phase, map, expanded] of [
    ['AVAILABLE', .64, .36], ['OFFER', .53, .47], ['ASSIGNED', .72, .52], ['IN_PROGRESS', .77, .48],
  ] as const) {
    const geometry = driverSheetInteraction(height, phase)!;
    assert.ok(Math.abs(geometry.targetOffset - height * map) < .001);
    assert.ok(Math.abs(geometry.minOffset - height * (1 - expanded)) < .001);
    assert.equal(geometry.settle(geometry.targetOffset, 0), geometry.targetOffset);
    assert.equal(geometry.settle(geometry.minOffset, 0), geometry.minOffset);
    assert.ok(geometry.allowedOffsets.every(offset => offset >= geometry.minOffset && offset <= geometry.maxOffset));
  }
  assert.equal(driverSheetInteraction(0), undefined);
  const withError = driverSheetInteraction(520, 'OFFER', 340)!;
  assert.equal(520 - withError.targetOffset, 340); // measured recovery stays wholly non-scroll
  assert.equal(withError.allowedOffsets.length, 1);
});

test('Passenger assignment entry includes actual car beyond pickup route, then GPS and lifecycle revisions retain camera identity', () => {
  const view = { coordinates: route.geometry.coordinates as readonly (readonly [number, number])[], bearing: 125, padding: { bottom: 280 } };
  const entered = advanceAssignmentView(initialAssignmentView, assignment, 'ASSIGNED', view, assignment.sample.coordinate);
  assert.deepEqual(entered.target?.coordinates?.at(-1), assignment.sample.coordinate);
  assert.equal(entered.target?.bearing, 125);
  for (const phase of ['ASSIGNED', 'ARRIVED_PICKUP', 'IN_PROGRESS']) {
    assert.equal(advanceAssignmentView(entered, { ...assignment, sample: { ...assignment.sample, sequence: 2, coordinate: [-99.8, 19.8] } },
      phase, view, [-99.8, 19.8]), entered);
  }
  const unavailable = advanceAssignmentView(initialAssignmentView, assignment, 'ASSIGNED', view);
  assert.equal(unavailable.acquired, false);
  assert.equal(unavailable.target, view);
  assert.equal(advanceAssignmentView(unavailable, assignment, 'ASSIGNED', view, assignment.sample.coordinate).acquired, true);
  assert.equal(advanceAssignmentView(entered, assignment, 'PAYMENT_PENDING', view), initialAssignmentView);
});

test('Driver camera uses measured occlusion, preserves manual inspection and recenters explicitly without fabricated offer route', async () => {
  const h = createMapHarness({ reduced: true, fileOverrides: {
    'src/design/components/VimaThemeToggle.tsx': { VimaThemeToggle: 'ThemeToggle' },
    'src/services/storage/mapLayers.ts': { mapLayerStorage: { read: async () => ({ traffic: false, incidents: false }), write: async () => {} } },
  } });
  const { useDriverMap } = h.load('src/features/driver/useDriverMap.tsx');
  function Scene({ snapshot, sheetHeight }: { snapshot: DriverState; sheetHeight: number }) {
    const value = useDriverMap(snapshot, true, { height: 640, sheetHeight });
    return React.createElement('Scene', value.map, value.mapContent, value.mapOverlay);
  }
  const element = (snapshot: DriverState, sheetHeight = 300) => React.createElement(Scene, { snapshot, sheetHeight });
  const tree: ReactTestRenderer = await h.render(element(state('OFFER')));
  const stops = () => h.calls.filter((c: unknown[]) => c[0] === 'setStop');
  try {
    assert.equal(stops().length, 0);
    const camera = tree.root.findByType('MapLibreCamera' as never);
    assert.ok(camera.props.initialViewState.bounds);
    await h.act(async () => tree.root.findByType('Scene' as never).props.onDidFinishLoadingMap());
    assert.equal(stops().at(-1)[1].padding.bottom, 340);
    assert.equal(tree.root.findAllByProps({ id: 'driver-pickup-route' }).length, 0);
    await h.act(async () => tree.root.findByType('Scene' as never).props.onRegionIsChanging({ nativeEvent: { userInteraction: true, bearing: 0 } }));
    const beforePan = stops().length;
    await h.act(async () => tree.update(element(state('OFFER', 2), 360)));
    assert.equal(stops().length, beforePan);
    const rail = tree.root.findByProps({ testID: 'driver-map-controls' });
    assert.deepEqual(rail.findAllByType('Pressable' as never).filter(node =>
      ['Orientar mapa al norte', 'Centrar ubicación', 'Capas del mapa'].includes(node.props.accessibilityLabel))
      .map(node => node.props.accessibilityLabel), ['Orientar mapa al norte', 'Centrar ubicación', 'Capas del mapa']);
    const control = rail.findByProps({ testID: 'map-recenter-slot' }).findByType('Pressable' as never);
    await h.act(async () => control.props.onPress());
    assert.deepEqual(stops().at(-1)[1].center, state('OFFER', 2).location!.coordinate);
    assert.equal(stops().at(-1)[1].padding.bottom, 400);
    const full = state('OFFER', 3);
    full.offer = {...full.offer!, id:'both', legs:{pickup:route, trip:route,
      destination:{...pickup,coordinate:[-99.84,19.82]}}};
    await h.act(async () => tree.update(element(full, 300)));
    assert.ok(tree.root.findByProps({id:'driver-offer-trip'}));
    assert.ok(tree.root.findByProps({id:'driver-pickup-route'}));
    const fit = stops().at(-1)[1];
    assert.equal(fit.padding.bottom,376);
    assert.ok(Math.abs(fit.bounds[2] + 99.84) < 1e-9);
    await h.act(async () => tree.root.findByType('Scene' as never).props.onRegionIsChanging({nativeEvent:{userInteraction:true,bearing:20}}));
    await h.act(async () => rail.findByProps({testID:'map-recenter-slot'}).findByType('Pressable' as never).props.onPress());
    assert.deepEqual(stops().at(-1)[1].bounds,fit.bounds);
    await h.act(async () => tree.update(element(state('ARRIVED_PICKUP', 3), 480)));
    assert.ok(tree.root.findByProps({testID:'driver-camera-car'}));
    assert.equal(tree.root.findAllByProps({testID:'driver-map-controls'}).length,0);
    await h.act(async () => tree.update(element(state('ASSIGNED', 3), 180)));
    assert.ok(tree.root.findByProps({ id: 'driver-pickup-route' }));
    assert.equal(stops().at(-1)[1].padding.bottom, 220);
    assert.equal(stops().at(-1)[1].pitch,60);
    assert.equal(stops().at(-1)[1].zoom,17.6);
    assert.ok(tree.root.findByProps({testID:'driver-camera-car'}));
    assert.equal(tree.root.findByProps({id:'driver-vehicle'}).props.paint['icon-opacity'],0);
    assert.equal(tree.root.findByProps({id:'driver-vehicle-unoriented'}).props.layout['icon-image'],'vima-drive-white');
    assert.equal(stops().at(-1)[1].duration,0);
    const moving = state('IN_PROGRESS', 4);
    moving.profile={...moving.profile,vehicle:{...moving.profile.vehicle,color:'Azul Marino'}};
    moving.assignment!.journey={destination:pickup,route};
    moving.location={coordinate:[-99.89,19.8],receivedAt:Date.now()};
    await h.act(async () => tree.update(element(moving, 180)));
    assert.deepEqual(stops().at(-1)[1].center, moving.location!.coordinate);
    assert.equal(stops().at(-1)[1].pitch,60);
    assert.equal(stops().at(-1)[1].bearing,90);
    assert.equal(tree.root.findByProps({id:'driver-vehicle-unoriented'}).props.layout['icon-image'],'vima-drive-blue');
    assert.ok(tree.root.findByProps({testID:'driver-camera-car'}));
    const moved = state('IN_PROGRESS', 5);
    moved.location = { coordinate: [-99.88, 19.79], receivedAt: Date.now() };
    await h.act(async () => tree.update(element(moved, 180)));
    assert.deepEqual(stops().at(-1)[1].center, moved.location!.coordinate);
    assert.equal(tree.root.findByType('MapLibreCamera' as never), camera);
    assert.equal(flatten(tree.root.findByProps({ testID: 'driver-map-controls' }).props.style).bottom, 192);
    assert.equal(tree.root.findByProps({ testID: 'driver-map-controls' }).props.pointerEvents, 'box-none');
  } finally { await h.act(async () => tree.unmount()); }
});

test('Driver operational primary actions stay outside scroll and all existing secondary actions remain available', async () => {
  for (const themeName of ['light', 'dark']) for (const phase of ['ASSIGNED', 'ARRIVED_PICKUP', 'IN_PROGRESS']) {
    const h = createHarness({}, { themeName });
    const { DriverMapPanel } = h.load('src/features/driver/DriverMapPanel.tsx');
    const { DriverLifecycleControls } = h.load('src/features/driver/DriverLifecycleControls.tsx');
    const snapshot = state(phase); const commands: unknown[] = []; const heights: number[] = [];
    const life = { assignment: snapshot.assignment, busy: false, queued: 0, onCommand: (c: unknown) => commands.push(c), onSync() {} };
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(React.createElement(DriverMapPanel, { state: snapshot, configured: true, connection: 'online',
      busy: false, error: 'Conexión inestable', retryAvailable: true, onAvailable() {}, onOffline() {}, onCancelAssignment() {}, onRetry() {},
      onMinimumHeight: (height: number) => heights.push(height),
      lifecycleControls: React.createElement(DriverLifecycleControls, { ...life, section: 'primary' }),
      lifecycleSecondary: React.createElement(DriverLifecycleControls, { ...life, section: 'secondary' }) })); });
    try {
      const critical = tree.root.findByProps({ testID: 'driver-critical-region' });
      const labels = critical.findAllByType('Pressable' as never).map(n => n.props.accessibilityLabel);
      assert.ok(labels.includes(phase === 'ASSIGNED' ? 'Llegué' : phase === 'ARRIVED_PICKUP' ? 'Iniciar viaje' : 'Finalizar viaje'));
      assert.ok(labels.includes('Reintentar acción'));
      assert.equal(critical.findAllByType('ScrollView' as never).length, 0);
      const secondary = tree.root.findByProps({ testID: 'driver-operational-secondary' });
      assert.ok(secondary.findAllByType('Pressable' as never).some(n => n.props.accessibilityLabel === 'Sincronizar viaje'));
      await act(async () => {
        tree.root.findByProps({ testID: 'driver-operational-summary' }).props.onLayout({ nativeEvent: { layout: { height: 60 } } });
        critical.props.onLayout({ nativeEvent: { layout: { height: 180 } } });
      });
      assert.equal(heights.at(-1), 304);
      assert.equal(critical.findAll(n => n.props.accessibilityRole === 'alert').length, 1);
    } finally { await act(async () => tree.unmount()); h.client.clear(); }
  }
});

test('QA tools retain a private route and DevMenu; no normal account overlay can intercept the map', () => {
  const gate = readFileSync('src/dev/LiveAccountGate.tsx', 'utf8');
  assert.doesNotMatch(gate, /Cuenta QA \/ cambiar modo|position: 'absolute'/);
  assert.match(gate, /registerDevMenuItems/);
  assert.match(gate, /useState\(accountTools\)/);
  assert.match(readFileSync('app/qa/account.tsx', 'utf8'), /EXPO_PUBLIC_VIMA_VARIANT === 'qa'/);
});

test('Driver displays and speaks each leg on the first fix before moving', async()=>{
  const said:string[]=[];
  const h=createMapHarness({reduced:true,externalOverrides:{'expo-speech':{
    speak:(message:string)=>said.push(message), stop:async()=>{},
  }}});
  const {VoiceGuide}=h.load('src/features/driver/VoiceGuide.tsx');
  const enable=()=>{};
  const element=(phase:string)=>{
    const snapshot=state(phase);
    snapshot.location={coordinate:[-99.89,19.8],receivedAt:Date.now()};
    const feature={...route,properties:{vimaTurns:JSON.stringify([{offset:523,point:[-99.885,19.8],turn:'turnRight',street:'Avenida Central'}])}};
    return React.createElement(VoiceGuide,{key:phase,state:snapshot,route:feature,active:true,enabled:true,setEnabled:enable});
  };
  const tree:ReactTestRenderer=await h.render(element('ASSIGNED'));
  try{
    await h.flush();
    assert.match(JSON.stringify(tree.toJSON()),/Hacia la recogida/);
    assert.match(JSON.stringify(tree.toJSON()),/Avenida Central/);
    await h.act(async()=>tree.update(element('IN_PROGRESS')));
    await h.flush();
    assert.match(JSON.stringify(tree.toJSON()),/Hacia el destino/);
    assert.equal(said.length,2);
    assert.match(said[0]!,/recoger al pasajero.*Avenida Central/);
    assert.match(said[1]!,/Viaje iniciado.*Avenida Central/);
  }finally{await h.act(async()=>tree.unmount());}
});

test('camera preserves street context for tiny fits, including date line, without cropping long trips', () => {
  for (const delta of [0, 0.0001]) {
    const [w,s,e,n] = cameraBounds([[-99,19],[-99+delta,19]]);
    assert.ok(e-w > 0.0018 && n-s > 0.0017);
    assert.ok(Math.abs((w+e)/2+99-delta/2)<1e-8);
  }
  const [west,,east] = cameraBounds([[179.9999,0],[-179.9999,0]]);
  assert.ok(west > 179 && east < -179);
  const far = [[-99,19],[-98,19]] as const;
  assert.deepEqual(cameraBounds(far),rawBounds(far));
});

test('arrival requires remaining route and actual target proximity, not an adjacent street', () => {
  const h = createMapHarness();
  const { approachMeters } = h.load('src/map/useApproach.ts');
  const goal = [-99.88,19.79];
  assert.ok(approachMeters(route,[-99.88014,19.79014],goal) <= 30);
  assert.equal(approachMeters(route,[-99.89,19.8],[-99.89,19.8]), undefined);
  assert.equal(approachMeters(route,goal,[-99.89,19.8]), undefined);
  assert.equal(approachMeters(route,[-99.88,19.7905],goal), undefined);
});

test('driver arrival uses two cues once, expires on stale GPS and honors final turn', async () => {
  const said:string[]=[];
  const h=createMapHarness({reduced:true,externalOverrides:{'expo-speech':{
    speak:(message:string)=>said.push(message),stop:async()=>{},
  }}});
  const {VoiceGuide}=h.load('src/features/driver/VoiceGuide.tsx');
  const element=(meters:number,age=0,turn=false)=>{
    const snapshot=state('IN_PROGRESS');
    snapshot.location={coordinate:[-99.88014,19.79014],receivedAt:Date.now()-age};
    const feature=turn ? {...route,properties:{vimaTurns:JSON.stringify([{offset:2045,point:[-99.88,19.79],turn:'turnRight'}])}} : route;
    return React.createElement(VoiceGuide,{state:snapshot,route:feature,active:true,enabled:true,setEnabled:()=>{},approaching:meters});
  };
  const tree:ReactTestRenderer=await h.render(element(66));
  try {
    await h.flush();
    for(const m of [55,22,21]) await h.act(async()=>tree.update(element(m)));
    assert.equal(said.length,2);
    assert.match(said[1]!,/Destino cercano/);
    assert.match(JSON.stringify(tree.toJSON()),/Destino cerca/);
    await h.act(async()=>tree.update(element(22,11000)));
    assert.match(JSON.stringify(tree.toJSON()),/Esperando GPS/);
    await h.act(async()=>tree.update(element(22,0,true)));
    assert.match(JSON.stringify(tree.toJSON()),/Gira a la derecha/);
  } finally { await h.act(async()=>tree.unmount()); }
});

test('arrival pin stays anchored with a static beacon when motion is reduced',async()=>{
  for (const reduced of [true,false]) {
    const h=createMapHarness({reduced});
    const {MapPlacePin}=h.load('src/map/MapPlacePin.tsx');
    const element=(nearby:boolean)=>React.createElement(MapPlacePin,{nearby,kind:'destination',place:{coordinate:[-99.88,19.79]}});
    const tree:ReactTestRenderer=await h.render(element(false));
    try {
      assert.equal(tree.root.findAllByProps({testID:'arrival-beacon'}).length,0);
      await h.act(async()=>tree.update(element(true)));
      const marker=tree.root.findByType('MapLibreMarker' as never);
      assert.deepEqual(marker.props.lngLat,[-99.88,19.79]);
      assert.equal(marker.props.anchor,'bottom');
      assert.ok(tree.root.findByProps({testID:'arrival-beacon'}));
      assert.equal(tree.root.findAllByProps({testID:'arrival-pulse'}).length>0,!reduced);
    } finally {await h.act(async()=>tree.unmount());}
  }
});
