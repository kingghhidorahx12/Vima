import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import type { ReactTestRenderer } from 'react-test-renderer';

const require = createRequire(import.meta.url);
// Native doubles verify the MapLibre boundary, not physical Fabric/tile rendering.
const { createMapHarness } = require('./support/map-renderer.cjs');
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test('the native map can finish loading without inserting additional images or layers', async () => {
  const h = createMapHarness({ reduced: true });
  const { VimaMap } = h.load('src/map/VimaMap.tsx');
  function StartupMap() {
    const [ready, setReady] = React.useState(false);
    return React.createElement(VimaMap, {
      onDidFinishLoadingMap: () => setReady(true),
      homeLandmarks: ready, // Exercise the previous startup prop to guard the removed native injection.
    });
  }
  const tree: ReactTestRenderer = await h.render(React.createElement(StartupMap));
  try {
    const map = tree.root.findByType('MapLibreMap' as never);
    const nativeMap = map.instance;
    await h.act(async () => map.props.onDidFinishLoadingMap());
    assert.equal(tree.root.findByType('MapLibreMap' as never).instance, nativeMap);
    assert.equal(tree.root.findAllByType('MapLibreImages' as never).length, 0);
    assert.equal(tree.root.findAllByType('MapLibreLayer' as never).length, 0);
  } finally {
    await h.act(async () => tree.unmount());
  }
});

test('Home briefly credits the bundled map sources and dismisses the notice when the map is touched', async () => {
  const h = createMapHarness();
  const { VimaMap } = h.load('src/map/VimaMap.tsx');
  let touches = 0;
  const scene = (ready: boolean) => React.createElement(VimaMap, {
    compactCredits: { top: 44, ready }, onTouchStart: () => { touches += 1; },
  });
  const tree: ReactTestRenderer = await h.render(scene(false));
  const nativeMap = () => tree.root.findByType('MapLibreMap' as never);
  const notices = () => tree.root.findAll(node => node.props.testID === 'map-source-notice');
  try {
    assert.equal(nativeMap().props.logo, false);
    assert.equal(nativeMap().props.attribution, false);
    assert.equal(notices().length, 0);
    await h.act(async () => tree.update(scene(true)));
    assert.equal(notices().length, 1);
    assert.equal(notices()[0]!.findAll(node => node.props.accessibilityRole === 'link').length, 2);
    await h.act(async () => nativeMap().props.onTouchStart({}));
    assert.equal(touches, 1);
    assert.equal(notices().length, 0);
  } finally {
    await h.act(async () => tree.unmount());
  }
});

test('MapLibre owns one persistent map, camera fit, Vima pins and route layers', async () => {
  const h = createMapHarness({ reduced: true });
  const { VimaMap } = h.load('src/map/VimaMap.tsx');
  const { Camera } = h.load('src/map/Camera.tsx');
  const { RouteLayer } = h.load('src/map/RouteLayer.tsx');
  const { PassengerMapPin, PassengerUserLocation } = h.load('src/features/passenger/PassengerMapPin.tsx');
  const place = { id: 'p', name: 'Place', address: '', coordinate: [-99, 19] };
  const route = { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString',
    coordinates: [[[-99, 19], [-98, 20]], [[-97, 21], [-96, 22]]] } };
  const target = { coordinates: [[-99, 19], [-96, 22]], padding: { bottom: 320, top: 20 } };
  const scene = () => React.createElement(VimaMap, null,
    React.createElement(Camera, { target, motion: { duration: 300, easing: 'ease' } }),
    React.createElement(PassengerMapPin, { place, kind: 'origin' }),
    React.createElement(PassengerMapPin, { place: { ...place, id: 'd' }, kind: 'destination' }),
    React.createElement(PassengerUserLocation, { place }),
    React.createElement(RouteLayer, { id: 'r', data: route, activeTone: 'greenDark', state: 'active',
      appearance: { width: 4, opacity: 1, cap: 'round', join: 'round' }, reveal: false }));
  const tree: ReactTestRenderer = await h.render(scene());
  const nativeMap = tree.root.findByType('MapLibreMap' as never).instance;
  assert.equal(tree.root.findByType('MapLibreMap' as never).props.mapStyle,
    h.load('src/map/basemap.ts').passengerBasemap);
  assert.deepEqual(h.calls.find((call: unknown[]) => call[0] === 'setStop')?.[1],
    { bounds: [-99, 19, -96, 22], padding: { bottom: 320, top: 20 }, zoom: undefined,
      pitch: undefined, bearing: undefined, duration: 0 });
  const pins = tree.root.findAllByType('MapLibreMarker' as never);
  assert.equal(pins.length, 3);
  assert.equal(pins[0]!.props.anchor, 'center');
  assert.equal(pins[1]!.props.anchor, 'bottom');
  assert.deepEqual(pins[0]!.props.lngLat, [-99, 19]);
  for (const [index, pin] of pins.slice(0,2).entries()) {
    const art = pin.findByProps({testID:'vima-pin-art'});
    const head=pin.findByProps({testID:'vima-pin-head'}).props.style;
    assert.equal(head.width,22);
    assert.equal(head.borderBottomRightRadius,index===0?11:2);
    assert.equal(head.backgroundColor,index===0?'#111416':'#008861');
    assert.equal(art.props.style.height, 36);
    assert.equal(pin.find(n => typeof n.type === 'function' && n.type.name === 'PinArt').props.origin, index === 0);
  }
  const line = tree.root.findAllByType('MapLibreLayer' as never).find(layer => layer.props.id === 'r')!.props;
  assert.equal(line.type, 'line');
  assert.equal(line.paint['line-width'], 4);
  const halo = tree.root.findAllByType('MapLibreLayer' as never).find(layer => layer.props.id === 'r-halo')!.props;
  assert.equal(halo.paint['line-color'], '#FFFFFF');
  assert.ok(halo.paint['line-width'] > line.paint['line-width']);
  const routeSource = tree.root.findByType('MapLibreSource' as never).props;
  assert.equal(routeSource.id, 'r-source');
  assert.equal(JSON.parse(routeSource.data).geometry.type, 'MultiLineString');
  await h.act(async () => tree.update(scene()));
  assert.equal(tree.root.findByType('MapLibreMap' as never).instance, nativeMap);
  assert.equal(h.calls.filter((c: unknown[]) => c[0] === 'mount' && c[1] === 'MapLibreMap').length, 1);
  await h.act(async () => tree.unmount());
});

test('approved camera motion reaches MapLibre while Reduced Motion stays immediate', async () => {
  const h = createMapHarness();
  const { VimaMap } = h.load('src/map/VimaMap.tsx');
  const { Camera } = h.load('src/map/Camera.tsx');
  const tree: ReactTestRenderer = await h.render(React.createElement(VimaMap, null,
    React.createElement(Camera, { target: { center: [-99, 19], zoom: 14 },
      motion: { duration: 300, easing: 'ease' } })));
  assert.deepEqual(h.calls.find((call: unknown[]) => call[0] === 'setStop')?.[1],
    { center: [-99, 19], padding: undefined, zoom: 14, pitch: undefined, bearing: undefined,
      duration: 300, easing: 'ease' });
  await h.act(async () => tree.unmount());
});

test('compass resets only bearing, without center/zoom/padding commands or replay', async () => {
  for (const reduced of [false, true]) {
    const h = createMapHarness({ reduced });
    const { Camera } = h.load('src/map/Camera.tsx');
    const scene = (northRequest?: number) => React.createElement(Camera, {
      mode: 'user-controlled', target: { center: [-99, 19], zoom: 15, padding: { top: 72, bottom: 320 } }, northRequest,
    });
    const tree: ReactTestRenderer = await h.render(scene());
    assert.equal(h.calls.filter((c: unknown[]) => c[0] === 'setStop').length, 0);
    await h.act(async () => tree.update(scene(1)));
    assert.deepEqual(h.calls.filter((c: unknown[]) => c[0] === 'setStop').map((c: unknown[]) => c[1]),
      [reduced ? { bearing: 0, duration: 0 } : { bearing: 0, duration: 420, easing: 'ease' }]);
    await h.act(async () => tree.update(scene(1)));
    assert.equal(h.calls.filter((c: unknown[]) => c[0] === 'setStop').length, 1);
    await h.act(async () => tree.unmount());
  }
});

test('a reviewing fit is the only camera stop and supplies Android easing with the approved 420 ms', async () => {
  const h = createMapHarness();
  const { Camera } = h.load('src/map/Camera.tsx');
  const target = (zoom: number) => ({ center: [-99, 19], zoom, padding: { top: 68 } });
  const fitRoute = { sequence: 1, coordinates: [[-99, 19], [-98, 20]], padding: { top: 115, bottom: 310 } };
  const scene = (zoom: number, fit?: typeof fitRoute) => React.createElement(Camera,
    { target: target(zoom), mode: 'user-controlled', fitRoute: fit });
  const tree: ReactTestRenderer = await h.render(scene(14));
  const stops = () => h.calls.filter((call: unknown[]) => call[0] === 'setStop');
  assert.equal(stops().length, 0);
  await h.act(async () => tree.update(scene(10, fitRoute)));
  assert.deepEqual(stops().map((stop: unknown[]) => stop[1]), [{ bounds: [-99, 19, -98, 20],
    padding: fitRoute.padding, duration: 420, easing: 'ease' }]);
  await h.act(async () => tree.update(scene(11, fitRoute)));
  assert.equal(stops().length, 1); // A later target/layout update cannot snap over the fit.
  await h.act(async () => tree.unmount());
});

test('MapLibre vehicle pose flows through animated GeoJSON without React pose renders', async () => {
  const h = createMapHarness();
  const { VimaMap } = h.load('src/map/VimaMap.tsx');
  const { VehicleLayer } = h.load('src/map/VehicleLayer.tsx');
  h.poses.set({ coordinate: [-99, 19], heading: 350 });
  let renders = 0;
  const tree: ReactTestRenderer = await h.render(React.createElement(VimaMap, null,
    React.createElement(React.Profiler, { id: 'vehicle', onRender: () => { renders++; } },
      React.createElement(VehicleLayer, { id: 'vehicle', kind: 'circle', sample: h.sample,
        appearance: { radius: 12, color: '#0B0F0E', strokeWidth: 1, strokeColor: '#FFFFFF' } }))));
  const source = tree.root.findByType('MapLibreSource' as never);
  assert.deepEqual(JSON.parse(source.props.data).geometry.coordinates, [-99, 19]);
  assert.equal(tree.root.findByType('MapLibreLayer' as never).props.paint['circle-radius'], 12);
  const afterMount = renders;
  h.poses.set({ coordinate: [-98, 20], heading: 10 });
  await h.flush();
  assert.equal(renders, afterMount);
  await h.act(async () => tree.unmount());
});

test('map viewport clips native markers and Search locks camera while hiding only prior presentation', async () => {
  const h = createMapHarness({ reduced: true });
  const { VimaMap } = h.load('src/map/VimaMap.tsx');
  const { MapViewportClip } = h.load('src/map/MapViewportClip.tsx');
  const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
  const origin = { id: 'origin', name: 'Origen', address: '', coordinate: [-99, 19] };
  const destination = { id: 'destination', name: 'Destino', address: '', coordinate: [-98, 20] };
  const route = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[-99, 19], [-98, 20]] } };
  const quote = { origin, destination, route };
  const config = { viewport: () => ({ center: [-99, 19], zoom: 14 }), route: { width: 4, opacity: 1 },
    vehicle: { radius: 12, color: '#000' } };
  const scene = (locked: boolean, sheetHeight: number, mode = 'automatic') => React.createElement(MapViewportClip, null,
    React.createElement(VimaMap, null, React.createElement(PassengerMap,
      { quote, origin, destination, currentLocation: origin, home: false, ready: true,
        searchPresentationActive: locked, cameraMode: mode, sheetHeight, config })));
  const tree: ReactTestRenderer = await h.render(scene(true, 300));
  const map = tree.root.findByType('MapLibreMap' as never).instance;
  assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'setStop').length, 0);
  assert.equal(tree.root.findAllByType('MapLibreMarker' as never).length, 1);
  assert.equal(tree.root.findAllByType('MapLibreSource' as never).length, 0);
  assert.ok(tree.root.findAllByType('View' as never).some((view) =>
    [view.props.style].flat(Infinity).some((part: { overflow?: string }) => part?.overflow === 'hidden')));
  assert.match(readFileSync('src/features/trip/RideShell.tsx', 'utf8'), /<MapViewportClip style={mapViewportStyle}><VimaMap/);
  await h.act(async () => tree.update(scene(true, 420)));
  assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'setStop').length, 0);
  await h.act(async () => tree.update(scene(false, 420)));
  assert.equal(tree.root.findByType('MapLibreMap' as never).instance, map);
  assert.equal(tree.root.findAllByType('MapLibreMarker' as never).length, 2);
  assert.equal(tree.root.findAllByType('MapLibreSource' as never).length, 2);
  const fits = h.calls.filter((call: unknown[]) => call[0] === 'setStop').length;
  await h.act(async () => tree.update(scene(false, 500, 'user-controlled')));
  assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'setStop').length, fits);
  await h.act(async () => tree.unmount());
});

test('Passenger origin replaces coincident blue location once and survives quote updates', async () => {
  const h = createMapHarness({ reduced: true });
  const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
  const currentLocation = { id: 'current', name: 'Actual', address: '', coordinate: [-99, 19] };
  const origin = { id: 'draft-origin', name: 'Origen', address: '', coordinate: [-99, 19] };
  const destination = { id: 'destination', name: 'Destino', address: '', coordinate: [-98, 20] };
  const config = { viewport: () => ({ center: [-99, 19], zoom: 14 }), route: { width: 4, opacity: 1 },
    vehicle: { radius: 12, color: '#000' } };
  const route = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [origin.coordinate, destination.coordinate] } };
  const scene = (home: boolean, searching: boolean, quoteId?: string, chosenOrigin = origin) =>
    React.createElement(PassengerMap, { origin: chosenOrigin, destination, currentLocation,
      quote: quoteId ? { id: quoteId, origin: { ...origin, id: `quote-${quoteId}`, coordinate: [...origin.coordinate] },
        destination, route: { ...route, id: quoteId } } : undefined,
      home, searchPresentationActive: searching, ready: true, sheetHeight: 300, config });
  const tree: ReactTestRenderer = await h.render(scene(true, false));
  const markers = () => tree.root.findAllByType('MapLibreMarker' as never);
  const ids = () => markers().map(marker => marker.props.id);
  assert.deepEqual(ids(), ['passenger-user-location', 'passenger-destination-pin']);
  await h.act(async () => tree.update(scene(false, true)));
  assert.deepEqual(ids(), ['passenger-user-location']);
  await h.act(async () => tree.update(scene(false, false)));
  assert.deepEqual(ids(), ['passenger-origin-pin', 'passenger-destination-pin']);
  const originMarker = markers().find(marker => marker.props.id === 'passenger-origin-pin')!.instance;
  const markerMounts = h.calls.filter((call: unknown[]) => call[0] === 'mount' && call[1] === 'MapLibreMarker').length;
  await h.act(async () => tree.update(scene(false, false, 'first')));
  await h.act(async () => tree.update(scene(false, false, 'renewed')));
  assert.deepEqual(ids(), ['passenger-origin-pin', 'passenger-destination-pin']);
  assert.equal(markers().find(marker => marker.props.id === 'passenger-origin-pin')!.instance, originMarker);
  assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'mount' && call[1] === 'MapLibreMarker').length, markerMounts);
  await h.act(async () => tree.update(scene(false, false, 'renewed',
    { ...origin, id: 'manual', coordinate: [-99.01, 19] })));
  assert.deepEqual(ids(), ['passenger-user-location', 'passenger-origin-pin', 'passenger-destination-pin']);
  assert.deepEqual(markers().find(marker => marker.props.id === 'passenger-origin-pin')!.props.lngLat, [-99.01, 19]);
  await h.act(async () => tree.unmount());
});

test('Passenger removes cancelled geometry, keeps no route while waiting and renders only the new quote after Search', async () => {
  const h = createMapHarness({ reduced: true });
  const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
  const origin = { id: 'origin', name: 'Origen', address: '', coordinate: [-99, 19] };
  const oldDestination = { id: 'old', name: 'Anterior', address: '', coordinate: [-98, 20] };
  const destination = { id: 'new', name: 'Actual', address: '', coordinate: [-97, 21] };
  const route = (end: typeof destination) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [origin.coordinate, end.coordinate] } });
  const oldQuote = { origin, destination: oldDestination, route: route(oldDestination) };
  const newQuote = { origin, destination, route: route(destination) };
  const config = { viewport: () => ({ center: origin.coordinate, zoom: 14 }), route: { width: 4, opacity: 1 } };
  const scene = (quote: unknown, search = false) => React.createElement(PassengerMap, {
    quote, origin, destination, home: false, ready: true, sheetHeight: 300, searchPresentationActive: search, config,
  });
  const source = () => tree.root.findAllByType('MapLibreSource' as never).filter(n => n.props.id === 'passenger-route-source');
  const tree: ReactTestRenderer = await h.render(scene(oldQuote));
  try {
    assert.deepEqual(JSON.parse(source()[0]!.props.data).geometry.coordinates, oldQuote.route.geometry.coordinates);
    await h.act(async () => tree.update(scene(undefined, true))); assert.equal(source().length, 0);
    await h.act(async () => tree.update(scene(undefined))); assert.equal(source().length, 0);
    await h.act(async () => tree.update(scene(newQuote)));
    assert.deepEqual(JSON.parse(source()[0]!.props.data).geometry.coordinates, newQuote.route.geometry.coordinates);
    assert.notDeepEqual(JSON.parse(source()[0]!.props.data).geometry.coordinates, oldQuote.route.geometry.coordinates);
  } finally { await h.act(async () => tree.unmount()); }
});

test('pin entrance follows coordinate changes, not quote-style place object replacements', async () => {
  const h = createMapHarness({ reduced: false });
  const { PassengerMapPin } = h.load('src/features/passenger/PassengerMapPin.tsx');
  const place = { id: 'draft', name: 'Origen', address: '', coordinate: [-99, 19] };
  const scene = (id: string, coordinate: number[]) => React.createElement(PassengerMapPin,
    { place: { ...place, id, coordinate }, kind: 'origin' });
  const tree: ReactTestRenderer = await h.render(scene('draft', [-99, 19]));
  const marker = tree.root.findByType('MapLibreMarker' as never).instance;
  const timings = () => h.calls.filter((call: unknown[]) => call[0] === 'timing').length;
  const initialTimings = timings();
  await h.act(async () => tree.update(scene('quote-1', [-99, 19])));
  await h.act(async () => tree.update(scene('quote-2', [-99, 19])));
  assert.equal(timings(), initialTimings);
  assert.equal(tree.root.findByType('MapLibreMarker' as never).instance, marker);
  assert.equal(tree.root.findByType('MapLibreMarker' as never).props.id, 'passenger-origin-pin');
  await h.act(async () => tree.update(scene('edited', [-99.01, 19])));
  assert.ok(timings() > initialTimings);
  assert.equal(tree.root.findByType('MapLibreMarker' as never).instance, marker);
  await h.act(async () => tree.unmount());
});

test('explicit Recenter works during Search lock without automatic refit', async () => {
  const h = createMapHarness({ reduced: true });
  const { Camera } = h.load('src/map/Camera.tsx');
  const scene = (sequence?: number, bottom = 300) => React.createElement(Camera, {
    mode: 'search-locked', target: { center: [-99, 19], padding: { bottom } },
    recenter: sequence ? { coordinate: [-99.5, 19.5], sequence, zoom: 16 } : undefined,
  });
  const tree: ReactTestRenderer = await h.render(scene());
  assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'setStop').length, 0);
  await h.act(async () => tree.update(scene(undefined, 450)));
  assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'setStop').length, 0);
  await h.act(async () => tree.update(scene(1, 450)));
  assert.deepEqual(h.calls.filter((call: unknown[]) => call[0] === 'setStop').at(-1)?.[1],
    { center: [-99.5, 19.5], zoom: 16, padding: { bottom: 450 }, duration: 0 });
  await h.act(async () => tree.unmount());
});

test('normal Home and recenter use the measured search boundary while route-fit keeps its padding', async () => {
  const h = createMapHarness({ reduced: true });
  const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
  const origin = { id: 'origin', name: 'Origen', address: '', coordinate: [-99, 19] };
  const destination = { id: 'destination', name: 'Destino', address: '', coordinate: [-98, 20] };
  const route = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [origin.coordinate, destination.coordinate] } };
  const config = { viewport: () => ({ center: origin.coordinate, padding: { top: 16, bottom: 20 } }),
    route: { width: 4, opacity: 1 }, vehicle: { radius: 12, color: '#000' } };
  const scene = (home: boolean, sequence?: number, fit = false) => React.createElement(PassengerMap, {
    origin, destination: home ? null : destination, quote: fit ? { origin, destination, route } : undefined,
    home, ready: true, sheetHeight: 300, topOcclusion: 72, homeBottomOcclusion: home ? 418 : undefined, config,
    cameraMode: fit ? 'user-controlled' : 'automatic',
    recenter: sequence ? { coordinate: origin.coordinate, sequence } : undefined,
    fitRoute: fit ? { sequence: 1, coordinates: [origin.coordinate, destination.coordinate] } : undefined,
  });
  const tree: ReactTestRenderer = await h.render(scene(true));
  const stops = () => h.calls.filter((call: unknown[]) => call[0] === 'setStop').map((call: unknown[]) => call[1] as {
    padding: { top: number; bottom: number; left?: number; right?: number }; bounds?: number[] });
  assert.equal(stops()[0]!.padding.top, 72);
  assert.equal(stops()[0]!.padding.bottom, 438); // Base 20 + the actual 418 dp search/sheet footprint.
  await h.act(async () => tree.update(scene(true, 1)));
  assert.deepEqual(stops().at(-1)!.padding, stops()[0]!.padding);
  await h.act(async () => tree.update(scene(false, 2)));
  assert.equal(stops().at(-1)!.padding.bottom, 348); // Prior non-Home recenter remains unchanged.
  await h.act(async () => tree.update(scene(false, undefined, true)));
  const fitted = stops().at(-1)!;
  assert.ok(fitted.bounds);
  assert.equal(fitted.padding.bottom, 20 + 300 +  // No 28 dp center offset in route-fit.
    h.load('src/features/passenger/mapCameraFootprint.ts').passengerPinClearance.bottom);
  await h.act(async () => tree.unmount());
});

test('confirmed route fit includes full geometry and useful viewport padding without replaying', async () => {
  for (const reduced of [false, true]) {
    const h = createMapHarness({ reduced });
    const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
    const origin = { id: 'origin', name: 'Origen', address: '', coordinate: [-99, 19] };
    const destination = { id: 'destination', name: 'Destino', address: '', coordinate: [-98, 20] };
    const route = { type: 'Feature', properties: {}, geometry: { type: 'LineString',
      coordinates: [[-99, 19], [-99.4, 20.2], [-98, 20]] } };
    const config = { viewport: () => ({ center: [-99, 19], padding: { top: 16, bottom: 20 } }),
      route: { width: 4, opacity: 1 }, vehicle: { radius: 12, color: '#000' } };
    const scene = (sequence?: number) => React.createElement(PassengerMap, { origin, destination,
      quote: { origin, destination, route }, home: false, ready: true, sheetHeight: 310, config,
      cameraMode: 'user-controlled', fitRoute: sequence ? { sequence, coordinates: [origin.coordinate,
        ...route.geometry.coordinates, destination.coordinate] } : undefined });
    const tree: ReactTestRenderer = await h.render(scene());
    assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'setStop').length, 0);
    await h.act(async () => tree.update(scene(1)));
    const stop = h.calls.filter((call: unknown[]) => call[0] === 'setStop').at(-1)?.[1] as {
      bounds: number[]; padding: { top: number; bottom: number; left: number; right: number };
      duration: number; easing?: string };
    assert.ok(stop.bounds.every((value, index) => Math.abs(value - [-99.4, 19, -98, 20.2][index]!) < 1e-9));
    assert.ok(stop.padding.top > 16); // Bottom-anchored pin and its entrance stay below top chrome.
    assert.ok(stop.padding.bottom > 330); // Pin tip remains above the sheet.
    assert.ok(stop.padding.left >= 20); // Pin clearance remains protected.
    assert.equal(stop.padding.left, stop.padding.right);
    assert.equal(stop.duration, reduced ? 0 : 420);
    assert.equal(stop.easing, reduced ? undefined : 'ease');
    await h.act(async () => tree.update(scene(1)));
    assert.equal(h.calls.filter((call: unknown[]) => call[0] === 'setStop').length, 1);
    await h.act(async () => tree.unmount());
  }
});

test('Orbis layers remain absent without display key and use vector sources when enabled', async () => {
  const h = createMapHarness({ reduced: true });
  const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
  const place = { id: 'p', name: 'P', address: '', coordinate: [-99, 19] };
  const config = { viewport: () => ({ center: [-99, 19] }), route: { width: 4, opacity: 1 },
    vehicle: { radius: 12, color: '#000' } };
  const scene = (available: boolean) => React.createElement(PassengerMap, { origin: place,
    destination: null, home: true, ready: true, sheetHeight: 300, config,
    displayKeyAvailable: available, layers: { traffic: true, incidents: true } });
  const tree: ReactTestRenderer = await h.render(scene(false));
  assert.equal(tree.root.findAllByType('MapLibreVectorSource' as never).length, 0);
  await h.act(async () => tree.update(scene(true)));
  const sources = tree.root.findAllByType('MapLibreVectorSource' as never);
  assert.equal(sources.length, 2);
  await h.act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); });
  const roads = tree.root.findAllByType('MapLibreLayer' as never).filter(layer =>
    ['vima-traffic-flow-lines', 'vima-incident-lines'].includes(layer.props.id));
  const { featureFilter } = require('@maplibre/maplibre-gl-style-spec');
  const classify = (properties: Record<string, unknown>) => tree.root.findAllByType('MapLibreLayer' as never)
    .filter(n => n.props['source-layer'] === 'Traffic flow' &&
      featureFilter(n.props.filter, 'filter').filter({zoom: 16}, {properties})).map(n => n.props.beforeId);
  assert.deepEqual(classify({relative_speed: 0.7}), ['traffic-top-clear']);
  assert.deepEqual(classify({relative_speed: 0.4}), ['traffic-top-slow']);
  assert.deepEqual(classify({relative_speed: 0.39}), ['traffic-top-severe']);
  assert.deepEqual(classify({relative_speed: 1, road_closure: true}), ['traffic-top-severe']);
  assert.deepEqual(classify({}), []);
  assert.equal(roads.length, 2);
  const stack = tree.root.findAllByType('MapLibreLayer' as never);
  assert.deepEqual(stack.filter(n => n.props.id.startsWith('traffic-top-')).map(n => n.props.id),
    ['traffic-top-clear','traffic-top-slow','traffic-top-severe','traffic-top-points']);
  assert.deepEqual(stack.filter(n => n.props['source-layer'] && n.props.type === 'line').map(n => n.props.beforeId),
    ['traffic-top-clear','traffic-top-slow','traffic-top-severe','traffic-top-slow','traffic-top-severe']);
  assert.ok(sources.every(n => n.props.maxzoom === 15));
  for (const road of roads) {
    assert.equal(road.props.paint['line-opacity'], 1);
    assert.equal(road.props.layout['line-join'], 'round');
    const width = road.props.paint['line-width'];
    assert.deepEqual(width[2], ['zoom']);
    assert.deepEqual(road.props.paint['line-offset'][2], ['zoom']);
    assert.ok(JSON.stringify(width).includes('part_of_two_way_road'));
  }
  assert.ok(sources.every((source) => source.props.tiles[0].includes('part_of_two_way_road')));
  assert.deepEqual(tree.root.findAllByType('MapLibreLayer' as never).map((layer) => layer.props['source-layer']).filter(Boolean),
    ['Traffic flow', 'Traffic flow', 'Traffic flow', 'Traffic incident flow', 'Traffic incident flow', 'Traffic incident points', 'Traffic incident points']);
  await h.act(async () => tree.unmount());
});

test('Traffic toggling preserves blue route, casing and geometry with and without Reduced Motion', async () => {
  for (const reduced of [false, true]) {
    const h = createMapHarness({ reduced });
    const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
    const origin = { id: 'o', name: 'Origen', address: '', coordinate: [-99, 19] };
    const destination = { id: 'd', name: 'Destino', address: '', coordinate: [-98, 20] };
    const route = { type: 'Feature', properties: {}, geometry: { type: 'LineString',
      coordinates: [[-99, 19], [-99.5, 19.5], [-98, 20]] } };
    const config = { viewport: () => ({ center: [-99, 19] }), route: { width: 4, opacity: 1 },
      vehicle: { radius: 12, color: '#000' } };
    const scene = (traffic: boolean) => React.createElement(PassengerMap, { origin, destination,
      quote: { origin, destination, route }, home: false, ready: true, sheetHeight: 300, config,
      displayKeyAvailable: true, layers: { traffic, incidents: true } });
    const tree: ReactTestRenderer = await h.render(scene(false));
    await h.act(async () => tree.update(scene(false))); // Settle initial reveal in the animation double.
    const source = () => tree.root.findAllByType('MapLibreSource' as never)
      .find(node => node.props.id === 'passenger-route-source')!;
    const before = source().props.data;
    const color = (data: string) => { const p = JSON.parse(data).properties; return [p.vimaRed, p.vimaGreen, p.vimaBlue]; };
    assert.deepEqual(color(before), [47, 128, 255]);
    assert.deepEqual(JSON.parse(before).geometry.coordinates, route.geometry.coordinates);
    await h.act(async () => tree.update(scene(true)));
    assert.deepEqual(JSON.parse(source().props.data).geometry, JSON.parse(before).geometry);
    assert.deepEqual(color(source().props.data), [47, 128, 255]);
    const layers = tree.root.findAllByType('MapLibreLayer' as never);
    const halo = layers.find(node => node.props.id === 'passenger-route-halo')!;
    const line = layers.find(node => node.props.id === 'passenger-route')!;
    assert.equal(halo.props.paint['line-color'], '#FFFFFF');
    assert.ok(halo.props.paint['line-width'] > line.props.paint['line-width']);
    const trafficIndex = layers.findIndex(node => node.props.id === 'vima-traffic-flow-lines');
    assert.ok(trafficIndex >= 0 && layers.indexOf(halo) > trafficIndex);
    assert.equal(layers.some(node => node.props.id === 'passenger-route-flow'), !reduced);
    await h.act(async () => tree.unmount());
  }
});

test('launch surface uses approved image and exits when map is ready', async () => {
  const h = createMapHarness({ reduced: true });
  const { VimaLaunchSurface } = h.load('src/motion/VimaLaunchSurface.tsx');
  const tree: ReactTestRenderer = await h.render(React.createElement(VimaLaunchSurface, { ready: false }));
  const images = tree.root.findAllByType('Image' as never);
  assert.equal(images.filter(n => n.props.accessibilityLabel === 'Vima').length, 1);
  assert.equal(images.find(n => n.props.testID === 'journey-landscape')?.props.accessible, false);
  await h.act(async () => tree.update(React.createElement(VimaLaunchSurface, { ready: true })));
  assert.equal(tree.root.findAllByType('View' as never)[0]!.props.pointerEvents, 'none');
  await h.act(async () => tree.unmount());
});

test('incident point taps normalize documented fields and stop map dismissal bubbling', async () => {
  const h = createMapHarness();
  const { IncidentLayer } = h.load('src/map/IncidentLayer.tsx');
  const selected: unknown[] = []; let stopped = false;
  const tree: ReactTestRenderer = await h.render(React.createElement(IncidentLayer, { onSelect: (value: unknown) => selected.push(value) }));
  const source = tree.root.findByType('MapLibreVectorSource' as never);
  source.props.onPress({ nativeEvent: { features: [{ geometry: { type: 'Point' }, properties: {
    icon_category_0: 'roadWorks', description_0: ' Obras ', magnitude_of_delay: 'minor', road_category: 'street',
  } }] }, stopPropagation: () => { stopped = true; } });
  assert.equal(stopped, true);
  assert.deepEqual(selected, [{ category: 'Obras', icon: 'work', description: 'Obras', severity: 'Tráfico lento' }]);
  const { incidentDetails } = h.load('src/map/incidentDetails.ts');
  assert.deepEqual(incidentDetails(null), { category: 'Incidente vial' });
  assert.deepEqual(incidentDetails({ icon_category_0: 'unknown', description_0: {}, magnitude_of_delay: 'undefined' }),
    { category: 'Incidente vial', description: undefined, severity: undefined });
  assert.deepEqual(incidentDetails({ icon_category_0: 'roadClosed', description_0: 'Road closure', magnitude_of_delay: 'major' }),
    { category: 'Vía cerrada', icon: 'route', description: 'Cierre vial', severity: 'Tráfico detenido' });
  assert.equal(incidentDetails({ icon_category_0: 'fog', description_0: 'Fog reported ahead' }).description, undefined);
  await h.act(async () => tree.unmount());
});

test('location animates only its outer ring, stops in background and remains opaque under Reduced Motion', async () => {
  for (const reduced of [false, true]) {
    const h = createMapHarness({ reduced }); const { PassengerUserLocation } = h.load('src/features/passenger/PassengerMapPin.tsx');
    const place = { id: 'p', coordinate: [0, 0] };
    const tree: ReactTestRenderer = await h.render(React.createElement(PassengerUserLocation, { place }));
    const core = tree.root.findAllByType('View' as never).find(node =>
      Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean)).backgroundColor ===
        h.load('src/design/themes/light.ts').lightTheme.roles.positiveStrong);
    assert.ok(core); assert.equal(Object.assign({}, ...[core.props.style].flat(Infinity).filter(Boolean)).opacity, 1);
    assert.equal(h.calls.some((c: unknown[]) => c[0] === 'repeat'), !reduced);
    const repeats = h.calls.filter((c: unknown[]) => c[0] === 'repeat').length;
    await h.act(async () => h.appState('background'));
    assert.equal(h.calls.filter((c: unknown[]) => c[0] === 'repeat').length, repeats);
    const before = h.calls.filter((c: unknown[]) => c[0] === 'cancelAnimation').length;
    await h.act(async () => tree.unmount());
    assert.ok(h.calls.filter((c: unknown[]) => c[0] === 'cancelAnimation').length > before);
  }
});

test('route reveals once then repeats a separate highlight; reduced/background disable repetition', async () => {
  for (const reduced of [false, true]) {
    const h = createMapHarness({ reduced }); const { RouteLayer } = h.load('src/map/RouteLayer.tsx');
    const data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[0, 0], [1, 0]] } };
    const scene = (active = true) => React.createElement(RouteLayer, { id: 'test', data, state: 'active', activeTone: 'greenDark', appearance: { width: 4, opacity: 1 }, active });
    const tree: ReactTestRenderer = await h.render(scene());
    assert.equal(h.calls.some((c: unknown[]) => c[0] === 'repeat'), !reduced);
    assert.equal(tree.root.findAllByType('MapLibreSource' as never).length, reduced ? 1 : 2);
    const mounts = h.calls.filter((c: unknown[]) => c[0] === 'mount').length;
    await h.act(async () => tree.update(scene(false)));
    assert.equal(h.calls.filter((c: unknown[]) => c[0] === 'mount').length, mounts);
    assert.ok(h.calls.some((c: unknown[]) => c[0] === 'timing' && (c[2] as { duration: number }).duration === (reduced ? 160 : 720)));
    await h.act(async () => tree.unmount());
  }
});

test('native traffic and incident layers fade at toggle boundaries and preserve tap targets', async () => {
  const h = createMapHarness(); const { IncidentLayer } = h.load('src/map/IncidentLayer.tsx');
  const scene = (enabled: boolean) => React.createElement(IncidentLayer, { enabled, onSelect: () => {} });
  const tree: ReactTestRenderer = await h.render(scene(true));
  await h.act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); });
  const points = () => tree.root.findAllByType('MapLibreLayer' as never).find(n => n.props.id === 'vima-incident-points')!;
  assert.equal(points().props.paint['circle-opacity'], 1); assert.equal(points().props.paint['circle-radius-transition'].duration, 600);
  await h.act(async () => tree.update(scene(false)));
  await h.act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); });
  assert.equal(points().props.paint['circle-opacity'], 0);
  assert.equal(tree.root.findByType('MapLibreVectorSource' as never).props.onPress, undefined);
  await h.act(async () => tree.unmount());
});

test('launch starts exit as soon as ready and reduced motion only crossfades', async () => {
  for (const reduced of [false, true]) {
    const h = createMapHarness({ reduced }); const { VimaLaunchSurface } = h.load('src/motion/VimaLaunchSurface.tsx');
    const tree: ReactTestRenderer = await h.render(React.createElement(VimaLaunchSurface, { ready: false }));
    assert.equal(h.calls.some((c: unknown[]) => c[0] === 'timing' && c[1] === 1.01), !reduced);
    await h.act(async () => tree.update(React.createElement(VimaLaunchSurface, { ready: true })));
    assert.equal(tree.root.findAllByType('View' as never)[0]!.props.pointerEvents, 'none');
    assert.ok(h.calls.some((c: unknown[]) => c[0] === 'timing' && c[1] === 0 && (c[2] as { duration: number }).duration === (reduced ? 160 : 480)));
    assert.ok(!h.calls.some((c: unknown[]) => c[0] === 'repeat' || c[0] === 'delay'));
    await h.act(async () => tree.unmount());
  }
});

test('both passenger fit intents use measured occlusion and exclude exterior margins/nav under either motion policy', async () => {
  for (const reduced of [false, true]) {
    const h = createMapHarness({ reduced }); const { PassengerMap } = h.load('src/features/passenger/PassengerMap.tsx');
    const { passengerPinClearance, mapControlsRightFootprint, mapLayersMenuWidth } = h.load('src/features/passenger/mapCameraFootprint.ts');
    const origin = { id: 'o', coordinate: [-99, 19] }; const destination = { id: 'd', coordinate: [-98, 20] };
    const coordinates = [origin.coordinate, [-100, 22], [-97, 21], destination.coordinate];
    const route = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } };
    const config = { viewport: () => ({ center: [-99, 19], padding: { top: 24, bottom: 20, left: 20, right: 40 } }),
      route: { width: 4, opacity: 1 }, vehicle: { radius: 12, color: '#000' } };
    const scene = (sequence: number, measuredHeight: number, search = false, estimatedHeight = 500,
      mapControlsVisible = true, confirmationBottomPadding = 0) => React.createElement(PassengerMap, {
      quote: { origin, destination, route }, origin, destination, home: false, ready: true, sheetHeight: estimatedHeight,
      topOcclusion: 96, mapControlsVisible, config, cameraMode: 'user-controlled', searchPresentationActive: search,
      fitRoute: { sequence, sheetHeight: measuredHeight, coordinates, confirmationBottomPadding },
    });
    const tree: ReactTestRenderer = await h.render(scene(1, 280));
    const stops = () => h.calls.filter((call: unknown[]) => call[0] === 'setStop');
    try {
      assert.equal(stops().length, 1);
      const first = stops()[0][1];
      assert.deepEqual(first.bounds, [-100, 19, -97, 22]);
      assert.deepEqual(first.padding, { top: 96 + passengerPinClearance.top,
        bottom: 20 + 280 + passengerPinClearance.bottom,
        left: Math.max(40, passengerPinClearance.side), right: mapControlsRightFootprint + passengerPinClearance.side });
      assert.equal(first.duration, reduced ? 0 : 420);
      assert.equal(first.easing, reduced ? undefined : 'ease');
      await h.act(async () => tree.update(scene(1, 282, false, 550)));
      assert.equal(stops().length, 1); // Height/target recomposition is not a fit trigger.
      await h.act(async () => tree.update(scene(2, 390, true)));
      assert.equal(stops().length, 1); // Search rejects even a new sequence.
      await h.act(async () => tree.update(scene(2, 390, false, 500, true, 28)));
      assert.equal(stops().length, 2);
      assert.equal(stops()[1][1].padding.left, first.padding.left);
      assert.equal(stops()[1][1].padding.right, first.padding.right);
      assert.equal(stops()[1][1].padding.top, first.padding.top);
      assert.equal(stops()[1][1].padding.bottom - first.padding.bottom, 110 + 28);
      assert.deepEqual(stops()[1][1].bounds, first.bounds);
      assert.equal(stops()[1][1].duration, reduced ? 0 : 420);
      await h.act(async () => tree.update(scene(2, 392)));
      assert.equal(stops().length, 2);
      await h.act(async () => tree.update(scene(3, 390, false, 500, true)));
      assert.equal(stops()[2][1].padding.left, first.padding.left);
      assert.equal(stops()[2][1].padding.right, first.padding.right);
      assert.ok(stops()[2][1].padding.right < mapLayersMenuWidth);
      await h.act(async () => tree.update(scene(4, 390, false, 500, false)));
      assert.equal(stops()[3][1].padding.left, first.padding.left);
      assert.ok(stops()[3][1].padding.right < first.padding.right);
      assert.equal(stops()[3][1].padding.bottom, first.padding.bottom + 110);
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('top route cards measure their scaled text footprint without map anchors', async () => {
  const h = createMapHarness({ reduced: true, fontScale: 2 });
  const { RouteMapOptions } = h.load('src/features/passenger/RouteMapOptions.tsx');
  const options = [{ id: 'a', distanceKm: 2, durationMinutes: 8, route: { type: 'Feature', properties: {},
    geometry: { type: 'LineString', coordinates: [[-99.1, 19.0], [-99.0, 19.0]] } } }];
  const map = { current: { project: async ([lng]: number[]) => [190, lng === -99.1 || lng === -99 ? 530 : 310] } };
  let height: number | undefined;
  const scene = React.createElement(RouteMapOptions, { options, selected: 'a', disabled: false,
    choose: () => {}, map, cameraRevision: 1, top: 80, width: 360,
    onHeightChange: (value: number) => { height = value; } });
  const tree: ReactTestRenderer = await h.render(scene);
  const labels = () => tree.root.findAll(n => typeof n.type === 'string' && n.props.testID === 'route-map-choice-a');
  try {
    assert.equal(labels().length, 1);
    const selector = tree.root.findByProps({ testID: 'route-map-selector' });
    await h.act(async () => selector.props.onLayout({ nativeEvent: { layout: { height: 106.5 } } }));
    assert.equal(height, 107);
    assert.match(labels()[0]!.props.accessibilityLabel, /^Recomendada/);
  } finally { await h.act(async () => tree.unmount()); }
});

test('top route cards keep the order of the distinct paths and retain the selected quote after a rotation', async () => {
  const h = createMapHarness({ reduced: true });
  const { RouteMapOptions } = h.load('src/features/passenger/RouteMapOptions.tsx');
  const origin = [-99.1, 19.0], destination = [-99.1, 19.2];
  const options = ([['main', -99.1], ['right', -99.05], ['left', -99.15]] as const).map(([id, lng]) => ({
    id, distanceKm: 2, durationMinutes: 8, route: { type: 'Feature', properties: {}, geometry: {
      type: 'LineString', coordinates: [origin, [lng, 19.06], [lng, 19.14], destination],
    } },
  }));
  let rotated = false;
  let projectionAvailable = true;
  const map = { current: { project: async ([lng, lat]: number[]) => {
    if (!projectionAvailable) throw new Error('Projection unavailable');
    const x = 180 + (lng! + 99.1) * 2300;
    return [rotated ? 360 - x : x, 120 + (lat! - 19) * 900];
  } } };
  let chosen = '';
  const scene = (cameraRevision: number) => React.createElement(RouteMapOptions, {
    options, selected: 'main', disabled: false, choose: (id: string) => { chosen = id; }, map, cameraRevision,
    top: 100, width: 360, onHeightChange: () => {},
  });
  const tree: ReactTestRenderer = await h.render(scene(0));
  const radios = () => tree.root.findAllByType('Pressable' as never);
  const order = () => radios().map(node => node.props.testID);
  try {
    assert.ok(tree.root.findByProps({ testID: 'route-map-selector' }));
    assert.deepEqual(order(), ['route-map-choice-left', 'route-map-choice-main', 'route-map-choice-right']);
    assert.equal(radios()[1]!.props.accessibilityState.checked, true);
    assert.equal(Object.assign({}, ...radios()[1]!.props.style({ pressed: false }).filter(Boolean)).borderWidth, 2);
    await h.act(async () => radios()[0]!.props.onPress());
    assert.equal(chosen, 'left');
    rotated = true;
    await h.act(async () => tree.update(scene(1)));
    assert.deepEqual(order(), ['route-map-choice-right', 'route-map-choice-main', 'route-map-choice-left']);
    assert.equal(radios()[1]!.props.accessibilityState.checked, true);
    projectionAvailable = false;
    await h.act(async () => tree.update(scene(2)));
    assert.deepEqual(order(), ['route-map-choice-right', 'route-map-choice-main', 'route-map-choice-left']);
  } finally { await h.act(async () => tree.unmount()); }
});

test('route cards stay at the top during pans and late projections', async () => {
  const h = createMapHarness({ reduced: true });
  const { RouteMapOptions } = h.load('src/features/passenger/RouteMapOptions.tsx');
  const option = (id: string, latitude: number, minutes: number) => ({ id, distanceKm: 2, durationMinutes: minutes,
    route: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[-99.1, latitude], [-99.0, latitude]] } } });
  const options = [option('a', 19.0, 8), option('b', 19.01, 9), option('c', 19.02, 12)];
  const projected: number[][] = [];
  let pending: Promise<void> | undefined;
  let crowded = false;
  const map = { current: { project: async ([lng, lat]: number[]) => {
    projected.push([lng!, lat!]);
    await pending;
    return [90 + (lng! + 99.1) * 1450, crowded ? 260 : 190 + Math.round((lat! - 19) * 100) * 120];
  } } };
  let chosen = '';
  const scene = (cameraRevision?: number) => React.createElement(RouteMapOptions, { options, selected: 'a', disabled: false,
    choose: (id: string) => { chosen = id; }, map, cameraRevision, top: 80, width: 360, onHeightChange: () => {} });
  const tree: ReactTestRenderer = await h.render(scene(0));
  const radios = () => tree.root.findAll(node => node.type === ('Pressable' as never) && node.props.accessibilityRole === 'radio');
  try {
    assert.equal(tree.root.findAllByType('MapLibreMarker' as never).length, 0);
    assert.ok(projected.some(([lng, lat]) => lng! > -99.1 && lng! < -99.0 && lat === 19.01));
    assert.equal(radios().length, 3);
    assert.ok(tree.root.findByProps({ testID: 'route-map-selector' }));
    assert.equal(radios()[0]!.props.accessibilityState.checked, true);
    assert.equal(radios()[1]!.props.accessibilityState.checked, false);
    assert.match(radios()[1]!.props.accessibilityLabel, /^Alternativa,/);
    await h.act(async () => radios()[1]!.props.onPress());
    assert.equal(chosen, 'b');

    const late = Promise.withResolvers<void>(); pending = late.promise;
    await h.act(async () => tree.update(scene(1)));
    assert.equal(radios().length, 3);
    assert.ok(tree.root.findByProps({ testID: 'route-map-selector' }));
    await h.act(async () => tree.update(scene()));
    await h.act(async () => late.resolve());
    assert.equal(radios().length, 3);
    assert.ok(tree.root.findByProps({ testID: 'route-map-selector' }));
    pending = undefined; crowded = true;
    await h.act(async () => tree.update(scene(2)));
    assert.equal(radios().length, 3);
    assert.ok(tree.root.findByProps({ testID: 'route-map-selector' }));
    await h.act(async () => radios()[2]!.props.onPress());
    assert.equal(chosen, 'c');
  } finally { await h.act(async () => tree.unmount()); }
});

test('Vima landmarks use viewport-sized unboxed symbols anchored to catalog coordinates', async () => {
  const h = createMapHarness();
  const { LocalLandmarks } = h.load('src/map/LocalLandmarks.tsx');
  let selected='';
  const tree = await h.render(React.createElement(LocalLandmarks, {center: [-100, 20],onSelect:(p:{name:string})=>{selected=p.name;}}));
  try {
    const tiers=tree.root.findAllByType('MapLibreLayer' as never);
    assert.deepEqual(tiers.map((t:{props:{minzoom:number}})=>t.props.minzoom),[12,11,10]);
    for(const tier of tiers){
    const layout=tier.props.layout;
    assert.equal(layout['icon-size'], 1);
    assert.deepEqual(layout['symbol-sort-key'],['get','priority']);
    assert.equal(layout['icon-allow-overlap'],false);
    assert.equal(layout['icon-ignore-placement'],false);
    assert.equal(Object.hasOwn(layout, 'icon-padding'), false, 'Android MapLibre reads iconPadding with getFloatArray');
    assert.equal(layout['icon-pitch-alignment'], 'viewport');
    assert.equal(layout['icon-anchor'], 'center');
    }
    const data = JSON.parse(tree.root.findByType('MapLibreSource' as never).props.data);
    const church=data.features.find((p:{properties:{icon:string}})=>p.properties.icon==='vima-sanctuary');
    tree.root.findByType('MapLibreSource' as never).props.onPress({nativeEvent:{features:[church]},stopPropagation(){}});
    assert.match(selected,/Santuario/);
    assert.ok(data.features.some((p: {geometry: {coordinates:number[]}}) =>
      p.geometry.coordinates[0] === -99.87296 && p.geometry.coordinates[1] === 19.79821));
  } finally { await h.act(async () => tree.unmount()); }
});

test('placing a point keeps existing icons visible without intercepting the pin gesture',async()=>{
  const h=createMapHarness();
  const {PassengerMap}=h.load('src/features/passenger/PassengerMap.tsx');
  const bank={id:'bank',category:'bank',name:'Banco',address:'Centro',coordinate:[-99,19]};
  const scene=(placingPoint:boolean,pointCategories?:string[])=>React.createElement(PassengerMap,{
    pointCategories,placingPoint,personalPoints:[bank],onPointPress:()=>{},home:false,ready:true,searchPresentationActive:true,
    origin:null,destination:null,sheetHeight:220,config:{viewport:()=>({center:bank.coordinate,zoom:12})}
  });
  const tree:ReactTestRenderer=await h.render(scene(true));
  const landmarks=()=>tree.root.findAllByType('MapLibreSource' as never).filter(n=>n.props.id==='vima-landmarks');
  try {
    const source=landmarks()[0]!;
    assert.equal(source.props.onPress,undefined);
    assert.ok(JSON.parse(source.props.data).features.some((f:{properties:{placeId:string}})=>f.properties.placeId===bank.id));
    await h.act(async()=>tree.update(scene(true,['bank'])));
    const layers=tree.root.findAllByType('MapLibreLayer' as never).filter(n=>n.props.id.startsWith('vima-landmark-symbols-'));
    assert.deepEqual(layers.map(n=>n.props.minzoom),[10,10,10]);
    assert.deepEqual(JSON.parse(landmarks()[0]!.props.data).features.map((f:{properties:{placeId:string}})=>f.properties.placeId),['bank']);
    await h.act(async()=>tree.update(scene(true,[])));
    assert.equal(landmarks().length,0);
    await h.act(async()=>tree.update(scene(false)));
    assert.equal(landmarks().length,0);
  } finally {await h.act(async()=>tree.unmount());}
});

test('pharmacy stays on the building and yields to city landmarks regardless of insertion order',async()=>{
  const h=createMapHarness();
  const {LocalLandmarks}=h.load('src/map/LocalLandmarks.tsx');
  const coordinate=[-99.875,19.791];
  const points=['pharmacy','terminal','fuel','hospital'].map(category=>({id:category,category,coordinate,
    name:category,address:'Centro',entrance:{coordinate:[-99,19]}}));
  const render=(personal:typeof points)=>React.createElement(LocalLandmarks,{personal});
  const tree=await h.render(render(points));
  try {
    for(const list of [points,[...points].reverse()]){
      await h.act(async()=>tree.update(render(list)));
      const source=tree.root.findByType('MapLibreSource' as never);
      const items=JSON.parse(source.props.data).features.filter((f:{properties:{placeId:string}})=>points.some(p=>p.id===f.properties.placeId));
      assert.deepEqual(items.map((f:{properties:{placeId:string;level:number}})=>[f.properties.placeId,f.properties.level]),
        [['hospital',10],['terminal',10],['fuel',11],['pharmacy',12]]);
      assert.deepEqual(items.at(-1).geometry.coordinates,coordinate);
    }
  }finally{await h.act(async()=>tree.unmount());}
});
