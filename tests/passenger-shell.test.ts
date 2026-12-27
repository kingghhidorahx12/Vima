import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { createRequire } from 'node:module';
import { act, create, type ReactTestRenderer, type ReactTestInstance } from 'react-test-renderer';
import { createPassengerFixtureGateway } from '../src/dev/passenger/gateway.ts';
import { fixturePlaces, fixtureQuote } from '../src/dev/passenger/fixtures.ts';
import { glyphCodepoints } from '../src/design/glyphs.ts';
import type { RideQuote } from '../src/features/passenger/model.ts';
import { routeFitCandidate, usePassengerRouteFit } from '../src/features/passenger/usePassengerRouteFit.ts';

const require = createRequire(import.meta.url);
const { createHarness } = require('./support/passenger-renderer.cjs');
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
const clock = { after: () => () => {}, delay: async () => {} };
const quote = fixtureQuote({ origin: fixturePlaces[0]!, destination: fixturePlaces[1]!, stops: [] });
const host = (tree: ReactTestRenderer, name: string) => tree.root.findByType(name as never);
const id = (tree: ReactTestRenderer, testID: string) => tree.root.find(n => typeof n.type === 'string' && n.props.testID === testID);
const hasNav = (tree: ReactTestRenderer) => tree.root.findAll(n => typeof n.type === 'string' && n.props.testID === 'passenger-bottom-navigation').length === 1;
const style = (node: ReactTestInstance) => Object.assign({}, ...[node.props.style].flat(Infinity).filter(Boolean));
const restingStyle = (node: ReactTestInstance) => Object.assign({}, ...node.props.style({ pressed: false }).filter(Boolean));
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 30)); });
const assertDetachedSurface = (tree: ReactTestRenderer) => {
  const header = id(tree, 'passenger-sheet-header');
  const panelHeader = id(tree, 'passenger-panel-header');
  const background = id(tree, 'passenger-panel-background');
  const viewport = id(tree, 'passenger-sheet-viewport');
  if (header.findAll(n => n.props.testID === 'passenger-home-search').length) {
    assert.equal(background.props.pointerEvents, 'none');
    const card = style(background);
    assert.deepEqual([card.top, card.left, card.right, card.bottom], [90, 10, 10, 20]);
    assert.deepEqual([card.borderBottomLeftRadius, card.borderBottomRightRadius], [24, 24]);
    assert.equal(card.boxShadow.length, 2);
    const crown = id(tree, 'passenger-panel-crown');
    const crownStyle = style(crown);
    const crownImage = crown.findByType('Image' as never);
    assert.equal(crownStyle.left, card.left);
    assert.equal(crownStyle.right, card.right);
    assert.equal(card.top - crownStyle.top, 50);
    assert.equal(crownStyle.top + style(crownImage).height - card.top, 8);
    assert.equal(style(crownImage).tintColor, card.backgroundColor);
    const backing = id(tree, 'passenger-panel-backing');
    assert.ok(style(backing).left > card.left);
    assert.equal(style(backing).right, style(backing).left);
    assert.equal(style(backing).top, 6);
    assert.equal(style(backing.findByType('Image' as never)).tintColor, card.backgroundColor === '#F7FBFB' ? '#388D79' : '#368671');
    assert.ok(host(tree, 'NativeMapBoundary').props.compactCredits);
    assert.equal(style(viewport).paddingBottom, card.bottom);
    assert.equal(style(viewport).marginBottom, undefined);
    assert.equal(style(viewport).marginHorizontal, card.left);
    return;
  }
  assert.equal(panelHeader.findAll(n => n.props.testID === 'passenger-panel-background').length, 1);
  assert.equal(header.findAll(n => n.props.testID === 'passenger-panel-background').length, 1);
  assert.equal(viewport.findAll(n => n.props.testID === 'passenger-panel-background').length, 0);
  const panelOrder = header.findAll(n => ['passenger-home-search-frame', 'passenger-search-field',
    'passenger-panel-header', 'passenger-panel-background'].includes(n.props.testID))
    .map(n => n.props.testID);
  assert.ok(panelOrder.indexOf('passenger-panel-header') < panelOrder.indexOf('passenger-panel-background'));
  const field = panelOrder.find(n => n === 'passenger-home-search-frame' || n === 'passenger-search-field');
  assert.ok(field && panelOrder.indexOf(field) > panelOrder.indexOf('passenger-panel-header'));
  assert.equal(background.props.pointerEvents, 'none');
  assert.deepEqual([style(background).position, style(background).top, style(background).left, style(background).right],
    ['absolute', panelOrder.includes('passenger-home-search-frame') ? 32 : 0, 0, 0]);
  assert.equal(style(background).backgroundColor, '#F7FBFB');
  assert.deepEqual([style(background).borderTopLeftRadius, style(background).borderTopRightRadius,
    style(background).borderBottomLeftRadius, style(background).borderBottomRightRadius], [40, 40, 0, 0]);
  const interaction = host(tree, 'SheetBoundary').props.interaction;
  if (interaction) assert.equal(style(background).height, interaction.height);
  assert.equal(style(panelHeader).backgroundColor, undefined);
  assert.equal(style(panelHeader).borderTopLeftRadius, undefined);
  assert.equal(style(panelHeader).borderTopRightRadius, undefined);
  assert.equal(style(viewport).backgroundColor, 'transparent');
  assert.equal(style(viewport).overflow, 'hidden');
  assert.equal(style(viewport).borderBottomLeftRadius, 0);
  assert.equal(style(viewport).borderBottomRightRadius, 0);
};

test('Home sheet stays bottom-anchored on its first native measurement and when the keyboard resizes it', async () => {
  const h = createHarness({}, { realRideSheet: true });
  const { VimaRideSheet, createRideSheetInteraction } = h.load('src/design/components/VimaRideSheet.tsx');
  const report: number[] = [];
  const onVisibleHeightChange = (height: number) => report.push(height);
  const scene = (height?: number) => React.createElement(VimaRideSheet, { fixedViewport: true, waitForGeometry: true,
    hitTestPolicy: 'content-only', onVisibleHeightChange,
    interaction: height ? createRideSheetInteraction(height, height / 2, [height / 2]) : undefined });
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(scene()); });
  const style = () => Object.assign({}, ...id(tree, 'vima-ride-sheet-surface').props.style.flat(Infinity).filter(Boolean));
  try {
    assert.equal(style().display, 'none');
    for (const height of [420, 800]) {
      await act(async () => tree.update(scene(height)));
      assert.equal(style().bottom, 0);
      assert.equal(style().height, height / 2);
      assert.deepEqual(style().transform, [{ translateY: 0 }]);
    }
    assert.deepEqual(report, [210, 400]);
  } finally { await act(async () => tree.unmount()); h.client.clear(); }
});

test('VimaRideSheet preserves full hit testing by default and content-only exposes only real descendants', async () => {
  const h = createHarness({}, { realRideSheet: true });
  const { VimaRideSheet } = h.load('src/design/components/VimaRideSheet.tsx');
  const button = React.createElement('Pressable', { testID: 'real-sheet-button', onPress() {} });
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(VimaRideSheet, { open: true,
    header: React.createElement('View', { testID: 'real-sheet-header' }, button) }, React.createElement('View', { testID: 'real-sheet-content' }))); });
  try {
    assert.equal(id(tree, 'vima-ride-sheet-surface').props.pointerEvents, 'auto');
    assert.equal(id(tree, 'vima-ride-sheet-viewport').props.pointerEvents, 'auto');
    assert.equal(id(tree, 'vima-ride-sheet-header-slot').props.pointerEvents, 'auto');
    assert.equal(id(tree, 'real-sheet-button').props.pointerEvents, undefined);
    await act(async () => tree.update(React.createElement(VimaRideSheet, { open: true, hitTestPolicy: 'content-only',
      header: React.createElement('View', { testID: 'real-sheet-header' }, button) }, React.createElement('View', { testID: 'real-sheet-content' }))));
    assert.equal(id(tree, 'vima-ride-sheet-surface').props.pointerEvents, 'box-none');
    assert.equal(id(tree, 'vima-ride-sheet-viewport').props.pointerEvents, 'box-none');
    assert.equal(id(tree, 'vima-ride-sheet-header-slot').props.pointerEvents, 'box-none');
    assert.equal(id(tree, 'real-sheet-button').props.pointerEvents, undefined);
  } finally { await act(async () => tree.unmount()); }
});

test('Driver sheet grab handle steps through only its allowed snaps with Reduced Motion', async () => {
  const h = createHarness({}, { realRideSheet: true, reduced: true });
  const { VimaRideSheet, createRideSheetInteraction } = h.load('src/design/components/VimaRideSheet.tsx');
  const interaction = createRideSheetInteraction(700, 490, [350, 490]);
  const element = () => React.createElement(VimaRideSheet, { open: true, interaction, adjustableHeaderLabel: 'Panel del viaje',
    header: React.createElement('View') }, React.createElement('View'));
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(element()); });
  try {
    const handle = () => id(tree, 'vima-ride-sheet-header-slot');
    const offset = () => style(id(tree, 'vima-ride-sheet-surface')).transform[0].translateY;
    await act(async () => tree.update(element()));
    assert.equal(handle().props.accessibilityRole, 'adjustable');
    assert.equal(offset(), 490);
    for (const [actionName, expected] of [['increment', 350], ['increment', 350], ['decrement', 490]]) {
      await act(async () => {
        handle().props.onAccessibilityAction({ nativeEvent: { actionName } });
        tree.update(element());
      });
      assert.equal(offset(), expected);
    }
  } finally { await act(async () => tree.unmount()); }
});

test('Passenger detached panels use content-only structural hit testing without disabling visible controls', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle();
    assert.equal(host(tree, 'SheetBoundary').props.hitTestPolicy, 'content-only');
    assert.equal(id(tree, 'passenger-phase-presence').props.pointerEvents, 'box-none');
    assert.equal(id(tree, 'passenger-sheet-viewport').props.pointerEvents, 'box-none');
    assert.equal(host(tree, 'ScrollView').props.pointerEvents, undefined);
    assert.equal(host(tree, 'ScrollView').props.nestedScrollEnabled, true);
    assert.equal(style(host(tree, 'ScrollView')).flex, 1);
    assert.equal(id(tree, 'passenger-sheet-content').props.pointerEvents, undefined);
    assert.equal(id(tree, 'passenger-home-search').props.onPress instanceof Function, true);
    const clipped = tree.root.findAll(n => typeof n.type === 'string' && style(n).overflow === 'hidden');
    assert.ok(clipped.length > 0, 'MapViewportClip remains overflow hidden');
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    assert.equal(host(tree, 'SheetBoundary').props.hitTestPolicy, 'sheet');
    assert.equal(id(tree, 'passenger-phase-presence').props.pointerEvents, undefined);
    assert.equal(id(tree, 'passenger-sheet-viewport').props.pointerEvents, undefined);
    assert.equal(host(tree, 'ScrollView').props.pointerEvents, undefined);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('compact Home gives its bounded native scroll the touch surface, keeping map gaps and navigation independent', async () => {
  for (const themeName of ['light', 'dark']) for (const count of [0, 1, 3, 8]) {
    const fixture = createPassengerFixtureGateway(clock);
    const h = createHarness({}, { themeName, realRideSheet: true });
    const tree: ReactTestRenderer = await h.render({ ...fixture.gateway,
      recentPlaces: async () => Array.from({ length: count }, (_, i) => ({ ...fixturePlaces[1]!, id: `recent-${i}`, name: `Reciente ${i}` })),
    });
    try {
      await settle();
      await mapLayout(tree, count === 8 ? 520 : 700);
      await act(async () => {
        id(tree, 'passenger-sheet-header').props.onLayout({ nativeEvent: { layout: { height: 100 } } });
        id(tree, 'passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height: 540 } } });
      });
      const sheet = tree.root.findByType(h.load('src/design/components/VimaRideSheet.tsx').VimaRideSheet);
      const { height, targetOffset } = sheet.props.interaction;
      assert.equal(height - targetOffset, 204);
      const scroll = host(tree, 'ScrollView');
      assert.equal(scroll.props.pointerEvents, undefined);
      assert.equal(style(scroll).flex, 1); assert.equal(scroll.props.nestedScrollEnabled, true);
      assert.equal(h.mounted.sheetPanEnabled, true);
      const snaps = sheet.props.interaction.allowedOffsets;
      assert.equal(snaps.length, 2);
      assert.equal(sheet.props.interaction.settle(snaps[1] + 1, 0), snaps[1]);
      await act(async () => sheet.props.onSnap(snaps[1]));
      assert.equal(sheet.props.interaction.targetOffset, snaps[1]);
      await press(tree, 'Contraer destinos');
      assert.equal(sheet.props.interaction.targetOffset, snaps[0]);
      assert.equal(id(tree, 'passenger-phase-presence').props.pointerEvents, 'box-none');
      assert.equal(id(tree, 'vima-ride-sheet-surface').props.pointerEvents, 'box-none');
      assert.equal(hasNav(tree), true);
      assert.equal(tree.root.findAll(n => typeof n.type === 'string' && n.props.accessibilityLabel?.startsWith('Reciente ')).length, Math.min(1, count));
      await act(async () => scroll.props.onScroll({ nativeEvent: { contentOffset: { y: 160 } } }));
      await press(tree, '¿A dónde vamos?');
      assert.equal(h.mounted.sheetPanEnabled, true);
      assert.equal(h.mounted.map, 1); assert.equal(h.mounted.unmountedMap, 0);
    } finally { await act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
  }
});

test('Motion 1.2 press/release and keyed entries use approved values without spatial Reduced Motion', async () => {
  for (const reduced of [false, true]) {
    const h = createHarness({}, { reduced });
    const { VimaButton } = h.load('src/design/components/VimaButton.tsx');
    const { ElementEntrance } = h.load('src/motion/ElementEntrance.tsx');
    let button: ReactTestRenderer;
    await act(async () => { button = create(React.createElement(VimaButton, { label: 'Probar', onPress() {} })); });
    try {
      const pressable = button!.root.findByType('Pressable' as never);
      const before = h.animations.length;
      await act(async () => pressable.props.onPressIn());
      assert.equal(h.animations.length - before, reduced ? 0 : 1);
      if (!reduced) assert.deepEqual([h.animations.at(-1).value, h.animations.at(-1).duration], [0.97, 110]);
      await act(async () => pressable.props.onPressOut());
      if (!reduced) assert.deepEqual([h.animations.at(-1).value, h.animations.at(-1).duration], [1, 160]);
    } finally { await act(async () => button!.unmount()); }
    let entry: ReactTestRenderer;
    await act(async () => { entry = create(React.createElement(ElementEntrance, { staggerIndex: 4 }, React.createElement('View'))); });
    try {
      const animated = entry!.root.findByType('AnimatedView' as never);
      assert.equal(style(animated).opacity, 0);
      assert.deepEqual(style(animated).transform, [{ translateY: reduced ? 0 : 6 }]);
      assert.equal(h.delays.at(-1), reduced ? undefined : 112);
      const count = h.delays.length;
      await act(async () => entry!.update(React.createElement(ElementEntrance, { staggerIndex: 0 }, React.createElement('View'))));
      assert.equal(h.delays.length, count); // Same keyed unit never restaggers on re-render.
      assert.equal(h.animations.at(-1).duration, 160);
    } finally { await act(async () => entry!.unmount()); }
    await act(async () => { entry = create(React.createElement(ElementEntrance, { staggerIndex: 5 }, React.createElement('View'))); });
    assert.equal(h.delays.length, reduced ? 0 : 1); // The sixth result has no delayed entrance.
    await act(async () => entry!.unmount());
  }
});

test('Passenger Home, Search and address controls have exactly one 0.97 press owner', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  const pressFeedback = async (label: string) => {
    const control = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === label && !n.props.disabled);
    assert.ok(control?.props.onPressIn, label);
    const before = h.animations.filter((a: { value: number }) => a.value === 0.97).length;
    await act(async () => control.props.onPressIn());
    assert.equal(h.animations.filter((a: { value: number }) => a.value === 0.97).length, before + 1, label);
    await act(async () => control.props.onPressOut());
    assert.deepEqual([h.animations.at(-1).value, h.animations.at(-1).duration], [1, 160], label);
  };
  try {
    await settle();
    for (const label of ['¿A dónde vamos?', 'Casa', 'Trabajo', 'Favoritos',
      `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`]) await pressFeedback(label);
    await press(tree, '¿A dónde vamos?');
    await pressFeedback('Volver');
    await pressFeedback(`${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await pressFeedback('Origen');
    await pressFeedback(`Destino ${fixturePlaces[1]!.name}`);
    await pressFeedback('Confirmar ubicaciones');
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-address-halo').length, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('Home and Search share one 1900 ms glow clock with matching; background and Reduced Motion stop it', async () => {
  for (const reduced of [false, true]) {
    const h = createHarness({}, { reduced });
    const { SearchInputGlow, SearchPulse, useSearchCycle } = h.load('src/motion/SearchPulse.tsx');
    function Probe({ mode, focused = false }: { mode: 'home' | 'search' | 'matching' | null; focused?: boolean }) {
      const cycle = useSearchCycle(mode !== null);
      return mode === 'matching' ? React.createElement(SearchPulse, { visible: true, expanded: false, cycle })
        : mode ? React.createElement(SearchInputGlow, { cycle, home: mode === 'home', focused }) : null;
    }
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(React.createElement(Probe, { mode: 'home' })); });
    try {
      const homeGlow = id(tree!, 'passenger-home-search-glow');
      assert.equal(style(homeGlow).boxShadow[0].color, '#00D68F');
      assert.equal(style(homeGlow).opacity, 0.18);
      const homeOpacity = style(homeGlow).opacity;
      assert.equal(h.repeats.length, reduced ? 0 : 1);
      if (!reduced) assert.ok(h.animations.some((animation: { duration: number }) => animation.duration === 1900));
      await act(async () => tree!.update(React.createElement(Probe, { mode: 'search' })));
      assert.equal(style(id(tree!, 'passenger-active-search-glow')).opacity, 0.20);
      await act(async () => tree!.update(React.createElement(Probe, { mode: 'search', focused: true })));
      await act(async () => tree!.update(React.createElement(Probe, { mode: 'search', focused: true })));
      const activeGlow = id(tree!, 'passenger-active-search-glow');
      assert.ok(style(activeGlow).opacity > homeOpacity);
      assert.ok(Math.abs(style(activeGlow).opacity - 0.38) < 1e-9);
      assert.equal(h.animations.at(-1).duration, 160);
      await act(async () => tree!.update(React.createElement(Probe, { mode: 'search' })));
      await act(async () => tree!.update(React.createElement(Probe, { mode: 'search' })));
      assert.equal(style(id(tree!, 'passenger-active-search-glow')).opacity, 0.20);
      assert.equal(h.repeats.length, reduced ? 0 : 1);
      await act(async () => tree!.update(React.createElement(Probe, { mode: 'matching' })));
      assert.equal(h.repeats.length, reduced ? 0 : 1);
      assert.equal(tree!.root.findAll(n => n.props.testID === 'passenger-active-search-glow').length, 0);
      const beforeBackground = h.cancellations.length;
      await act(async () => h.setAppState('background'));
      assert.ok(h.cancellations.length > beforeBackground);
      assert.equal(h.repeats.length, reduced ? 0 : 1);
      await act(async () => h.setAppState('active'));
      assert.equal(h.repeats.length, reduced ? 0 : 2);
      const beforeHidden = h.cancellations.length;
      await act(async () => tree!.update(React.createElement(Probe, { mode: null })));
      assert.ok(h.cancellations.length > beforeHidden);
      assert.equal(h.repeats.length, reduced ? 0 : 2);
    } finally { await act(async () => tree!.unmount()); }
  }
});

test('Home shows compact pin rows and a single search target while search results keep their details', async () => {
  const h = createHarness(); const fixture = createPassengerFixtureGateway(clock);
  const recent = fixturePlaces[1]!;
  const homonym = { ...fixturePlaces[2]!, name: recent.name };
  const tree: ReactTestRenderer = await h.render({ ...fixture.gateway, recentPlaces: async () => [recent, homonym] });
  try {
    await settle();
    const frame = id(tree, 'passenger-home-search-frame');
    const pill = id(tree, 'passenger-home-search');
    const glow = id(tree, 'passenger-home-search-glow');
    assert.equal(style(frame).position, 'relative');
    assert.equal(style(frame).height, 44);
    assert.equal(style(frame).marginHorizontal, undefined);
    assert.equal(style(frame).alignSelf, 'stretch');
    assert.equal(style(frame).width, undefined);
    assert.equal(restingStyle(pill).height, 44);
    assert.equal(restingStyle(pill).width, '100%');
    assert.equal(restingStyle(pill).paddingHorizontal, 12);
    assert.equal(restingStyle(pill).marginHorizontal, undefined);
    assert.equal(restingStyle(pill).borderRadius, 24);
    assert.equal(restingStyle(pill).gap, 8);
    assert.equal(restingStyle(pill).alignItems, 'center');
    assert.equal(restingStyle(pill).justifyContent, 'flex-start');
    assert.equal(restingStyle(pill).paddingLeft, undefined);
    assert.equal(restingStyle(pill).paddingRight, undefined);
    const iconFrame = id(tree, 'passenger-home-search-icon-frame');
    assert.equal(style(iconFrame).width, 24);
    assert.equal(style(iconFrame).height, 24);
    assert.equal(style(iconFrame).alignItems, 'center');
    assert.equal(style(iconFrame).justifyContent, 'center');
    const searchGlyph = iconFrame.findAll(n => String(n.type) === 'Text')[0]!;
    assert.equal(style(searchGlyph).fontSize, 24);
    assert.equal(style(searchGlyph).lineHeight, 24);
    const searchText = pill.findAll(n => n.props.children === '¿A dónde vamos?' && String(n.type) === 'Text')[0]!;
    assert.equal(style(searchText).fontSize, 16);
    assert.equal(style(searchText).top, undefined);
    assert.equal(style(searchText).transform, undefined);
    assert.equal(restingStyle(pill).backgroundColor, '#FFFFFF');
    assert.equal(style(searchText).color, '#6B6F6E');
    assert.equal(frame.findAllByType('Pressable' as never).length, 1);
    assert.ok(restingStyle(pill).boxShadow.length > 0);
    assert.deepEqual(Object.assign({}, ...pill.props.style({ pressed: true }).filter(Boolean)).boxShadow, []);
    assert.equal(Object.assign({}, ...pill.props.style({ pressed: true }).filter(Boolean)).justifyContent, 'flex-start');
    assert.equal(Object.assign({}, ...pill.props.style({ pressed: true }).filter(Boolean)).paddingHorizontal, 12);
    assert.equal(style(host(tree, 'SheetBoundary')).backgroundColor, 'transparent');
    assertDetachedSurface(tree);
    assert.equal(style(id(tree, 'passenger-sheet-viewport')).borderTopLeftRadius, undefined);
    assert.equal(style(id(tree, 'passenger-sheet-viewport')).borderTopRightRadius, undefined);
    assert.equal(style(glow).borderRadius, 24);
    assert.deepEqual([style(glow).top, style(glow).right, style(glow).bottom, style(glow).left], [0, 0, 0, 0]);
    assert.equal(style(glow).position, 'absolute');
    assert.equal(style(glow).opacity, 0.18);
    assert.equal(frame.findAll(n => n.props.testID === 'passenger-home-search-glow').length, 1);
    const homeRecent = tree.root.findAllByType('Pressable' as never)
      .find(n => n.props.accessibilityLabel === `${recent.name}, ${recent.address}`);
    assert.ok(homeRecent);
    const recentStyle = Object.assign({}, ...homeRecent.props.style({ pressed: false }).flat(Infinity).filter(Boolean));
    assert.equal(recentStyle.backgroundColor, 'transparent');
    assert.ok(recentStyle.borderTopWidth > 0);
    assert.ok(homeRecent.findAll(n => String(n.type) === 'Text' && n.props.children === recent.address).length);
    assert.equal(tree.root.findAll(n => n.props.accessibilityLabel === 'Ver todos').length, 1);
    assert.equal(recentStyle.boxShadow, undefined);
    assert.equal(recentStyle.borderBottomWidth, 0);
    assert.equal(homeRecent.findAll(n => typeof n.type === 'function' && n.type.name === 'PlaceThumbnail').length, 0);
    assert.ok(homeRecent.findAll(n => n.props.name === 'clock').length);
    assert.ok(recentStyle.minHeight >= 44);
    await press(tree, '¿A dónde vamos?');
    const input = host(tree, 'TextInput');
    const fieldHeight = style(id(tree, 'passenger-search-field')).height;
    await act(async () => input.props.onFocus());
    assert.equal(style(id(tree, 'passenger-search-field')).height, fieldHeight);
    await act(async () => input.props.onChangeText('Plaza')); await settle();
    assert.equal(style(id(tree, 'passenger-search-field')).borderColor, '#00826F');
    await act(async () => input.props.onBlur());
    await act(async () => input.props.onChangeText('Plaz')); await settle();
    assert.equal(style(id(tree, 'passenger-search-field')).borderColor, '#00D68F');
    assert.ok(id(tree, 'passenger-active-search-glow'));
    const results = id(tree, 'passenger-search-results');
    const rows = results.findAllByType('Pressable' as never);
    assert.ok(rows.length >= 1);
    for (const row of rows) {
      const resting = restingStyle(row);
      assert.equal(resting.boxShadow, undefined);
      assert.equal(resting.minHeight, 56);
      assert.equal(resting.borderBottomWidth, 1);
      assert.ok(row.findAll(n => n.props.size === 48 && typeof n.type === 'function' && n.type.name === 'PlaceThumbnail').length === 1);
      assert.ok(row.findAll(n => n.props.name === 'chevron').length >= 1);
      assert.ok(row.props.accessibilityLabel.includes('Plaza'));
    }
    const before = h.animations.length;
    await act(async () => rows[0]!.props.onPressIn());
    assert.deepEqual([h.animations.at(-1).value, h.animations.at(-1).duration], [0.97, 110]);
    await act(async () => rows[0]!.props.onPressOut());
    assert.ok(h.animations.length > before);
    assert.ok(h.delays.includes(28));
    assert.equal(fieldHeight, 52);
    assert.ok(id(tree, 'passenger-active-search-glow'));
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-home-search-glow').length, 0);
    assert.equal(h.repeats.length, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('Search keeps saved/recent/popular lists and hides only the approved Vima Local presentation', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const favorite = { ...fixturePlaces[1]!, id: 'favorite', name: 'Favorito de prueba' };
  const recent = { ...fixturePlaces[2]!, id: 'recent', name: 'Reciente de prueba' };
  const popular = { ...fixturePlaces[3]!, id: 'popular', name: 'Popular de prueba' };
  const featured = { ...fixturePlaces[0]!, id: 'featured', name: 'Local de prueba' };
  const tree: ReactTestRenderer = await h.render({ ...fixture.gateway,
    favoritePlaces: async () => [favorite], recentPlaces: async () => [recent],
    discoverPlaces: async () => ({ popular: [popular], featured: [featured] }),
  });
  try {
    await settle(); await press(tree, '¿A dónde vamos?'); await settle();
    assertDetachedSurface(tree);
    assert.equal(tree.root.findAll(n => typeof n.type === 'string' && n.props.children === 'Vima Local').length, 0);
    assert.equal(tree.root.findAll(n => typeof n.type === 'string' && n.props.accessibilityLabel === `${featured.name}, ${featured.address}`).length, 0);
    for (const place of [favorite, recent, popular]) {
      const row = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === `${place.name}, ${place.address}`);
      assert.ok(row, place.name);
      assert.equal(restingStyle(row).boxShadow, undefined);
      assert.equal(restingStyle(row).borderBottomWidth, 1);
      assert.ok(row.findAll(n => n.props.size === 48 && typeof n.type === 'function' && n.type.name === 'PlaceThumbnail').length === 1);
      assert.ok(row.findAll(n => n.props.name === 'chevron').length >= 1);
    }
    assert.equal(h.delays.length, 0); // Initial collections do not stagger on re-render.
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('Search animates only the first five unseen canonical places, never details updates or rerenders', async () => {
  for (const reduced of [false, true]) {
    const fixture = createPassengerFixtureGateway(clock); const h = createHarness({}, { reduced });
    const initial = Array.from({ length: 7 }, (_, index) => ({ ...fixturePlaces[0]!, id: `result-${index}`,
      canonicalId: index === 2 ? undefined : `canonical-${index}`, name: `Lugar ${index}`, address: `Calle ${index}` }));
    let offered = initial;
    const tree: ReactTestRenderer = await h.render({ ...fixture.gateway, recentPlaces: async () => [],
      findPlaces: async () => offered });
    const rows = () => tree.root.findAll(n => typeof n.type === 'function' && n.type.name === 'PlaceRow' && n.props.exit);
    try {
      await settle(); await press(tree, '¿A dónde vamos?');
      const input = host(tree, 'TextInput');
      await act(async () => input.props.onChangeText('zz')); await settle();
      const scenePresence = id(tree, 'passenger-phase-presence');
      assert.equal(rows().length, 7);
      assert.deepEqual(rows().map(row => row.props.animateEntry), [true, true, true, true, true, false, false]);
      assert.deepEqual(rows().slice(0, 5).map(row => row.props.staggerIndex), [0, 1, 2, 3, 4]);
      const firstPresence = rows()[0]!.find(n => typeof n.type === 'function' && n.type.name === 'ElementEntrance');
      assert.equal(firstPresence.props.distance, 9);
      assert.equal(firstPresence.props.timing.duration, 180);
      if (reduced) assert.deepEqual(style(firstPresence.findByType('AnimatedView' as never)).transform, [{ translateY: 0 }]);
      if (reduced) assert.equal(h.delays.length, 0);
      else for (const delay of [28, 56, 84, 112]) assert.ok(h.delays.includes(delay));
      assert.ok(h.animations.some((a: { value: number; duration: number }) => a.value === 1 && a.duration === 180));
      const listEnters = h.animations.filter((a: { value: number; duration: number }) => a.value === 1 && a.duration === 180).length;
      await act(async () => input.props.onFocus());
      assert.equal(rows().every(row => !row.props.animateEntry), true);
      assert.equal(h.animations.filter((a: { value: number; duration: number }) => a.value === 1 && a.duration === 180).length,
        listEnters);
      offered = [{ ...initial[0]!, id: 'provider-details-update', name: 'Lugar 0 actualizado' },
        ...initial.slice(1).map(place => place.id === 'result-2' ? { ...place, canonicalId: 'canonical-2' } : place),
        { ...fixturePlaces[0]!, id: 'new-result', canonicalId: 'canonical-new', name: 'Lugar nuevo', address: 'Calle nueva' }];
      await act(async () => input.props.onChangeText('zzz')); await settle();
      assert.equal(id(tree, 'passenger-phase-presence'), scenePresence);
      assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
      assert.equal(rows().length, 8);
      assert.equal(rows().find(row => row.props.place.canonicalId === 'canonical-0')?.props.place.id, 'provider-details-update');
      assert.equal(rows().find(row => row.props.place.canonicalId === 'canonical-0')?.props.animateEntry, false);
      assert.equal(rows().find(row => row.props.place.canonicalId === 'canonical-2')?.props.animateEntry, false);
      assert.equal(rows().filter(row => row.props.animateEntry).length, 1);
      assert.equal(rows().find(row => row.props.place.canonicalId === 'canonical-new')?.props.staggerIndex, 0);
      assert.equal(rows().find(row => row.props.place.canonicalId === 'canonical-new')?.props.animateEntry, true);
    } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
  }
});

test('Reduced Motion keeps the Home search fill, field border and stationary halos', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness({}, { reduced: true });
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle();
    assert.equal(restingStyle(id(tree, 'passenger-home-search')).backgroundColor, '#FFFFFF');
    assert.equal(style(id(tree, 'passenger-home-search-glow')).opacity, 0.18);
    await press(tree, '¿A dónde vamos?');
    assert.equal(style(id(tree, 'passenger-search-field')).borderColor, '#00D68F');
    assert.equal(style(id(tree, 'passenger-active-search-glow')).opacity, 0.20);
    assert.equal(h.repeats.length, 0);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('review and confirmation put one green address panel first in the sheet content', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  const checkAddresses = () => {
    const frame = id(tree, 'passenger-address-frame');
    const halo = id(tree, 'passenger-address-halo');
    const panel = id(tree, 'passenger-address-panel');
    const origin = id(tree, 'passenger-origin-row');
    const destination = id(tree, 'passenger-destination-row');
    assert.equal(panel.findAll(n => n.props.testID === 'passenger-origin-row').length, 1);
    assert.equal(panel.findAll(n => n.props.testID === 'passenger-destination-row').length, 1);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-address-panel').length, 1);
    const content = id(tree, 'passenger-sheet-content');
    assert.equal(id(tree, 'passenger-sheet-header').findAll(n => n.props.testID === 'passenger-address-panel').length, 0);
    assert.equal(content.findAll(n => n.props.testID === 'passenger-address-panel').length, 1);
    assert.equal(content.findAll(n => n.props.testID === 'passenger-address-frame')[0], frame);
    assert.equal(tree.root.findAll(n => ['passenger-floating-accessory', 'passenger-accessory-gap',
      'passenger-panel-background'].includes(n.props.testID)).length, 0);
    assert.equal(panel.findAll(n => n.props.testID === 'passenger-address-divider').length, 1);
    assert.equal(style(panel).backgroundColor, '#FFFFFF');
    assert.equal(style(panel).borderColor, '#00D68F');
    assert.equal(style(panel).borderRadius, 16);
    assert.equal(style(panel).boxShadow, undefined);
    assert.equal(frame.findAll(n => n.props.testID === 'passenger-address-halo').length, 1);
    assert.equal(style(frame).position, 'relative');
    assert.equal(halo.props.pointerEvents, 'none');
    assert.equal(style(halo).position, 'absolute');
    assert.deepEqual([style(halo).top, style(halo).right, style(halo).bottom, style(halo).left], [0, 0, 0, 0]);
    assert.equal(style(halo).borderRadius, style(panel).borderRadius);
    assert.equal(style(halo).opacity, 0.18);
    assert.deepEqual(style(halo).boxShadow, [{ offsetX: 0, offsetY: 0, blurRadius: 16,
      spreadDistance: 4, color: '#00D68F' }]);
    for (const row of [origin, destination]) {
      const s = restingStyle(row);
      assert.equal(s.borderWidth, 0);
      assert.equal(s.borderRadius, 0);
      assert.deepEqual(s.boxShadow, []);
      assert.equal(s.backgroundColor, 'transparent');
      assert.equal(s.minHeight, 46);
      assert.notEqual(row.props.disabled, true);
      assert.equal(typeof row.props.onPress, 'function');
    }
    assert.equal(origin.findAll(n => style(n).backgroundColor === '#00D68F').length >= 1, true);
    assert.equal(destination.findAll(n => style(n).backgroundColor === '#FF3830').length >= 1, true);
    assert.match(origin.props.accessibilityLabel, /^Origen/);
    assert.match(destination.props.accessibilityLabel, /^Destino /);
  };
  try {
    await settle(); await press(tree, '¿A dónde vamos?');
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    checkAddresses();
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, 40);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopRightRadius, 40);
    assert.equal(style(host(tree, 'SheetBoundary')).borderBottomLeftRadius ?? 0, 0);
    assert.equal(style(host(tree, 'SheetBoundary')).borderBottomRightRadius ?? 0, 0);
    const reviewOrder = id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-address-frame' ||
      n.props.label === 'Agregar a Favoritos' || n.props.label === 'Confirmar ubicaciones').map(n => n.props.testID ?? n.props.label);
    assert.deepEqual(reviewOrder, ['passenger-address-frame', 'Confirmar ubicaciones']);
    assert.equal(h.repeats.length, 1);
    await press(tree, 'Confirmar ubicaciones'); await settle();
    checkAddresses();
    const confirmOrder = id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-address-frame' ||
      n.props.label === 'Duración' || n.props.label === 'Solicitar viaje').map(n => n.props.testID ?? n.props.label);
    assert.deepEqual(confirmOrder, ['passenger-address-frame', 'Duración', 'Solicitar viaje']);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, 40);
    assert.equal(h.repeats.length, 1);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
    await press(tree, 'Solicitar viaje'); await settle();
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, undefined);
    assert.equal(h.repeats.length, 2); // Home stops before matching starts its use of the shared cycle.
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-active-search-glow').length, 0);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('destination Search places its sole input after the handle inside the measured panel', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(); await mapLayout(tree);
    assertDetachedSurface(tree);
    assert.equal(style(id(tree, 'passenger-sheet-viewport')).borderBottomLeftRadius, 24);
    assert.equal(style(id(tree, 'passenger-sheet-viewport')).borderBottomRightRadius, 24);
    assert.equal(style(id(tree, 'passenger-sheet-viewport')).backgroundColor, 'transparent');
    assert.equal(style(id(tree, 'passenger-panel-header')).backgroundColor, undefined);
    assert.equal(style(id(tree, 'passenger-sheet-viewport')).overflow, 'hidden');
    assert.equal(style(host(tree, 'SheetBoundary')).borderBottomLeftRadius, undefined);
    assert.equal(style(host(tree, 'SheetBoundary')).borderBottomRightRadius, undefined);
    await press(tree, '¿A dónde vamos?');
    const header = id(tree, 'passenger-sheet-header');
    assert.equal(header.findAll(n => n.props.children === '¿A dónde vamos?').length, 0);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-search-title-reserve').length, 0);
    assertDetachedSurface(tree);
    assert.equal(style(id(tree, 'passenger-panel-header')).backgroundColor, undefined);
    assert.equal(header.findAll(n => n.props.testID === 'passenger-floating-accessory').length, 0);
    assert.equal(header.findAll(n => n.props.testID === 'passenger-accessory-gap').length, 0);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-destination-search-title').length, 0);
    assert.equal(header.findAll(n => n.props.testID === 'passenger-search-field').length, 1);
    assert.equal(header.findAllByType('TextInput' as never).length, 1);
    assert.equal(id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-search-field').length, 0);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-search-field').length, 1);
    const input = host(tree, 'TextInput');
    assert.equal(input.props.autoFocus, true);
    assert.equal(style(id(tree, 'passenger-search-field')).height, 52);
    assert.equal(style(id(tree, 'passenger-panel-header')).paddingHorizontal, 20);
    assert.equal(style(id(tree, 'passenger-search-field').parent!).alignSelf, 'stretch');
    await act(async () => input.props.onChangeText(fixturePlaces[1]!.name)); await settle();
    assert.ok(id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-search-results').length === 1);
    assert.equal(host(tree, 'SheetBoundary').props.interaction.targetOffset, 84);
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-destination-search-title').length, 0);
    await press(tree, 'Confirmar ubicaciones');
    const confirmation = id(tree, 'passenger-confirmation-pill');
    assert.equal(style(confirmation).height, 40);
    assert.equal(style(confirmation).top, 40);
    assert.equal(style(confirmation).alignSelf, 'center');
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('review, confirmation and requesting measure addresses inside content; later phases remove them', async () => {
  let finishRequest: (() => void) | undefined;
  const requestClock = { after: () => () => {}, delay: () => new Promise<void>(resolve => { finishRequest = resolve; }) };
  const fixture = createPassengerFixtureGateway(requestClock); fixture.controls.setStop(true);
  const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(); await mapLayout(tree);
    await press(tree, '¿A dónde vamos?');
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await settle();
    const reviewingContent = id(tree, 'passenger-sheet-content');
    assert.equal(reviewingContent.findAll(n => n.props.testID === 'passenger-address-panel').length, 1);
    assert.equal(id(tree, 'passenger-sheet-header').findAll(n => n.props.testID === 'passenger-address-panel').length, 0);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-stop-row').length, 1);
    assert.equal(id(tree, 'passenger-stop-row').props.disabled, true);
    assert.equal(id(tree, 'passenger-stop-row').props.onPress, undefined);
    assert.equal(id(tree, 'passenger-address-panel').findAll(n => n.props.testID === 'passenger-address-divider').length, 2);
    const reviewHeight = await measure(tree, 224, 28);
    assert.equal(reviewHeight, 252); // Address rows and actions are included once in content height.
    await press(tree, 'Confirmar ubicaciones');
    assert.equal(id(tree, 'passenger-sheet-header').findAll(n => n.props.testID === 'passenger-address-panel').length, 0);
    assert.equal(id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-address-panel').length, 1);
    const panel = id(tree, 'passenger-address-panel');
    const stop = id(tree, 'passenger-stop-row');
    assert.equal(stop.props.disabled, true);
    assert.equal(stop.props.onPress, undefined);
    assert.match(stop.props.accessibilityLabel, new RegExp(fixturePlaces[3]!.name));
    assert.equal(panel.findAll(n => n.props.testID === 'passenger-address-divider').length, 2);
    assert.deepEqual(restingStyle(stop).boxShadow, []);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, 40);
    const confirmHeight = await measure(tree, 264, 28);
    assert.equal(confirmHeight, 292);
    await press(tree, 'Solicitar viaje');
    assert.equal(id(tree, 'passenger-sheet-header').findAll(n => n.props.testID === 'passenger-address-panel').length, 0);
    assert.equal(id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-address-panel').length, 1);
    assert.equal(id(tree, 'passenger-stop-row').props.disabled, true);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, 40);
    const requestingOrder = id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-address-frame' ||
      n.props.label === 'Duración' || n.props.label === 'Solicitar viaje').map(n => n.props.testID ?? n.props.label);
    assert.deepEqual(requestingOrder, ['passenger-address-frame', 'Duración', 'Solicitar viaje']);
    assert.equal(id(tree, 'passenger-phase-presence').props.exiting, undefined);
    assert.equal(id(tree, 'passenger-panel-header').findAll(n => n.props.children === 'Confirma tu viaje').length, 0);
    assert.ok(finishRequest);
    await act(async () => finishRequest!()); await settle();
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-address-frame').length, 0);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, undefined);
    await act(async () => fixture.controls.advance('assigned')); await settle();
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-address-frame').length, 0);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, undefined);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { finishRequest?.(); await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('one stable phase presence uses 12 dp with 240/300 ms and preserves the inner scene animations', async () => {
  for (const reduced of [false, true]) {
    const fixture = createPassengerFixtureGateway(clock); const h = createHarness({}, { reduced });
    const tree: ReactTestRenderer = await h.render(fixture.gateway);
    const presence = () => id(tree, 'passenger-phase-presence');
    const firstPresence = presence();
    const check = (duration: number) => {
      const node = presence();
      assert.equal(node, firstPresence);
      assert.equal(node.props.exiting, undefined);
      assert.equal(node.props.entering, undefined);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-phase-presence').length, 1);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-sheet-content').length, 1);
      assert.deepEqual(style(node).transform, [{ translateY: 0 }]); // settled in the renderer double
      assert.ok(style(node).opacity > 0);
      assert.ok(h.animations.some((a: { value: number; duration: number }) => a.value === 1 && a.duration === duration));
    };
    try {
      await settle();
      await press(tree, '¿A dónde vamos?'); check(240);
      await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`); check(240);
      await press(tree, 'Confirmar ubicaciones'); check(240);
      await press(tree, 'Solicitar viaje'); check(300);
      assert.ok(tree.root.findAll(n => n.props.testID === 'passenger-active-search-glow').length === 0);
      await act(async () => fixture.controls.advance('assigned')); await settle(); check(300);
      assert.ok(h.cancellations.length >= 5);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-active-search-glow').length, 0);
      assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
    } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
  }
});

test('phase transition remains visible, interruptible, and spatially still under Reduced Motion', async () => {
  for (const reduced of [false, true]) {
    const h = createHarness({}, { reduced });
    const { PassengerScenePresence, passengerSceneStyle, passengerSceneOpacityFloor } =
      h.load('src/motion/PassengerScenePresence.tsx');
    assert.ok(passengerSceneOpacityFloor > 0);
    assert.deepEqual(passengerSceneStyle(0, reduced), {
      opacity: passengerSceneOpacityFloor, transform: [{ translateY: reduced ? 0 : 12 }],
    });
    assert.deepEqual(passengerSceneStyle(1, reduced), {
      opacity: 1, transform: [{ translateY: 0 }],
    });
    const render = (scene: string) => React.createElement(PassengerScenePresence, { scene }, React.createElement('View'));
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(render('home')); });
    const node = id(tree!, 'passenger-phase-presence');
    try {
      assert.equal(style(node).opacity, 1); // First Home paint is not an entrance from zero.
      await act(async () => tree!.update(render('search')));
      await act(async () => tree!.update(render('reviewing')));
      await act(async () => tree!.update(render('confirm')));
      await act(async () => tree!.update(render('home')));
      assert.equal(id(tree!, 'passenger-phase-presence'), node);
      assert.equal(tree!.root.findAll(n => n.props.testID === 'passenger-phase-presence').length, 1);
      assert.equal(node.props.exiting, undefined);
      assert.equal(h.animations.filter((a: { value: number; duration: number }) => a.value === 1 && a.duration === 240).length, 4);
      assert.ok(h.cancellations.length >= 4);
      await act(async () => tree!.update(render('matching')));
      assert.equal(h.animations.at(-1).duration, 300);
    } finally { await act(async () => tree!.unmount()); }
  }
});

test('measurement generations revalidate stable native header/content/viewport without remount or stale route fit', async () => {
  const previousFrame = globalThis.requestAnimationFrame;
  const previousCancel = globalThis.cancelAnimationFrame;
  const frames = new Map<number, FrameRequestCallback>();
  let nextFrame = 0;
  globalThis.requestAnimationFrame = callback => { const handle = ++nextFrame; frames.set(handle, callback); return handle; };
  globalThis.cancelAnimationFrame = handle => { if (typeof handle === 'number') frames.delete(handle); };
  const flushFrame = async () => { const pending = [...frames.values()]; frames.clear();
    await act(async () => { for (const callback of pending) callback(0); }); };
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  const fit = () => host(tree, 'PassengerMapContent').props.fitRoute;
  const nodes = () => ['passenger-phase-presence', 'passenger-sheet-header', 'passenger-sheet-viewport',
    'passenger-sheet-content'].map(testID => id(tree, testID));
  const firstNodes = nodes();
  const assertStable = () => { assert.deepEqual(nodes(), firstNodes);
    for (const testID of ['passenger-phase-presence', 'passenger-sheet-header', 'passenger-sheet-viewport',
      'passenger-sheet-content']) assert.equal(tree.root.findAll(n => n.props.testID === testID).length, 1); };
  const nativeHeights = (header: number, content: number, viewport: number) => {
    h.nativeHeights.set('passenger-sheet-header', header);
    h.nativeHeights.set('passenger-sheet-content', content);
    h.nativeHeights.set('passenger-sheet-viewport', viewport);
  };
  try {
    await settle(); await mapLayout(tree);
    const homeHeight = await measure(tree, 250, 96);
    nativeHeights(96, 250, homeHeight - 96); await flushFrame();
    await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    const oldVisible = host(tree, 'SheetBoundary').props.onVisibleHeightChange;
    await press(tree, '¿A dónde vamos?'); assertStable();
    const searchVisible = host(tree, 'SheetBoundary').props.onVisibleHeightChange;
    assert.notEqual(searchVisible, oldVisible); // A new generation without a new React node.
    const searchInput = host(tree, 'TextInput');
    await act(async () => searchInput.props.onChangeText('Parque')); await settle();
    assert.equal(host(tree, 'TextInput'), searchInput); assertStable();
    nativeHeights(96, 250, homeHeight - 96); await flushFrame(); // Same physical heights, no onLayout.
    const oldHeaderLayout = id(tree, 'passenger-sheet-header').props.onLayout;
    const oldContentLayout = id(tree, 'passenger-sheet-content').props.onLayout;
    const oldViewportLayout = id(tree, 'passenger-sheet-viewport').props.onLayout;
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`); assertStable();
    assert.equal(fit(), undefined);
    await mapLayout(tree);
    await act(async () => {
      oldHeaderLayout({ nativeEvent: { layout: { height: 999 } } });
      oldContentLayout({ nativeEvent: { layout: { height: 999 } } });
      oldViewportLayout({ nativeEvent: { layout: { height: 999 } } });
      oldVisible(999);
    });
    assert.equal(fit(), undefined); // Previous generation cannot authorize reviewing.
    nativeHeights(28, 250, 250); await flushFrame();
    assert.equal(fit(), undefined); // Layout is ready, but the real sheet is still moving.
    await act(async () => host(tree, 'SheetBoundary').props.onVisibleHeightChange(278));
    const reviewingFit = fit(); assert.ok(reviewingFit);
    assert.equal(reviewingFit.sheetHeight, 278);
    const reviewingVisible = host(tree, 'SheetBoundary').props.onVisibleHeightChange;
    const oldReviewViewport = id(tree, 'passenger-sheet-viewport').props.onLayout;
    await press(tree, 'Confirmar ubicaciones'); assertStable();
    assert.equal(fit(), undefined);
    assert.notEqual(host(tree, 'SheetBoundary').props.onVisibleHeightChange, reviewingVisible);
    await act(async () => oldReviewViewport({ nativeEvent: { layout: { height: 999 } } }));
    assert.equal(fit(), undefined);
    nativeHeights(28, 250, 250); await flushFrame(); // No layout event: native measure revalidates this generation.
    const confirmedFit = fit(); assert.ok(confirmedFit);
    assert.equal(confirmedFit.sheetHeight, 278);
    assert.equal(confirmedFit.confirmationBottomPadding, 28);
    await act(async () => id(tree, 'passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height: 300 } } }));
    assert.equal(host(tree, 'SheetBoundary').props.interaction.height -
      host(tree, 'SheetBoundary').props.interaction.targetOffset, 328);
    await press(tree, 'Volver'); assertStable();
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally {
    await act(async () => tree.unmount()); fixture.controls.dispose();
    globalThis.requestAnimationFrame = previousFrame;
    globalThis.cancelAnimationFrame = previousCancel;
  }
});

test('route fit waits for the actual sheet rest footprint, not just final content layout', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  const fit = () => host(tree, 'PassengerMapContent').props.fitRoute;
  try {
    await settle(); await mapLayout(tree); await measure(tree);
    await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await mapLayout(tree); await measure(tree, 250);
    await press(tree, 'Confirmar ubicaciones');
    await act(async () => {
      id(tree, 'passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height: 400 } } });
      id(tree, 'passenger-sheet-header').props.onLayout({ nativeEvent: { layout: { height: 28 } } });
      id(tree, 'passenger-sheet-viewport').props.onLayout({ nativeEvent: { layout: { height: 400 } } });
    });
    assert.equal(fit(), undefined);
    await act(async () => host(tree, 'SheetBoundary').props.onVisibleHeightChange(350));
    assert.equal(fit(), undefined);
    await act(async () => host(tree, 'SheetBoundary').props.onVisibleHeightChange(428));
    const confirmed = fit(); assert.equal(confirmed.sheetHeight, 428);
    await measure(tree, 400); assert.equal(fit().sequence, confirmed.sequence);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('origin, destination, quote identity and route geometry updates never replace measured React nodes', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  let quoteVersion = 0;
  const gateway = { ...fixture.gateway, quote: async (draft: Parameters<typeof fixture.gateway.quote>[0]) => {
    const base = fixtureQuote(draft);
    quoteVersion += 1;
    return { ...base, id: `${base.id}-version-${quoteVersion}`, route: { type: 'Feature' as const,
      properties: {}, geometry: { type: 'LineString' as const,
        coordinates: [draft.origin.coordinate, [-99.88 + quoteVersion / 10000, 19.78], draft.destination.coordinate] } } };
  } };
  const tree: ReactTestRenderer = await h.render(gateway);
  const stable = ['passenger-phase-presence', 'passenger-sheet-header', 'passenger-sheet-viewport',
    'passenger-sheet-content'].map(testID => id(tree, testID));
  const check = () => { for (let index = 0; index < stable.length; index += 1) {
    const testID = stable[index]!.props.testID;
    assert.equal(id(tree, testID), stable[index]);
    assert.equal(tree.root.findAll(n => n.props.testID === testID).length, 1);
  } };
  try {
    await settle(); await press(tree, '¿A dónde vamos?'); check();
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`); check();
    assert.equal(quoteVersion, 1);
    const firstQuote = host(tree, 'PassengerMapContent').props.quote;
    assert.match(firstQuote.id, /version-1$/);
    const firstGeneration = host(tree, 'SheetBoundary').props.onVisibleHeightChange;
    await press(tree, 'Origen'); check();
    await press(tree, `${fixturePlaces[2]!.name}, ${fixturePlaces[2]!.address}`); check();
    assert.equal(quoteVersion, 2);
    const secondQuote = host(tree, 'PassengerMapContent').props.quote;
    assert.notEqual(secondQuote.origin.id, firstQuote.origin.id);
    assert.notDeepEqual(secondQuote.route.geometry, firstQuote.route.geometry);
    assert.notEqual(host(tree, 'SheetBoundary').props.onVisibleHeightChange, firstGeneration);
    await press(tree, `Destino ${fixturePlaces[1]!.name}`); check();
    await press(tree, `${fixturePlaces[0]!.name}, ${fixturePlaces[0]!.address}`); check();
    assert.equal(quoteVersion, 3);
    const thirdQuote = host(tree, 'PassengerMapContent').props.quote;
    assert.notEqual(thirdQuote.destination.id, secondQuote.destination.id);
    assert.notEqual(thirdQuote.id, secondQuote.id);
    assert.notDeepEqual(thirdQuote.route.geometry, secondQuote.route.geometry);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});
async function press(tree: ReactTestRenderer, label: string) {
  const node = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === label && n.props.onPress);
  assert.ok(node, label); assert.ok(!node.props.disabled);
  await act(async () => node.props.onPress()); await settle();
}
async function mapLayout(tree: ReactTestRenderer, previousSheetFrameHeight = 700) {
  await act(async () => id(tree, 'passenger-map-surface').props.onLayout({ nativeEvent: {
    layout: { width: 390, height: previousSheetFrameHeight + 28 } } }));
}
async function measure(tree: ReactTestRenderer, content = 250, header = 28) {
  await act(async () => {
    id(tree, 'passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height: content } } });
    id(tree, 'passenger-sheet-header').props.onLayout({ nativeEvent: { layout: { height: header } } });
  });
  const interaction = host(tree, 'SheetBoundary').props.interaction;
  const visible = interaction.height - interaction.targetOffset;
  await act(async () => {
    id(tree, 'passenger-sheet-viewport').props.onLayout({ nativeEvent: { layout: { height: visible - header } } });
    host(tree, 'SheetBoundary').props.onVisibleHeightChange(visible);
  });
  return visible;
}

test('global status chrome leaves Passenger edge-to-edge geometry and safe chrome intact', async context => {
  const previous = process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY;
  process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY = 'display-test-only';
  context.after(() => { if (previous === undefined) delete process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY;
    else process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY = previous; });
  for (const [top, bottom] of [[0, 0], [24, 16], [48, 34]]) {
    const h = createHarness({}, { insets: { top, bottom, left: 0, right: 0 } });
    const fixture = createPassengerFixtureGateway(clock); const tree: ReactTestRenderer = await h.render(fixture.gateway);
    try {
      await settle();
      assert.equal(style(id(tree, 'passenger-root')).backgroundColor, '#F6F7F8');
      assert.equal(tree.root.findAllByType('SafeAreaView' as never).length, 0);
      assert.equal(tree.root.findAllByType('StatusBar' as never).length, 0);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-map-top-gap').length, 0);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-status-surface').length, 0);
      const surface = id(tree, 'passenger-map-surface');
      assert.equal(style(surface).flex, 1);
      assert.equal(style(surface).marginHorizontal, undefined);
      assert.equal(style(surface).overflow, undefined);
      assert.equal(surface.props.collapsable, false);
      await act(async () => surface.props.onLayout({ nativeEvent: { layout: { width: 390, height: 700 + top! + 4 } } }));
      assert.equal(host(tree, 'SheetBoundary').props.interaction.height, 700);
      const mapViewport = surface.findAllByType('View' as never).find(n => style(n).marginHorizontal === 4);
      assert.ok(mapViewport);
      assert.equal(mapViewport!.props.collapsable, false);
      assert.equal(style(mapViewport!).borderTopLeftRadius, 24); assert.equal(style(mapViewport!).borderTopRightRadius, 24);
      assert.equal(style(mapViewport!).overflow, 'hidden'); assert.equal(style(mapViewport!).borderWidth, undefined);
      assert.equal(mapViewport!.findAllByType('NativeMapBoundary' as never).length, 1);
      assert.equal(mapViewport!.findAllByType('SheetBoundary' as never).length, 0);
      assert.equal(style(host(tree, 'SheetBoundary')).marginHorizontal, undefined);
      const chrome = id(tree, 'passenger-top-chrome');
      assert.equal(style(chrome).position, 'absolute'); assert.equal(style(chrome).top, top! + 8);
      assert.equal(style(chrome).minHeight, 44); assert.equal(style(chrome).right, 16);
      assert.equal(style(chrome).left, 16); assert.equal(style(chrome).backgroundColor, undefined);
      assert.equal(host(tree, 'PassengerMapContent').props.topOcclusion, top! + 72);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-confirmation-pill').length, 0);
      assert.equal(chrome.findAllByType('Image' as never).length, 0);
      assert.equal(style(chrome).justifyContent, 'flex-end');
      assert.equal(chrome.props.pointerEvents, 'box-none');
      const savedButtons = id(tree, 'passenger-saved-place-buttons');
      assert.equal(style(savedButtons).gap, 20);
      assert.equal(style(savedButtons).boxShadow, undefined);
      for (const label of ['Casa', 'Trabajo', 'Favoritos']) {
        const button = savedButtons.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === label)!;
        assert.equal(restingStyle(button).borderRadius, 22);
        assert.equal(restingStyle(button).height, 44);
        assert.ok(restingStyle(button).boxShadow.length > 0);
        assert.equal(style(button.parent!).boxShadow, undefined);
      }
      const search = id(tree, 'passenger-home-search');
      const searchStyle = Object.assign({}, ...search.props.style({ pressed: false }).filter(Boolean));
      assert.equal(searchStyle.height, 44); assert.equal(searchStyle.borderRadius, 24);
      assert.ok(searchStyle.boxShadow.length > 0);
      assert.equal(searchStyle.marginHorizontal, undefined);
      assert.equal(style(id(tree, 'passenger-home-search-frame')).alignSelf, 'stretch');
      assertDetachedSurface(tree);
      assert.equal(style(id(tree, 'passenger-sheet-viewport')).boxShadow, undefined);
      assert.equal(style(id(tree, 'passenger-sheet-content')).gap, 8);
      const homeText = (label: string) => tree.root.findAll(n => String(n.type) === 'Text' && n.props.children === label)[0]!;
      assert.equal(style(homeText('¿A dónde vamos?')).fontSize, 16);
      assert.equal(homeText('Destinos recientes'), undefined);
      assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => ['Casa', 'Trabajo'].includes(n.props.accessibilityLabel)).length, 2);
      assert.equal(tree.root.findAllByType('Pressable' as never).some(n => String(n.props.accessibilityLabel).startsWith('+')), false);
      assert.equal(style(id(tree, 'passenger-sheet-header')).backgroundColor, undefined);
      assert.equal(style(id(tree, 'passenger-sheet-viewport')).backgroundColor, 'transparent');
      assert.equal(host(tree, 'SheetBoundary').findAll(n => n.props.testID === 'passenger-home-search').length, 1);
      assert.equal(id(tree, 'passenger-sheet-content').findAll(n => n.props.testID === 'passenger-home-search').length, 0);
      assert.equal(style(host(tree, 'SheetBoundary')).overflow, 'visible');
      assert.equal(style(host(tree, 'SheetBoundary')).backgroundColor, 'transparent');
      const themeButton = chrome.findByType('Pressable' as never);
      assert.equal(themeButton.props.accessibilityLabel, 'Cambiar a modo oscuro');
      assert.equal(restingStyle(themeButton).width, 78); assert.equal(restingStyle(themeButton).height, 44);
      const themeTrack = style(id(tree, 'vima-theme-track'));
      const themeIndicator = style(id(tree, 'vima-theme-indicator'));
      const shortcutShadow = restingStyle(savedButtons.findAllByType('Pressable' as never)[0]!).boxShadow;
      assert.equal(themeTrack.height, 34); assert.equal(themeTrack.borderRadius, 17);
      assert.deepEqual(themeTrack.boxShadow, shortcutShadow);
      assert.equal(themeIndicator.height, 28); assert.equal(themeIndicator.backgroundColor, '#00826F');
      await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
      const compass = id(tree, 'passenger-compass');
      assert.equal(chrome.findAll(n => n.props.testID === 'passenger-compass').length, 0);
      const controls = id(tree, 'passenger-map-controls');
      assert.deepEqual(controls.findAll(n => n.props.testID === 'passenger-compass' || n.props.testID === 'map-recenter-slot' || n.props.accessibilityLabel === 'Capas del mapa')
        .map(n => n.props.testID ?? n.props.accessibilityLabel), ['passenger-compass', 'map-recenter-slot', 'Capas del mapa']);
      assert.equal(style(compass).width, 44); assert.equal(style(compass).height, 0);
      for (const label of ['Tu ubicación', 'Orientar mapa al norte', 'Capas del mapa']) {
        const button = controls.findAllByType('Pressable' as never).find(node => node.props.accessibilityLabel === label)!;
        const surface = label === 'Orientar mapa al norte' ? style(button.find(n => String(n.type) === 'View' && style(n).borderRadius === 12))
          : restingStyle(button);
        assert.equal(surface.borderRadius, 12);
        assert.deepEqual(surface.boxShadow, shortcutShadow);
      }
      assert.equal(controls.findAll(n => n.props.testID === 'passenger-theme-control').length, 0);
      assert.equal(tree.root.findAllByType('Pressable' as never).filter(n => n.props.accessibilityLabel === 'Cambiar a modo oscuro').length, 1);
      assert.equal(style(compass).position, undefined);
      await press(tree, 'Capas del mapa');
      assert.ok(controls.findAll(n => style(n).minWidth === 192).length > 0);
      const incidentLabel = controls.findAll(n => String(n.type) === 'Text' && n.props.children === 'Incidentes')[0];
      assert.equal(incidentLabel?.props.numberOfLines, 1);
      assert.equal(host(tree, 'NativeMapBoundary').props.compass, false);
      const nav = id(tree, 'passenger-bottom-navigation');
      assert.equal(surface.findAll(n => n.props.testID === 'passenger-bottom-navigation').length, 0);
      assert.equal(style(nav).marginHorizontal, undefined);
      assert.equal(style(nav).paddingTop, 6);
      assert.equal(style(nav).paddingBottom, Math.max(10, bottom!));
      assert.equal(style(nav).height, 54 + Math.max(10, bottom!));
      const tabs = nav.findAllByType('Pressable' as never);
      assert.deepEqual(tabs.map(n => n.props.accessibilityLabel), ['Inicio', 'Viajes', 'Pagos', 'Perfil']);
      assert.deepEqual(tabs.map(n => n.props.accessibilityState.disabled), [false, true, true, true]);
      assert.deepEqual(tabs.map(n => n.props.accessibilityState.selected), [true, false, false, false]);
      assert.ok(tabs.slice(1).every(n => n.props.onPress === undefined));
      assert.ok(tabs.every(n => restingStyle(n).height >= 44));
      assert.ok(tabs.every(n => restingStyle(n).gap === 2));
      for (const [index, tab] of tabs.entries()) {
        const expected = index === 0 ? '#00826F' : '#2A2E2D';
        assert.ok(tab.findAll(n => style(n).color === expected).length >= 2);
      }
      assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
    } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
  }
});

test('Layers closes as one measured surface without flex reflow, stale close or reduced-motion travel', async () => {
  for (const reduced of [false, true]) {
  const h = createHarness({}, { reduced });
  const { MapControls } = h.load('src/features/passenger/MapControls.tsx');
  let toggled = 0;
  function Scene() {
    const [open, setOpen] = React.useState(false);
    return React.createElement(MapControls, {
      available: true, layers: { traffic: false, incidents: false }, open,
      onOpen: () => setOpen(value => !value), onToggle: () => { toggled++; },
      compass: React.createElement('View', { testID: 'compass-marker' }),
    });
  }
  let tree: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(Scene)); });
  try {
    const slot = () => id(tree!, 'passenger-layers-slot');
    const menu = () => id(tree!, 'passenger-layers-menu');
    const button = () => tree!.root.find(n => n.props.accessibilityLabel === 'Capas del mapa');
    const glyph = (codepoint: number) => button().findAll(n => n.type === ('Text' as never) &&
      n.props.children === String.fromCodePoint(codepoint)).length;
    // The host mock evaluates animated styles on render; native Reanimated updates them on the UI thread.
    const press = async () => {
      await act(async () => button().props.onPress());
      await act(async () => tree!.update(React.createElement(Scene)));
    };
    const closeCompletion = () => h.animations.findLast((animation: { value: number; completion?: (finished: boolean) => void }) =>
      animation.value === 0 && animation.completion)?.completion;
    const firstMenu = menu();
    const firstRows = firstMenu.findAll(n => n.props.accessibilityRole === 'switch');
    assert.equal(firstRows.length, 2);
    assert.equal(style(slot()).height, 0);
    assert.equal(menu().props.pointerEvents, 'none');
    assert.equal(menu().props.accessibilityElementsHidden, true);
    assert.equal(glyph(glyphCodepoints.layers), 1);
    await act(async () => menu().props.onLayout({ nativeEvent: { layout: { height: 112 } } }));
    await press();
    assert.equal(style(slot()).height, 120);
    assert.equal(style(menu()).minWidth, 192);
    assert.deepEqual([style(menu()).position, style(menu()).bottom], ['absolute', 8]);
    assert.equal(menu().props.entering, undefined);
    assert.equal(menu().props.exiting, undefined);
    assert.equal(h.animations.findLast((animation: { value: number }) => animation.value === 1)?.duration, 300);
    assert.equal(style(tree!.root.findByType('AnimatedView' as never)).gap, undefined);
    assert.equal(glyph(glyphCodepoints.close), 1);
    assert.equal(menu().props.pointerEvents, 'auto');
    const nodes = tree!.root.findAll(n => typeof n.type === 'string');
    const compass = nodes.findIndex(n => n.props.testID === 'compass-marker');
    const menuIndex = nodes.findIndex(n => n.props.testID === 'passenger-layers-menu');
    const layers = nodes.findIndex(n => n.props.accessibilityLabel === 'Capas del mapa');
    assert.ok(compass >= 0 && compass < menuIndex && menuIndex < layers);
    const incident = nodes.find(n => n.props.children === 'Incidentes');
    assert.equal(incident?.props.numberOfLines, 1);
    await act(async () => firstRows[0]!.props.onPress());
    assert.equal(toggled, 1);
    await press();
    const interruptedClose = closeCompletion();
    assert.ok(interruptedClose);
    assert.equal(menu(), firstMenu);
    assert.equal(menu().findAll(n => n.props.accessibilityRole === 'switch')[0], firstRows[0]);
    assert.equal(menu().findAll(n => n.props.accessibilityRole === 'switch').length, 2);
    assert.equal(style(slot()).height, 0);
    assert.equal(glyph(glyphCodepoints.close), 1);
    assert.equal(menu().props.pointerEvents, 'none');
    assert.equal(menu().props.accessibilityElementsHidden, true);
    assert.equal(style(menu()).transform[0].translateY, reduced ? 0 : -6);
    assert.equal(h.animations.findLast((animation: { value: number; completion?: unknown }) =>
      animation.value === 0 && animation.completion)?.duration, 240);
    await press();
    await act(async () => interruptedClose!(true));
    assert.equal(glyph(glyphCodepoints.close), 1);
    for (let cycle = 0; cycle < 10; cycle++) {
      await press();
      assert.equal(glyph(glyphCodepoints.close), 1);
      const completion = closeCompletion();
      assert.ok(completion);
      await act(async () => completion!(true));
      assert.equal(glyph(glyphCodepoints.layers), 1);
      assert.equal(menu(), firstMenu);
      assert.equal(style(slot()).height, 0);
      assert.equal(menu().props.pointerEvents, 'none');
      if (cycle < 9) await press();
    }
  } finally { await act(async () => tree!.unmount()); }
  }
});

test('bottom navigation uses 240 ms short travel or fade-only by motion policy and keeps unavailable tabs disabled', async () => {
  for (const reduced of [false, true]) {
    const h = createHarness({}, { reduced });
    const { PassengerBottomNavigation } = h.load('src/features/passenger/PassengerBottomNavigation.tsx');
    let tree: ReactTestRenderer;
    await act(async () => { tree = create(React.createElement(PassengerBottomNavigation,
      { visible: true, bottomInset: 16, onHome() {} })); });
    try {
      const nav = id(tree!, 'passenger-bottom-navigation');
      assert.equal(nav.props.entering.kind, reduced ? 'FadeIn' : 'FadeInDown');
      assert.equal(nav.props.exiting, undefined); // Never overlay the next CTA.
      assert.equal(nav.props.entering.durationMs, 240);

      if (!reduced) {
        assert.deepEqual(nav.props.entering.initial.transform, [{ translateY: 12 }]);

      }
      for (const label of ['Viajes', 'Pagos', 'Perfil']) {
        const tab = tree!.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === label)!;
        assert.equal(tab.props.disabled, true); assert.equal(tab.props.onPress, undefined);
      }
    } finally { await act(async () => tree!.unmount()); }
  }
});

test('bottom nav exists only in normal Home and returns after internal back without remounting map or sheet', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness({}, { reduced: true });
  let finish: () => void = () => {};
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const tree: ReactTestRenderer = await h.render({ ...fixture.gateway, request: async (...args: Parameters<typeof fixture.gateway.request>) => {
    await pending; return fixture.gateway.request(...args);
  } });
  try {
    await settle(); assert.equal(hasNav(tree), true);
    await press(tree, '¿A dónde vamos?'); assert.equal(hasNav(tree), false);
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    assert.equal(hasNav(tree), false); // Selection/reviewing has no nav.
    const destination = host(tree, 'PassengerMapContent').props.destination;
    await press(tree, 'Origen'); assert.equal(hasNav(tree), false);
    await act(async () => h.back()); await settle();
    assert.equal(hasNav(tree), false); assert.equal(host(tree, 'PassengerMapContent').props.destination.id, destination.id);
    await press(tree, 'Confirmar ubicaciones'); assert.equal(hasNav(tree), false);
    await press(tree, 'Volver'); assert.equal(hasNav(tree), true);
    await press(tree, '¿A dónde vamos?'); assert.equal(hasNav(tree), false);
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await press(tree, 'Confirmar ubicaciones'); assert.equal(hasNav(tree), false);
    await press(tree, 'Solicitar viaje'); assert.equal(hasNav(tree), false); // Request is still pending.
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-confirmation-pill').length, 0);
    await act(async () => finish()); await settle(); assert.equal(hasNav(tree), false);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-confirmation-pill').length, 0);
    await act(async () => fixture.controls.advance('assigned')); await settle(); assert.equal(hasNav(tree), false);
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-confirmation-pill').length, 0);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.unmountedMap, 0); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('rotating reveals the compass above Layers with a 160 ms fade and no empty slot at north', async () => {
  assert.equal(glyphCodepoints.compass, 0xe87a); // Material Symbols explore: compass rose.
  assert.notEqual(glyphCodepoints.compass, 0xe55d); // Previous navigation arrow.
  for (const reduced of [false, true]) {
    const h = createHarness({}, { reduced });
    const fixture = createPassengerFixtureGateway(clock);
    const tree: ReactTestRenderer = await h.render(fixture.gateway);
    try {
      await settle(); await mapLayout(tree);
      await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
      assert.equal(id(tree, 'passenger-compass').props.pointerEvents, 'none');
      const before = h.animations.length;
      await act(async () => host(tree, 'NativeMapBoundary').props.onRegionIsChanging({ nativeEvent: { bearing: 90 } }));
      const compass = id(tree, 'passenger-compass');
      const needle = id(tree, 'passenger-compass-needle');
      assert.equal(style(needle).width, 24); assert.equal(style(needle).height, 24);
      assert.equal(style(id(tree, 'passenger-compass-north')).borderBottomColor, '#FFFFFF');
      assert.equal(style(id(tree, 'passenger-compass-south')).borderTopColor, '#2A2E2D');
      assert.equal(style(id(tree, 'passenger-compass-north-outline')).borderBottomColor, '#2A2E2D');
      assert.deepEqual(style(needle).transform, [{ rotate: '-90deg' }]);
      assert.equal(compass.props.pointerEvents, 'auto');
      assert.equal(style(compass).top, undefined); assert.equal(style(compass).right, undefined);
      assert.equal(style(compass).transform, undefined); // Appearance adds no translation or scale.
      assert.ok(h.animations.slice(before).some((a: { value: number; duration: number }) => a.value === 1 && a.duration === 160));
      const button = compass.findByType('Pressable' as never);
      const resting = Object.assign({}, ...button.props.style({ pressed: false }).filter(Boolean));
      assert.equal(resting.width, 44); assert.equal(resting.height, 44);
      const surface = button.findAllByType('View' as never).find(node => style(node).width === 40)!;
      assert.equal(style(surface).height, 40);
      await act(async () => button.props.onPress());
      assert.equal(host(tree, 'PassengerMapContent').props.northRequest, 1);
      assert.equal(host(tree, 'PassengerMapContent').props.fitRoute, undefined);
      const beforeHide = h.animations.length;
      await act(async () => host(tree, 'NativeMapBoundary').props.onRegionIsChanging({ nativeEvent: { bearing: 360 } }));
      assert.equal(id(tree, 'passenger-compass').props.pointerEvents, 'none');
      assert.ok(h.animations.slice(beforeHide).some((a: { value: number; duration: number }) => a.value === 0 && a.duration === 160));
      assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
    } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
  }
});

test('only normal Home caps the sheet to leave map space and keeps the persistent search', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(); await mapLayout(tree);
    const homeHeight = await measure(tree, 250, 96);
    assert.equal(homeHeight, 204);
    assert.equal(host(tree, 'SheetBoundary').props.interaction.height, 700);
    assert.equal(host(tree, 'PassengerMapContent').props.homeBottomOcclusion, homeHeight);
    assert.equal(id(tree, 'passenger-home-search').props.accessibilityLabel, '¿A dónde vamos?');
    assert.equal(id(tree, 'passenger-panel-header').findAll(n => n.props.testID === 'passenger-home-search').length, 1);
    assert.equal(style(host(tree, 'SheetBoundary')).overflow, 'visible');
    await press(tree, 'Favoritos');
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-panel-background').length, 0);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopLeftRadius, 40);
    assert.equal(style(host(tree, 'SheetBoundary')).borderTopRightRadius, 40);
    const back = tree.root.findAllByType('Pressable' as never).find(n =>
      n.findAll(child => child.props.children === 'Volver').length > 0);
    assert.ok(back);
    await act(async () => back.props.onPress());
    assertDetachedSurface(tree);
    await press(tree, '¿A dónde vamos?');
    assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-home-search').length, 0);
    assert.equal(style(host(tree, 'SheetBoundary')).overflow, 'visible');
    assert.equal(host(tree, 'SheetBoundary').props.interaction.targetOffset, 84);
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await mapLayout(tree); const reviewHeight = await measure(tree, 250);
    assert.equal(reviewHeight, 278); // Content + header, without Home's fixed percentage.
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('Home map controls and recenter share the measured search boundary after a pan', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(); await mapLayout(tree);
    const visibleHeight = await measure(tree, 250, 96);
    await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    const map = () => host(tree, 'PassengerMapContent').props;
    const controls = id(tree, 'passenger-map-controls');
    const controlBottom = style(controls).bottom;
    assert.equal(visibleHeight, 204);
    assert.equal(map().homeBottomOcclusion, visibleHeight);
    assert.equal(controlBottom, visibleHeight + 16);
    assert.ok(728 - controlBottom - (44 * 2 + 8) >= map().topOcclusion);
    const recenter = id(tree, 'map-recenter-slot');
    assert.equal(style(controls).right, 20);
    assert.equal(controls.findAll(n => n === recenter).length, 1);
    assert.equal(recenter.findByType('Pressable' as never).props.accessibilityLabel, 'Tu ubicación');
    assert.ok(id(tree, 'map-locator-glyph'));
    await act(async () => host(tree, 'NativeMapBoundary').props.onTouchStart());
    assert.equal(id(tree, 'map-recenter-slot'), recenter);
    await act(async () => host(tree, 'NativeMapBoundary').props.onRegionDidChange({ nativeEvent: {
      center: [0, 0], userInteraction: true } }));
    await settle();
    assert.equal(style(id(tree, 'passenger-map-controls')).bottom, controlBottom);
    await act(async () => host(tree, 'SheetBoundary').props.onVisibleHeightChange(visibleHeight + 24));
    assert.equal(map().homeBottomOcclusion, visibleHeight + 24);
    assert.equal(style(id(tree, 'passenger-map-controls')).bottom, controlBottom + 24);
    assert.equal(id(tree, 'map-recenter-slot'), recenter);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('confirmation title floats over the persistent map with approved geometry and no duplicate safe-area occlusion', async () => {
  for (const [reduced, top] of [[false, 0], [false, 48], [true, 48]] as const) {
    const fixture = createPassengerFixtureGateway(clock);
    const h = createHarness({}, { reduced, insets: { top, bottom: 34, left: 0, right: 0 } });
    const tree: ReactTestRenderer = await h.render(fixture.gateway);
    try {
      await settle();
      const surface = id(tree, 'passenger-map-surface');
      const homeSurface = style(surface);
      assert.equal(hasNav(tree), true);
      assert.equal(style(id(tree, 'passenger-sheet-content')).paddingBottom, 8);
      await press(tree, '¿A dónde vamos?');
      assert.equal(hasNav(tree), false);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-confirmation-pill').length, 0);
      await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
      assert.equal(hasNav(tree), false);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-confirmation-pill').length, 0);
      await press(tree, 'Confirmar ubicaciones');
      const pill = id(tree, 'passenger-confirmation-pill');
      const pillStyle = style(pill);
      assert.equal(pill.props.pointerEvents, 'none');
      assert.equal(pillStyle.position, 'absolute');
      assert.equal(pillStyle.top, top + 16);
      assert.equal(pillStyle.alignSelf, 'center');
      assert.equal(pillStyle.height, 40);
      assert.equal(pillStyle.paddingHorizontal, 16);
      assert.equal(pillStyle.width, undefined);
      assert.equal(pillStyle.borderRadius, 999);
      assert.equal(pillStyle.backgroundColor, '#FFFFFF');
      assert.equal(pillStyle.borderWidth, undefined);
      assert.deepEqual(pillStyle.boxShadow, [{ offsetX: 0, offsetY: 2, blurRadius: 8,
        spreadDistance: 0, color: 'rgba(11, 15, 14, 0.06)' }]);
      const label = pill.findByType('Text' as never);
      assert.equal(label.props.children, 'Confirma tu viaje');
      assert.equal(label.props.numberOfLines, 1);
      assert.equal(style(label).fontSize, 16);
      assert.equal(style(label).fontWeight, '600');
      assert.match(style(label).fontFamily, /Inter_600SemiBold/);
      assert.equal(style(label).color, '#0B0F0E');
      assert.equal(id(tree, 'passenger-top-chrome').findAll(n => n.props.children === 'Confirma tu viaje').length, 0);
      assert.equal(style(surface).flex, homeSurface.flex);
      assert.equal(style(surface).height, homeSurface.height);
      assert.equal(surface.findAll(n => typeof n.type === 'string' && n.props.testID === 'passenger-confirmation-pill').length, 1);
      assert.equal(hasNav(tree), false);
      assert.equal(style(id(tree, 'passenger-sheet-content')).paddingBottom, 54);
      assert.equal(host(tree, 'PassengerMapContent').props.topOcclusion, top + 72);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-map-top-gap').length, 0);
      await press(tree, 'Volver');
      assert.equal(hasNav(tree), true);
      assert.equal(tree.root.findAll(n => n.props.testID === 'passenger-confirmation-pill').length, 0);
      assert.equal(h.mounted.map, 1);
      assert.equal(h.mounted.sheet, 1);
    } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
  }
});

test('review fit waits for actual phase layout; confirm emits an independent fit only after its new sheet settles', async () => {
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  const fit = () => host(tree, 'PassengerMapContent').props.fitRoute;
  try {
    await settle(); await mapLayout(tree); await measure(tree);
    await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    assert.equal(fit(), undefined);
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    assert.equal(fit(), undefined); // Home measurement and old nav layout cannot authorize reviewing.
    await mapLayout(tree); // The surface now recovers the bottom-nav space.
    const firstHeight = await measure(tree, 252);
    const first = fit(); assert.ok(first); assert.equal(first.sheetHeight, firstHeight);
    assert.equal(first.confirmationBottomPadding, 0);
    const map = host(tree, 'PassengerMapContent').props;
    assert.deepEqual(first.coordinates, [map.origin.coordinate, ...(map.quote.route.geometry.type === 'LineString' ? map.quote.route.geometry.coordinates : map.quote.route.geometry.coordinates.flat()), map.destination.coordinate]);
    await act(async () => host(tree, 'NativeMapBoundary').props.onTouchStart());
    await measure(tree, 254); assert.equal(fit(), undefined); // Manual inspection suppresses pending automatic fits.
    const oldViewport = id(tree, 'passenger-sheet-viewport').props.onLayout;
    await press(tree, 'Confirmar ubicaciones'); assert.equal(fit(), undefined);
    await act(async () => oldViewport({ nativeEvent: { layout: { height: firstHeight - 28 } } }));
    assert.equal(fit(), undefined);
    // Natural content alone is not a settled visible viewport.
    await act(async () => {
      id(tree, 'passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height: 340 } } });
      id(tree, 'passenger-sheet-header').props.onLayout({ nativeEvent: { layout: { height: 28 } } });
    });
    assert.equal(fit(), undefined);
    const finalHeight = await measure(tree, 340); const final = fit();
    assert.ok(final.sequence > first.sequence); assert.equal(final.sheetHeight, finalHeight);
    assert.equal(final.confirmationBottomPadding, 28);
    await measure(tree, 342); const resized = fit();
    assert.ok(resized.sequence > final.sequence); assert.equal(resized.sheetHeight, 370);
    await measure(tree, 342); assert.equal(fit().sequence, resized.sequence); // No replay for identical settled geometry.
    await press(tree, `Destino ${fixturePlaces[1]!.name}`); assert.equal(fit(), undefined);
    const field = host(tree, 'TextInput'); await act(async () => field.props.onChangeText('Centro')); await settle();
    await mapLayout(tree, 772); await measure(tree, 240); assert.equal(fit(), undefined);
    await press(tree, `${fixturePlaces[2]!.name}, ${fixturePlaces[2]!.address}`);
    await measure(tree, 254);
    const next = fit(); assert.ok(next.sequence > resized.sequence); // Search lock ended and nav remains hidden.
    await mapLayout(tree); await measure(tree, 254);
    assert.equal(fit().sequence, next.sequence);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('fit candidate includes every LineString/MultiLineString point and rejects invalid or stale geometry safely', () => {
  for (const geometry of [
    { type: 'LineString' as const, coordinates: [[-99, 19], [-100, 21], [-98, 20]] },
    { type: 'MultiLineString' as const, coordinates: [[[-99, 19], [-100, 21]], [[-98, 22], [-97, 23]]] },
  ]) {
    const current = { ...quote, route: { ...quote.route, geometry } };
    const before = JSON.stringify(current); const candidate = routeFitCandidate(current, quote.origin, quote.destination)!;
    const full = geometry.type === 'LineString' ? geometry.coordinates : geometry.coordinates.flat();
    assert.deepEqual(candidate.coordinates, [quote.origin.coordinate, ...full, quote.destination.coordinate]);
    assert.equal(JSON.stringify(current), before);
  }
  assert.equal(routeFitCandidate(undefined, quote.origin, quote.destination), undefined);
  assert.equal(routeFitCandidate(quote, { ...quote.origin, id: 'other' }, quote.destination), undefined);
  const malformed = { ...quote, route: { ...quote.route, geometry: { type: 'LineString' as const, coordinates: [[NaN, 2]] } } };
  assert.equal(routeFitCandidate(malformed, quote.origin, quote.destination), undefined);
});

test('cancel, new search and same destination quote issue a new review fit and keep the confirmation padding', async () => {
  const fixture = createPassengerFixtureGateway(clock); let revision = 0;
  const h = createHarness(); const tree: ReactTestRenderer = await h.render({ ...fixture.gateway,
    recentPlaces: async () => fixturePlaces.slice(1).map(place => ({ ...place, category: 'park' })),
    execute: async (command: Parameters<typeof fixture.gateway.execute>[0]) => {
      const result = await fixture.gateway.execute(command) as Awaited<ReturnType<typeof fixture.gateway.fetch>>;
      const plain = (place: typeof result.quote.origin) => ({ id: place.id, name: place.name, address: place.address, coordinate: place.coordinate });
      return { ...result, quote: { ...result.quote, origin: plain(result.quote.origin), destination: plain(result.quote.destination) } };
    },
    quote: async (draft: Parameters<typeof fixture.gateway.quote>[0]) => ({ ...fixtureQuote(draft), id: `route-${++revision}` }),
  });
  const fit = () => host(tree, 'PassengerMapContent').props.fitRoute;
  try {
    await settle(); await mapLayout(tree); await measure(tree);
    await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await mapLayout(tree); await measure(tree);
    const first = fit(); assert.ok(first);
    await press(tree, 'Confirmar ubicaciones'); await measure(tree, 340);
    assert.equal(fit().confirmationBottomPadding, 28);
    await press(tree, 'Solicitar viaje'); await press(tree, 'Cancelar');
    await measure(tree);
    assert.equal(revision, 2); assert.ok(fit().sequence > first.sequence);
    const cancelledFit = fit(); assert.equal(cancelledFit.confirmationBottomPadding, 0);
    await act(async () => host(tree, 'NativeMapBoundary').props.onTouchStart()); await measure(tree, 252);
    assert.equal(fit(), undefined); // Manual inspection suppresses route intents until an explicit recenter.
    await press(tree, 'Volver');
    await press(tree, '¿A dónde vamos?');
    await act(async () => host(tree, 'TextInput').props.onChangeText('Parque')); await settle();
    await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
    await mapLayout(tree); await measure(tree);
    assert.equal(revision, 3);
    assert.ok(fit().sequence > cancelledFit.sequence);
    assert.equal(fit().confirmationBottomPadding, 0);
    assert.equal(host(tree, 'PassengerMapContent').props.quote.id, 'route-3');
    await press(tree, 'Confirmar ubicaciones'); await measure(tree, 340);
    assert.equal(fit().confirmationBottomPadding, 28);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('fit intent identity ignores renders/height/pan; a late quote never fits under Search lock', async () => {
  type Props = Parameters<typeof usePassengerRouteFit>[0];
  const initial: Props = { quote, origin: quote.origin, destination: quote.destination, reviewing: true, confirming: false,
    searchActive: false, ready: false, measuredSheetHeight: undefined };
  const Probe = (props: Props) => React.createElement('fit', { intent: usePassengerRouteFit(props) });
  let tree!: ReactTestRenderer; let props = initial;
  await act(async () => { tree = create(React.createElement(Probe, props)); });
  const update = async (patch: Partial<Props>) => { props = { ...props, ...patch }; await act(async () => tree.update(React.createElement(Probe, props))); };
  const fit = () => host(tree, 'fit').props.intent;
  try {
    await update({ ready: true }); assert.equal(fit(), undefined);
    await update({ measuredSheetHeight: 280 }); const first = fit(); assert.ok(first);
    await update({ measuredSheetHeight: 282 }); assert.equal(fit(), first);
    await update({}); assert.equal(fit(), first);
    await update({ searchActive: true, quote: { ...quote, id: 'new-quote' } }); assert.equal(fit(), undefined);
    await update({ searchActive: false, measuredSheetHeight: undefined }); assert.equal(fit(), undefined);
    await update({ measuredSheetHeight: 280 }); const second = fit(); assert.ok(second.sequence > first.sequence);
    await update({ reviewing: false, confirming: true, confirmationRequest: 1, measuredSheetHeight: undefined }); assert.equal(fit(), undefined);
    await update({ measuredSheetHeight: 390 }); assert.ok(fit().sequence > second.sequence);
    assert.equal(fit().sheetHeight, 390);
  } finally { await act(async () => tree.unmount()); }
});

test('Home saved places have separate clipped surfaces and the same compact flex geometry in Light/Dark', async () => {
  for (const themeName of ['light', 'dark']) {
    const fixture = createPassengerFixtureGateway(clock); const h = createHarness({}, { themeName });
    const tree: ReactTestRenderer = await h.render(fixture.gateway);
    try {
      await settle();
      const group = id(tree, 'passenger-saved-place-buttons');
      assert.equal(style(group).gap, 20); assert.equal(style(group).justifyContent, 'center');
      assert.equal(style(group).backgroundColor, undefined); assert.equal(style(group).boxShadow, undefined);
      const buttons = group.findAllByType('Pressable' as never);
      assert.deepEqual(buttons.map(n => n.props.accessibilityLabel), ['Casa', 'Trabajo', 'Favoritos']);
      const raisedShortcut = group.find(n => typeof n.type === 'string' && style(n).top === -3);
      assert.equal(raisedShortcut.findByType('Pressable' as never), buttons[1]);
      const fills = new Set();
      for (const button of buttons) {
        const surface = restingStyle(button); fills.add(surface.backgroundColor);
        assert.equal(surface.height, 44); assert.equal(surface.width, 44);
        assert.equal(surface.borderRadius, 22);
        assert.deepEqual(surface.boxShadow.map(({ offsetY }: { offsetY: number }) => offsetY), [6, 2]);
        assert.equal(style(button.parent!).boxShadow, undefined);
        const glyph = button.findAll(n => typeof n.type === 'function' && n.type.name === 'VimaGlyph')[0]!;
        assert.equal(glyph.props.name, ['home', 'work', 'star'][buttons.indexOf(button)]);
        assert.equal(glyph.props.size, button.props.accessibilityLabel === 'Favoritos' ? 26 : 22);
        assert.equal(glyph.props.color, themeName === 'light' ? '#00826F' : '#00D68F');
      }
      assert.deepEqual([...fills], [themeName === 'light' ? '#FFFFFF' : '#18201D']);
      assert.equal(restingStyle(id(tree, 'passenger-home-search')).backgroundColor, themeName === 'light' ? '#FFFFFF' : '#18201D');
      const scroll = host(tree, 'ScrollView');
      assert.equal(scroll.props.nestedScrollEnabled, true); assert.equal(scroll.props.pointerEvents, undefined);
      assert.equal(style(scroll).flex, 1); assert.ok(host(tree, 'SheetBoundary').props.onSnap);
      assert.equal(hasNav(tree), true);
    } finally { await act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
  }
});

test('CONFIRM to MATCHING keeps route fit authority, a single title and legible cancel; pan/recenter use the latest measured panel', async () => {
  for (const themeName of ['light', 'dark']) {
    const fixture = createPassengerFixtureGateway(clock); const h = createHarness({}, { themeName });
    const tree: ReactTestRenderer = await h.render(fixture.gateway);
    const map = () => host(tree, 'PassengerMapContent').props;
    try {
      await settle(); await mapLayout(tree); await measure(tree);
      await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
      await press(tree, `${fixturePlaces[1]!.name}, ${fixturePlaces[1]!.address}`);
      await mapLayout(tree); await measure(tree);
      await press(tree, 'Confirmar ubicaciones'); await measure(tree, 340);
      const confirmed = map().fitRoute; assert.equal(confirmed.safetyMargin, 28);
      assert.equal(map().cameraMode, 'user-controlled');
      await press(tree, 'Solicitar viaje');
      assert.equal(map().fitRoute, undefined); // Old phase measurements cannot fit MATCHING.
      await measure(tree, 290);
      const matched = map().fitRoute; assert.ok(matched.sequence > confirmed.sequence);
      assert.equal(matched.confirmationBottomPadding, 0); assert.equal(map().cameraMode, 'user-controlled');
      assert.equal(id(tree, 'passenger-top-chrome').findAll(n => String(n.type) === 'Text' && String(n.props.children).includes('Buscando')).length, 0);
      const titles = tree.root.findAll(n => String(n.type) === 'Text' && String(n.props.children).startsWith('Buscando un conductor'));
      assert.equal(titles.length, 1);
      const cancel = tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === 'Cancelar')!;
      assert.ok(restingStyle(cancel).minHeight >= 44);
      const label = cancel.findAll(n => String(n.type) === 'Text' && n.props.children === 'Cancelar')[0]!;
      assert.equal(style(label).fontSize, 16);
      await measure(tree, 310); const resized = map().fitRoute; assert.ok(resized.sequence > matched.sequence);
      await act(async () => host(tree, 'NativeMapBoundary').props.onTouchStart());
      await measure(tree, 330); assert.equal(map().fitRoute, undefined);
      await press(tree, 'Recentrar ruta');
      assert.ok(map().fitRoute.sequence > resized.sequence);
      assert.equal(map().fitRoute.sheetHeight, 358); assert.equal(map().recenter, undefined);
      await measure(tree, 330); const stable = map().fitRoute.sequence;
      await measure(tree, 330); assert.equal(map().fitRoute.sequence, stable);
      assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
      await press(tree, 'Cancelar'); // Existing authoritative command is still wired.
      assert.ok(tree.root.findAll(n => String(n.type) === 'Text' && String(n.props.children).includes('Viaje cancelado')).length);
    } finally { await act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
  }
});

test('cold Passenger layout remeasures after the first real frame without restart or remount', async () => {
  const previousFrame = globalThis.requestAnimationFrame; const previousCancel = globalThis.cancelAnimationFrame;
  const frames = new Map<number, FrameRequestCallback>(); let serial = 0;
  globalThis.requestAnimationFrame = callback => { frames.set(++serial, callback); return serial; };
  globalThis.cancelAnimationFrame = handle => { if (typeof handle === 'number') frames.delete(handle); };
  const flushFrame = async () => { const callbacks = [...frames.values()]; frames.clear();
    await act(async () => callbacks.forEach(callback => callback(0))); };
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  const tree: ReactTestRenderer = await h.render(fixture.gateway);
  try {
    await settle(); await flushFrame(); // Initial read had no real native size.
    const sheet = host(tree, 'SheetBoundary');
    assert.equal(sheet.props.waitForGeometry, true);
    assert.equal(sheet.props.interaction, undefined);
    h.nativeHeights.set('passenger-sheet-header', 96);
    h.nativeHeights.set('passenger-sheet-content', 250);
    h.nativeHeights.set('passenger-sheet-viewport', 204 - 96);
    await mapLayout(tree); // measureKey unchanged; first nonzero frame is the trigger.
    assert.ok(frames.size > 0);
    await act(async () => host(tree, 'NativeMapBoundary').props.onDidFinishLoadingMap());
    await flushFrame();
    assert.equal(host(tree, 'SheetBoundary'), sheet);
    assert.equal(id(tree, 'vima-launch-surface').props.pointerEvents, 'none');
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
    assert.equal(host(tree, 'PassengerMapContent').props.sheetHeight, 204);
  } finally {
    await act(async () => tree.unmount()); fixture.controls.dispose();
    globalThis.requestAnimationFrame = previousFrame; globalThis.cancelAnimationFrame = previousCancel;
  }
});

test('Passenger confirms locations on a tall Android viewport with the real sheet validator', async () => {
  const fixture = createPassengerFixtureGateway(clock);
  const h = createHarness({}, { realRideSheet: true });
  const gateway = { ...fixture.gateway, routeComparison: true };
  const tree: ReactTestRenderer = await h.render(gateway);
  const sheet = () => tree.root.findByType(h.load('src/design/components/VimaRideSheet.tsx').VimaRideSheet);
  try {
    await settle();
    await mapLayout(tree, 820);
    await press(tree, '¿A dónde vamos?');
    await press(tree, fixturePlaces[1]!.name + ', ' + fixturePlaces[1]!.address);
    assert.equal(host(tree, 'PassengerMapContent').props.quote, undefined);
    await press(tree, 'Confirmar ubicaciones');
    assert.ok(id(tree, 'passenger-compact-route-summary'));
    const initial = sheet().props.interaction;
    assert.equal(initial.height, 820);
    assert.equal(initial.targetOffset, initial.maxOffset);

    const measurePanel = async (height: number) => {
      await act(async () => {
        id(tree, 'passenger-sheet-header').props.onLayout({ nativeEvent: { layout: { height: 28 } } });
        id(tree, 'passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height } } });
      });
      const { height: frame, targetOffset } = sheet().props.interaction;
      return frame - targetOffset;
    };
    assert.equal(await measurePanel(100), initial.height - initial.maxOffset);
    assert.equal(await measurePanel(232), 260);
    assert.equal(await measurePanel(500), initial.height * 0.40);
    assert.equal(h.mounted.map, 1);
  } finally { await act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});

test('Passenger reviews pins, compares on the map and submits the selected quote', async () => {
  const { syntheticPricing, syntheticRoute } = await import('./support/pricing-fixture.ts');
  const { priceTrip } = await import('../gateway/pricing/engine.ts');
  const fixture = createPassengerFixtureGateway(clock); const h = createHarness();
  let chosenId: string | undefined;
  const gateway = { ...fixture.gateway, routeComparison: true, async quote(draft: Parameters<typeof fixture.gateway.quote>[0]) {
    const main = fixtureQuote(draft);
    const now = Date.now(), config = syntheticPricing();
    const make = (id: string, alt: boolean) => {
      const route = { ...syntheticRoute, geometry: main.route, distanceMeters: alt ? 6000 : 10000,
        trafficDurationSeconds: alt ? 1020 : 900,
        conditions: { tollRoad: alt, notices: alt ? ['works' as const] : ['traffic' as const], roadSource: 'openstreetmap' as const } };
      const priced = priceTrip({ config, profile: 'URBANO', routeMetrics: route });
      return { ...main, id, durationMinutes: route.trafficDurationSeconds / 60, distanceKm: route.distanceMeters / 1000,
        pricing: { status: 'priced' as const, quote: { ...draft, id, createdAt: now, expiresAt: now + 900000, route,
        configVersion: config.version, profile: 'URBANO' as const, distanceMeters: route.distanceMeters, ...priced } } };
    };
    return { ...make('best-route', false), alternatives: [make('alternate-route', true)] };
  }, async request(quote: Parameters<typeof fixture.gateway.request>[0], requestId: string) {
    chosenId = quote.id; return fixture.gateway.request(quote, requestId);
  } };
  const tree: ReactTestRenderer = await h.render(gateway);
  const map = () => host(tree, 'PassengerMapContent').props;
  const nativeMap = () => host(tree, 'NativeMapBoundary');
  const label = (quoteId: string) => 'route-map-choice-' + quoteId;
  const withId = (testID: string) => tree.root.findAll(node => node.props.testID === testID);
  const region = { nativeEvent: { userInteraction: true, center: [0, 0], bearing: 0 } };
  try {
    await settle(); await press(tree, '¿A dónde vamos?');
    await press(tree, fixturePlaces[1]!.name + ', ' + fixturePlaces[1]!.address);
    await settle(); await mapLayout(tree);
    assert.equal(map().quote, undefined);
    assert.equal(map().alternateRoutes, undefined);
    assert.ok(map().origin && map().destination);
    const pinCoordinates = [map().origin.coordinate, map().destination.coordinate];
    h.projection.project = async () => [-30, 300]; // GPS outside the viewport after pin fit.
    await act(async () => nativeMap().props.onDidFinishLoadingMap());
    await act(async () => {
      id(tree, 'passenger-sheet-content').props.onLayout({ nativeEvent: { layout: { height: 250 } } });
      id(tree, 'passenger-sheet-header').props.onLayout({ nativeEvent: { layout: { height: 28 } } });
    });
    const earlyPinFit = map().fitRoute;
    assert.deepEqual(earlyPinFit.coordinates, pinCoordinates);
    await measure(tree);
    assert.equal(map().fitRoute.sequence, earlyPinFit.sequence);
    await new Promise(resolve => setTimeout(resolve, 170)); await settle();
    assert.deepEqual(map().fitRoute.coordinates, pinCoordinates);
    assert.equal(map().fitRoute.safetyMargin, 28);
    assert.equal(map().centerRouteInViewport, true);
    const button = id(tree, 'map-recenter-slot').findByType('Pressable' as never);
    assert.equal(button.props.accessibilityLabel, 'Recentrar ubicaciones');
    assert.equal(withId(label('best-route')).length, 0);
    await act(async () => nativeMap().props.onTouchStart());
    assert.equal(id(tree, 'map-recenter-slot').findByType('Pressable' as never), button);
    await act(async () => nativeMap().props.onRegionWillChange(region));
    assert.equal(id(tree, 'map-recenter-slot').findByType('Pressable' as never), button);
    assert.equal(map().fitRoute, undefined);
    await press(tree, 'Recentrar ubicaciones');
    assert.deepEqual(map().fitRoute.coordinates, pinCoordinates);
    assert.equal(id(tree, 'map-recenter-slot').findByType('Pressable' as never), button);

    h.projection.project = async (point: number[]) => pinCoordinates.some(([lng, lat]: number[]) => point[0] === lng && point[1] === lat)
      ? [320, 140] : [160, 225];
    await press(tree, 'Confirmar ubicaciones'); await settle();
    await measure(tree);
    await act(async () => nativeMap().props.onRegionDidChange(region));
    assert.equal(map().quote.id, 'best-route');
    assert.equal(map().centerRouteInViewport, true);
    assert.equal(id(tree, 'passenger-compact-route-summary').findAllByType('Text' as never)
      .some(node => String(node.props.children).includes('OpenStreetMap')), false);
    assert.deepEqual(map().alternateRoutes.map((option: RideQuote) => option.id), ['alternate-route']);
    assert.ok(id(tree, label('best-route')).props.accessibilityState.checked);
    assert.equal(nativeMap().findAll(node => node.props.testID === label('best-route')).length, 0);
    assert.ok(withId(label('alternate-route')).length > 0);
    assert.ok(id(tree, 'route-map-selector')); // Both choices remain on the map when anchors overlap.

    await act(async () => nativeMap().props.onRegionWillChange(region));
    assert.ok(withId(label('best-route')).length > 0);
    h.projection.project = async () => { throw new Error('Projection unavailable'); };
    await act(async () => nativeMap().props.onRegionDidChange(region));
    assert.ok(withId(label('best-route')).length > 0);
    assert.ok(id(tree, 'passenger-compact-route-summary'));
    const interaction = host(tree, 'SheetBoundary').props.interaction;
    assert.ok(interaction.height - interaction.targetOffset <= interaction.height * 0.40 + 1);
    assert.equal(tree.root.findAll(node => node.props.testID === 'passenger-address-frame').length, 0);
    await press(tree, 'Cambiar ruta, 1 de 2');
    assert.equal(map().quote.id, 'best-route');
    assert.equal(id(tree, 'passenger-route-picker-best-route').props.accessibilityState.checked, true);
    const alternative = id(tree, 'passenger-route-picker-alternate-route');
    assert.equal(alternative.props.accessibilityRole, 'radio');
    assert.equal(alternative.props.accessibilityState.checked, false);
    await act(async () => alternative.props.onPress());
    assert.equal(withId('passenger-route-picker-alternate-route').length, 0);
    assert.equal(map().quote.id, 'alternate-route');
    await press(tree, 'Avisos de la ruta');
    assert.ok(tree.root.findAllByType('Modal' as never).length);
    await press(tree, 'Volver al mapa');
    await press(tree, 'Solicitar viaje'); await settle();
    assert.equal(chosenId, 'alternate-route');
    assert.equal(h.mounted.map, 1);
  } finally { await act(async () => tree.unmount()); h.client.clear(); fixture.controls.dispose(); }
});
