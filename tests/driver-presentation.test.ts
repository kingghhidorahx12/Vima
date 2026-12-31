import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import React from 'react';
import { act, create, type ReactTestRenderer, type ReactTestInstance } from 'react-test-renderer';
import { darkTheme } from '../src/design/themes/dark.ts';
import { lightTheme } from '../src/design/themes/light.ts';
import { resolveVimaThemeName } from '../src/design/themes/resolve.ts';
import { driverConnectionLabel, driverGpsLabel, driverMapFallback, driverPresentation,
  driverSurfaceVariant } from '../src/features/driver/driverPresentation.ts';
import type { DriverState } from '../src/services/matching/contracts.ts';
import type { LifecycleCommand } from '../src/services/matching/lifecycle.ts';

const require = createRequire(import.meta.url);
const { createHarness } = require('./support/passenger-renderer.cjs');
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const place = { id: 'pickup', name: 'Plaza', address: 'Centro', coordinate: [-99.88, 19.79] as [number, number] };
const profile = { driver: { name: 'Conductor', rating: 4.9 }, vehicle: { name: 'Auto', plate: 'VIMA', color: 'Blanco' } };
const state = (availability: DriverState['availability']): DriverState => ({ accountId: 'private', revision: 2,
  availability, expiryCount: 0, profile, ...(['LOCATING', 'AVAILABLE'].includes(availability) ? {
    location: { coordinate: place.coordinate, receivedAt: 1 },
  } : {}), ...(availability === 'ASSIGNED' ? { assignment: { requestId: 'request', pickup: place, state: 'ASSIGNED' as const, lifecycle: { completedStops: 0, incurredAdditionCodes: [] }, stops: [], additionCodes: [],
    value: { id: 'assignment', driver: profile.driver, vehicle: profile.vehicle, etaMinutes: 7,
      sample: { coordinate: place.coordinate, heading: 0, sequence: 1 },
      routeToOrigin: { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const,
        coordinates: [place.coordinate, [-99.87, 19.8]] },
    } } } } : {}) });

test('pending finish and cash keep retry visible without offering duplicate confirmations', async () => {
  const h = createHarness({});
  const { DriverLifecycleControls } = h.load('src/features/driver/DriverLifecycleControls.tsx');
  const assignment = state('ASSIGNED').assignment!;
  let retries = 0;
  const render = (command: LifecycleCommand) => React.createElement(DriverLifecycleControls, {
    assignment, section:'primary', pendingCommands:[command], busy:false, queued:1,
    onSync:()=>{ retries++; }, onCommand:()=>assert.fail('duplicate command'),
  });
  assignment.state = 'IN_PROGRESS';
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(render({name:'finish',kind:'normal',finalTelemetrySequence:1})); });
  try {
    const buttons = () => tree.root.findAllByType('Pressable' as never);
    assert.deepEqual(buttons().map(b=>b.props.accessibilityLabel),['Reintentar ahora']);
    await act(async()=>buttons()[0]!.props.onPress());
    assert.equal(retries,1);
    assignment.state = 'PAYMENT_PENDING';
    for (const name of ['cash_received','cash_problem'] as const) {
      await act(async()=>tree.update(render({name})));
      assert.deepEqual(buttons().map(b=>b.props.accessibilityLabel),['Reintentar ahora']);
    }
  } finally { await act(async()=>tree.unmount()); h.client.clear(); }
});

test('lifecycle controls share themes, emit typed actions and never fabricate confirmation', async () => {
  for (const themeName of ['light', 'dark'] as const) {
    const h = createHarness({}, { themeName });
    const { DriverLifecycleControls } = h.load('src/features/driver/DriverLifecycleControls.tsx');
    const commands: LifecycleCommand[] = [];
    let tree!: ReactTestRenderer;
    const assignment = state('ASSIGNED').assignment!;
    const props = { assignment, busy: false, queued: 0, onSync() {}, onCommand: (c: LifecycleCommand) => commands.push(c) };
    await act(async () => { tree = create(React.createElement(DriverLifecycleControls, props)); });
    const press = (label: string) => tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === label)!;
    await act(async () => press('Llegué').props.onPress()); assert.deepEqual(commands.at(-1), { name: 'arrive' });
    assignment.state = 'ARRIVED_PICKUP'; assignment.lifecycle.arrivedAt = Date.now();
    await act(async () => tree.update(React.createElement(DriverLifecycleControls, props)));
    assert.equal(press('Pasajero no se presentó').props.disabled,true);
    assignment.lifecycle.arrivedAt = 1000;
    await act(async () => tree.update(React.createElement(DriverLifecycleControls, props)));
    const input = tree.root.findByType('TextInput' as never);
    await act(async () => input.props.onChangeText('1234'));
    await act(async () => press('Iniciar viaje').props.onPress()); assert.deepEqual(commands.at(-1), { name: 'start', pin: '1234' });
    assert.equal(input.props.value, '1234'); // Retain during submission until the phase changes.
    assignment.state = 'IN_PROGRESS'; assignment.lifecycle.startedAt = 2000;
    assignment.lifecycle.meter = { lastSequence: 1, distanceMeters: 0, durationSeconds: 0 };
    await act(async () => tree.update(React.createElement(DriverLifecycleControls, props)));
    await act(async () => press('Finalizar viaje').props.onPress());
    assert.equal(commands.length, 2);
    await act(async () => press('Continuar viaje').props.onPress());
    assert.equal(commands.length, 2);
    await act(async () => press('Finalizar viaje').props.onPress());
    await act(async () => press('Finalizar anticipadamente').props.onPress());
    assert.deepEqual(commands.at(-1), { name: 'finish', kind: 'early', finalTelemetrySequence: 1 });
    assert.equal(tree.root.findAllByType('TextInput' as never).length, 0);
    assert.equal(assignment.state, 'IN_PROGRESS');
    await act(async () => tree.unmount());
  }
});

test('Driver presentation maps real states to compact and operational critical actions', () => {
  assert.deepEqual(['OFFLINE', 'LOCATING', 'AVAILABLE', 'PAUSED'].map(value => driverSurfaceVariant(value as DriverState['availability'])),
    ['compact', 'compact', 'compact', 'compact']);
  assert.equal(driverSurfaceVariant('ASSIGNED'), 'operational');
  assert.deepEqual(driverPresentation(state('OFFLINE')), { availability: 'OFFLINE', variant: 'compact',
    title: 'Estás desconectado', copy: 'Conéctate para empezar a recibir solicitudes.', tone: 'neutral',
    action: 'availability_available', actionLabel: 'Conectarme' });
  assert.equal(driverPresentation(state('LOCATING')).actionLabel, 'Desconectarme');
  assert.equal(driverPresentation(state('AVAILABLE')).actionLabel, 'Desconectarme');
  assert.equal(driverPresentation(state('PAUSED')).actionLabel, 'Volver a estar disponible');
  assert.equal(driverPresentation(state('ASSIGNED')).actionLabel, 'Cancelar asignación');
});

test('human GPS and connectivity statuses expose no telemetry or identifiers', () => {
  assert.deepEqual(driverConnectionLabel('online'), { label: 'Con internet', tone: 'positive' });
  assert.equal(driverConnectionLabel('reconnecting').label, 'Conexión inestable');
  assert.equal(driverConnectionLabel('offline').label, 'Sin conexión');
  assert.equal(driverGpsLabel(state('AVAILABLE'), '').label, 'Ubicación disponible');
  assert.equal(driverGpsLabel(state('LOCATING'), '').label, 'Ubicación disponible');
  assert.equal(driverGpsLabel(state('LOCATING'), 'Activa los servicios de ubicación').label, 'Sin ubicación');
});

async function renderPanel(driverState: DriverState, options: { error?: string; retryAvailable?: boolean;
  themeName?: 'light' | 'dark' } = {}) {
  const h = createHarness({}, { themeName: options.themeName ?? 'light' });
  const { DriverStatePanel } = h.load('src/features/driver/DriverStatePanel.tsx');
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(DriverStatePanel, { state: driverState, connection: 'online',
    configured: true, busy: false, error: options.error ?? '', retryAvailable: options.retryAvailable ?? false,
    onAvailable() {}, onOffline() {}, onCancelAssignment() {}, onRetry() {} })); });
  return { h, tree };
}

const actionLabels = (node: ReactTestInstance) =>
  node.findAllByType('Pressable' as never).map(button => button.props.accessibilityLabel);
const visibleText = (node: ReactTestInstance) => node.findAllByType('Text' as never)
  .flatMap(text => [text.props.children].flat(Infinity))
  .filter(value => typeof value === 'string' || typeof value === 'number').join(' ');

test('OFFLINE, LOCATING, AVAILABLE and PAUSED keep recovery actions in the non-scroll critical region', async () => {
  const cases = [
    { value: state('OFFLINE'), labels: ['Conectarme'] },
    { value: state('LOCATING'), labels: ['Desconectarme', 'Reintentar acción'], error: 'No se pudo obtener tu ubicación.' },
    { value: state('AVAILABLE'), labels: ['Desconectarme'] },
    { value: state('PAUSED'), labels: ['Volver a estar disponible'] },
  ];
  for (const item of cases) {
    const { h, tree } = await renderPanel(item.value, { error: item.error, retryAvailable: !!item.error });
    try {
      const critical = tree.root.findByProps({ testID: 'driver-critical-region' });
      assert.deepEqual(actionLabels(critical), item.labels);
      assert.equal(critical.findAllByType('ScrollView' as never).length, 0);
      assert.equal(tree.root.findAllByType('ScrollView' as never).length, 0);
      if (item.error) assert.equal(critical.findAll(node => node.props.accessibilityRole === 'alert').length, 1);
    } finally { await act(async () => tree.unmount()); h.client.clear(); }
  }
});

test('ASSIGNED keeps pickup and cancellation visible while only vehicle detail may scroll', async () => {
  const { h, tree } = await renderPanel(state('ASSIGNED'));
  try {
    const context = tree.root.findByProps({ testID: 'driver-state-context' });
    const secondary = tree.root.findByProps({ testID: 'driver-secondary-content' });
    const critical = tree.root.findByProps({ testID: 'driver-critical-region' });
    assert.match(visibleText(context), /Recogida/);
    assert.equal(actionLabels(critical).at(0), 'Cancelar asignación');
    assert.equal(critical.findAllByType('ScrollView' as never).length, 0);
    assert.equal(secondary.type, 'ScrollView');
    assert.doesNotMatch(visibleText(tree.root), /private|request|assignment|1234/);
  } finally { await act(async () => tree.unmount()); h.client.clear(); }
});

test('Offer keeps countdown, long pickup, ETA and both decisions in a bounded non-scroll surface', async () => {
  const h = createHarness();
  const { DriverOffer } = h.load('src/features/driver/DriverOffer.tsx');
  const offer = { id: 'offer', requestId: 'request', expiresAt: 20_000, etaMinutes: 4,
    preview: { destinationName: "Centro", meters: 1800, minutes: 8, totalMinor: 5200 },
    pickup: { ...place, name: 'Nombre de recogida deliberadamente largo que debe truncarse',
      address: 'Dirección pública larga con varias referencias que conserva su accesibilidad completa' } };
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(DriverOffer, { offer, revision: 3, now: 1_000,
    disabled: false, onAccept() {}, onReject() {}, trace() {} })); });
  try {
    const context = tree.root.findByProps({ testID: 'driver-offer-context' });
    const actions = tree.root.findByProps({ testID: 'driver-offer-critical-actions' });
    assert.match(visibleText(context), /Nueva solicitud/);
    assert.match(visibleText(context), /Destino ·\s+Centro[\s\S]*8 min · 1\.8 km · \$52\.00 MXN/);
    assert.match(visibleText(context), /A\s+4\s+min/);
    assert.deepEqual(actionLabels(actions), ['Aceptar', 'Rechazar']);
    assert.equal(tree.root.findAllByType('ScrollView' as never).length, 0);
    const pickup = context.find(node => typeof node.props.accessibilityLabel === 'string'
      && node.props.accessibilityLabel.startsWith('Recogida:'));
    assert.match(pickup.props.accessibilityLabel, /accesibilidad completa/);
  } finally { await act(async () => tree.unmount()); h.client.clear(); }
});

test('Offer recovery stays actionable while accept and reject remain fenced by a pending intent', async () => {
  const h = createHarness();
  const { DriverOffer } = h.load('src/features/driver/DriverOffer.tsx');
  const offer = { id: 'offer', requestId: 'request', expiresAt: 20_000, etaMinutes: 4, pickup: place };
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(DriverOffer, { offer, revision: 3, now: 1_000,
    disabled: true, error: 'No pudimos confirmar la acción.', retryAvailable: true, retryDisabled: false,
    onAccept() {}, onReject() {}, onRetry() {}, trace() {} })); });
  try {
    const actions = tree.root.findByProps({ testID: 'driver-offer-critical-actions' });
    const buttons = actions.findAllByType('Pressable' as never);
    assert.deepEqual(buttons.map(button => button.props.accessibilityLabel), ['Reintentar acción', 'Aceptar', 'Rechazar']);
    assert.deepEqual(buttons.map(button => button.props.disabled), [false, true, true]);
    assert.equal(actions.findAll(node => node.props.accessibilityRole === 'alert').length, 1);
  } finally { await act(async () => tree.unmount()); h.client.clear(); }
});

test('light and dark share identical Driver structure and no feature-level theme branch', async () => {
  const signatures: Record<string, unknown> = {};
  for (const themeName of ['light', 'dark'] as const) {
    const { h, tree } = await renderPanel(state('ASSIGNED'), { themeName });
    try {
      signatures[themeName] = {
        surfaces: tree.root.findAll(node => typeof node.props.testID === 'string').map(node => node.props.testID),
        actions: tree.root.findAllByType('Pressable' as never).map(node => node.props.accessibilityLabel),
      };
    } finally { await act(async () => tree.unmount()); h.client.clear(); }
  }
  assert.deepEqual(signatures.dark, signatures.light);
  assert.deepEqual(Object.keys(darkTheme), Object.keys(lightTheme));
  assert.equal(resolveVimaThemeName(true, 'dark'), 'dark');
  const panel = readFileSync('src/features/driver/DriverStatePanel.tsx', 'utf8');
  const offer = readFileSync('src/features/driver/DriverOffer.tsx', 'utf8');
  assert.doesNotMatch(panel + offer, /theme\.name|darkThemeColors|surfaceDark/);
});

test('Driver controller stays functional and presentation contains no debug identity', () => {
  const panel = readFileSync('src/features/driver/DriverStatePanel.tsx', 'utf8');
  const offer = readFileSync('src/features/driver/DriverOffer.tsx', 'utf8');
  const screen = readFileSync('src/features/driver/DriverOperationalSurface.tsx', 'utf8');
  assert.ok(panel.indexOf('testID="driver-secondary-content"') < panel.indexOf('testID="driver-critical-region"'));
  assert.doesNotMatch(panel, /surface:\s*\{[^}]*\bheight:/s);
  assert.equal((screen.match(/<SafeAreaView/g) ?? []).length, 1);
  assert.match(screen, /renderPhase=\{\(\) => offer \? <View[\s\S]*?<DriverOffer/);
  assert.match(screen, /disabled=\{busy \|\| !!pending\.current \|\| unavailable\}/);
  assert.match(screen, /error=\{unavailable \? 'Esta oferta ya no está disponible\.' : error\} retryAvailable=\{!!pending\.current\} retryDisabled=\{busy\}/);
  assert.doesNotMatch(panel + offer, /<VimaText[^>]*>[^<]*(?:accountId|revision|requestId|operationId)|Driver P0/i);
  assert.doesNotMatch(screen, /assigned\.value\.id|accountId\} ·|Driver P0/);
  assert.doesNotMatch(offer, /ganancia/i);
});

test('Driver uses the shared real vehicle map; fallback never fabricates a location', () => {
  assert.deepEqual(driverMapFallback, [-99.88795, 19.79021]);
  const screen = readFileSync('src/features/driver/DriverOperationalSurface.tsx', 'utf8');
  assert.match(screen, /useDriverMap\(mapState, foreground && focused && connection === 'online', \{ height: frameHeight, sheetHeight \}, navigate, motion, visible && !!local\)/);
  assert.match(screen, /assigned && local && local.receivedAt >=/);
  assert.doesNotMatch(screen, /PassengerUserLocation/);
  assert.doesNotMatch(screen, /zoom:\s*[0123]\b/);
});

test('driver cash and dispute both require an explicit decision and a confirmed settlement', async () => {
  const h = createHarness({}, {themeName:'light'});
  const { DriverLifecycleControls } = h.load('src/features/driver/DriverLifecycleControls.tsx');
  const commands: LifecycleCommand[] = [];
  const assignment = state('ASSIGNED').assignment!;
  assignment.state='PAYMENT_PENDING';
  const props = { assignment, section:'primary',busy:false,queued:0,onSync(){},onCommand:(c:LifecycleCommand)=>commands.push(c) };
  let tree!: ReactTestRenderer;
  const render=()=>React.createElement(DriverLifecycleControls,props);
  await act(async()=>{tree=create(render());});
  const press = (label:string) => tree.root.findAllByType('Pressable' as never).find(n=>n.props.accessibilityLabel===label)!;
  try {
    assert.equal(press('Problema con el pago').props.disabled,true);
    assignment.lifecycle.settlement={assignmentId:assignment.value.id,kind:'early',price:{totalMinor:5000},
      metrics:{distanceMeters:200,durationSeconds:60}} as NonNullable<typeof assignment.lifecycle.settlement>;
    await act(async()=>tree.update(render()));
    await act(async()=>press('Efectivo recibido').props.onPress());
    assert.equal(commands.length,0);
    await act(async()=>press('Volver al cobro').props.onPress());
    await act(async()=>press('Problema con el pago').props.onPress());
    assert.equal(commands.length,0);
    props.queued=1;
    await act(async()=>tree.update(render()));
    assert.equal(press('Registrar incidencia').props.disabled,true);
    props.queued=0;
    await act(async()=>tree.update(render()));
    await act(async()=>press('Registrar incidencia').props.onPress());
    assert.deepEqual(commands,[{name:'cash_problem'}]);
  } finally {await act(async()=>tree.unmount());h.client.clear();}
});

test('driver safety message contains the vehicle without passenger location, identity or PIN',()=>{
  const h = createHarness({}, {themeName:'dark'});
  const { driverSafetySummary } = h.load('src/features/safety/tripActions.ts');
  const s = state('ASSIGNED');
  assert.equal(driverSafetySummary(s), 'Estoy conduciendo con Vima\n' + [s.profile.vehicle.name,s.profile.vehicle.color,s.profile.vehicle.plate].join(' · '));
  assert.equal(driverSafetySummary(state('OFFLINE')),undefined);
  h.client.clear();
});
