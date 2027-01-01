import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import React from 'react';
import type { ReactTestRenderer, ReactTestInstance } from 'react-test-renderer';
import { ProductAuthClientError } from '../src/services/auth/productSession.ts';
import { validMexicanPhone, mexicanPhoneDigits, otpDigits, countdown } from '../src/features/auth/accessModel.ts';
import type { ApiRequest } from '../src/services/api/client.ts';
import type { ProductSessionState } from '../src/services/auth/productSession.ts';
const require = createRequire(import.meta.url);
const { createMapHarness } = require('./support/map-renderer.cjs');
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
const account = { accountId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479', displayName: 'María López', capabilities: ['passenger'] };
function harness(auth: Record<string, unknown>, dark = false, googleAccess = false, identity?: (signal: AbortSignal) => Promise<unknown>,
  activityQueries?: { QueryClientProvider: React.ComponentType<React.PropsWithChildren<{ client: unknown }>>; client: unknown }) {
  const calls: unknown[][] = []; let back: (() => boolean) | undefined;
  const router = { replace: (route: unknown) => calls.push(['replace', route]), back: () => calls.push(['back']),
    dismissTo: (route: unknown) => calls.push(['dismissTo', route]),
    canGoBack: () => true, dismissAll: () => calls.push(['dismiss']) };
  let theme!: unknown;
  const native = { useWindowDimensions: () => ({ width: 393, height: 852, fontScale: 1 }), ...Object.fromEntries(['View', 'Text', 'TextInput', 'Image', 'Pressable', 'ScrollView', 'KeyboardAvoidingView', 'ActivityIndicator', 'Modal'].map(n => [n, n])),
    StyleSheet: { create: (s: unknown) => s, absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } },
    Platform: { OS: 'android' }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    Keyboard: { dismiss() {} },
    BackHandler: { addEventListener: (_event: string, callback: () => boolean) => { back = callback; return { remove() {} }; } } };
  const h = createMapHarness({ reduced: true, fileOverrides: {
    ...(identity ? {
      'src/features/passenger/PassengerScreen.tsx': { PassengerScreen: 'PassengerScreen' },
      'src/services/matching/client.ts': { createMatchingClient: () => ({ identity }) },
      'src/services/geospatial/passengerGateway.ts': { createPassengerLiveGateway: () => ({}) },
      'src/services/geospatial/mobilePersonalPlaces.ts': { mobilePersonalPlaces: {} },
      'src/services/geospatial/mobileInstallation.ts': { mobileInstallationId: () => 'installation' },
      'src/services/location/currentPlace.ts': { locateCurrentPlace: () => undefined },
    } : {}),
    'src/services/auth/googleAccess.ts': { googleAccess, chooseGoogleAccount: async () => 'fake' },
    'src/services/auth/productSession.ts': { productAuthClient: () => auth, ProductAuthClientError },
    'src/design/themes/index.tsx': { useVimaTheme: () => theme,
      useVimaThemeControl: () => ({ name: dark ? 'dark' : 'light', toggleTheme: () => calls.push(['theme']) }) },
  }, externalOverrides: { 'react-native': native,
    'expo-sqlite/kv-store': { getItem: async () => null },
    'expo-modules-core': { requireOptionalNativeModule: () => ({ manifest: '{"version":"2.3.4"}' }) },
    'expo-updates': { isEnabled: true, isEmbeddedLaunch: false, updateId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' },
    'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView', useSafeAreaInsets: () => ({ bottom: 28 }) },
    'expo-router': { useRouter: () => router, useLocalSearchParams: () => ({}),
      useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]) },
    '@tanstack/react-query': activityQueries ? require('@tanstack/react-query') : { useQueryClient: () => ({ clear: () => calls.push(['clear']) }) },
  } });
  theme = h.load(dark ? 'src/design/themes/dark.ts' : 'src/design/themes/light.ts')[dark ? 'darkTheme' : 'lightTheme'];
  return { ...h, calls, back: () => back?.(), renderAuth: () => h.render(React.createElement(h.load('src/features/auth/ProductAuthScreen.tsx').ProductAuthScreen)),
    renderAccount: () => h.render(activityQueries
      ? React.createElement(activityQueries.QueryClientProvider, { client: activityQueries.client },
        React.createElement(h.load('src/features/auth/ProductAccountScreen.tsx').ProductAccountScreen))
      : React.createElement(h.load('src/features/auth/ProductAccountScreen.tsx').ProductAccountScreen)),
    renderPassenger: () => h.render(React.createElement(h.load('src/features/passenger/ProductPassengerScreen.tsx').default)),
    renderRestoration: (closing: boolean) => h.render(React.createElement(h.load('src/features/auth/AccessSurface.tsx').RestorationSurface, { closing })),
    renderActivity: (view: 'trips' | 'cash') => h.render(React.createElement(activityQueries!.QueryClientProvider, { client: activityQueries!.client },
      React.createElement(h.load('src/features/history/PassengerActivityScreen.tsx').PassengerActivityScreen, { view }))) };
}
const button = (tree: ReactTestRenderer, label: string) => tree.root.findAllByType('Pressable' as never).find(n => n.props.accessibilityLabel === label)!;
const input = (tree: ReactTestRenderer, label: string) => tree.root.findByProps({ accessibilityLabel: label });

test('Passenger restoration coalesces retry taps and aborts a pending identity on Back', async () => {
  let attempts = 0;
  let identitySignal!: AbortSignal;
  let resolveIdentity!: (value: unknown) => void;
  const h = harness({ current: async () => {
    if (++attempts === 1) throw new ProductAuthClientError(0, 'network_recoverable');
    return account;
  }, api: {}, getSnapshot: () => ({ status: 'authenticated', generation: 1 }) }, false, false,
  signal => { identitySignal = signal; return new Promise(resolve => { resolveIdentity = resolve; }); });
  const tree: ReactTestRenderer = await h.renderPassenger();
  try {
    const retry = button(tree, 'Reintentar').props.onPress;
    await h.act(async () => { retry(); retry(); });
    assert.equal(attempts, 2);
    assert.equal(identitySignal.aborted, false);
    await h.act(async () => button(tree, 'Volver').props.onPress());
    assert.equal(identitySignal.aborted, true);
    await h.act(async () => resolveIdentity({ accountId: account.accountId, role: 'passenger' }));
    assert.deepEqual(h.calls, [['replace', '/auth']]);
    assert.equal(tree.root.findAllByType('PassengerScreen' as never).length, 0);
  } finally { await h.act(async () => tree.unmount()); }
});

test('Passenger restoration rejects identity from an earlier session generation', async () => {
  let generation = 1;
  let resolveIdentity!: (value: unknown) => void;
  const h = harness({ current: async () => account, api: {}, getSnapshot: () => ({ status: 'authenticated', generation }) },
    false, false, () => new Promise(resolve => { resolveIdentity = resolve; }));
  const tree: ReactTestRenderer = await h.renderPassenger();
  try {
    generation += 1;
    await h.act(async () => resolveIdentity({ accountId: account.accountId, role: 'passenger' }));
    assert.deepEqual(h.calls, [['replace', '/auth']]);
    assert.equal(tree.root.findAllByType('PassengerScreen' as never).length, 0);
  } finally { await h.act(async () => tree.unmount()); }
});

test('Profile offers the Driver switch only when the server confirms the capability', async () => {
  for (const [dark, approved] of [[false, false], [false, true], [true, true]]) {
    const validations: boolean[] = [];
    const h = harness({ current: async (_signal: AbortSignal, revalidate: boolean) => {
      validations.push(revalidate);
      return { ...account, capabilities: approved ? ['passenger', 'driver'] : ['passenger'] };
    } }, dark);
    const tree: ReactTestRenderer = await h.renderAccount();
    try {
      assert.deepEqual(validations, [true]);
      const action = button(tree, 'Cambiar a modo conductor');
      assert.equal(Boolean(action), approved);
      if (action) {
        await h.act(async () => action.props.onPress());
        assert.deepEqual(h.calls, [['dismiss'], ['replace', '/driver']]);
      } else assert.deepEqual(h.calls, []);
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('access shares the launch artwork with a high contrast symbol at night', async () => {
  const surface = readFileSync(new URL('../src/motion/JourneyHorizon.tsx', import.meta.url), 'utf8');
  assert.match(surface, /assets\/brand\/vima_header_lockup_final\.png/);
  assert.match(surface, /assets\/brand\/vima_app_icon_final_1024\.png/);
  for (const dark of [false, true]) {
    const h = harness({ current: async () => null }, dark);
    const tree = await h.renderAuth();
    try {
      const logo = tree.root.findByProps({ accessibilityLabel: 'Vima' });
      assert.ok(logo.props.source);
      assert.deepEqual(logo.props.style, dark ? {alignSelf:'center',width:64,height:64,borderRadius:16} :
        {alignSelf:'center',width:174,height:56});
      assert.equal(logo.props.fadeDuration, 0);
      assert.equal(logo.props.resizeMode, 'contain');
      const frame = logo.parent!.parent!;
      assert.equal(frame.props.style.alignSelf, 'center');
      assert.equal(frame.props.style.padding, 8);
      assert.equal(frame.props.style.backgroundColor, undefined);
      assert.equal(logo.props.style.backgroundColor, undefined);
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('Mexican phone, six-digit OTP and deadline countdown are bounded and do not modify layout', () => {
  assert.equal(validMexicanPhone('5512345678'), true); assert.equal(validMexicanPhone('0551234567'), false);
  assert.equal(validMexicanPhone('+525512345678'), false);
  assert.equal(mexicanPhoneDigits('+52 55 1234 5678'), '5512345678');
  assert.equal(validMexicanPhone(mexicanPhoneDigits('+1 555 123 4567')), false);
  assert.equal(otpDigits('12 34-56xx7'), '123456');
  assert.equal(countdown(60000, 1000), 59); assert.equal(countdown(60000, 70000), 0);
});

test('OTP has one native input hidden as a whole, preserves paste, autofill and deletion in both themes', async () => {
  for (const dark of [false, true]) {
    const h = harness({ current: async () => null, startOtp: async () => ({ challengeId: 'otp', expiresIn: 600 }) }, dark);
    const tree = await h.renderAuth();
    try {
      await h.act(async () => input(tree, 'Teléfono mexicano').props.onChangeText('5512345678'));
      assert.equal(tree.root.findAll((n: ReactTestInstance) => n.props.accessibilityLabel === 'Restaurar sesión existente').length, 0);
      await h.act(async () => button(tree, 'Continuar').props.onPress());
      const field = () => input(tree, 'Código de verificación de seis dígitos');
      assert.equal(tree.root.findAllByType('TextInput' as never).length, 1);
      assert.equal(field().props.style.opacity, 0);
      assert.equal(field().props.autoComplete, 'one-time-code');
      assert.equal(field().props.textContentType, 'oneTimeCode');
      assert.equal(field().props.importantForAutofill, 'yes');
      assert.equal(field().props.autoFocus, true);
      for (const [nativeValue, expected] of [['1', '1'], ['12', '12'], ['123', '123'], ['12', '12'], ['', ''], ['123 456', '123456'], ['654321', '654321']]) {
        await h.act(async () => field().props.onChangeText(nativeValue));
        assert.equal(field().props.value, expected);
        const cells = tree.root.findByProps({ testID: 'product-otp-field' }).findAllByType('Text' as never);
        assert.equal(cells.map((cell: ReactTestInstance) => cell.props.children).join(''), expected);
      }
      assert.equal(button(tree, 'Verificar código').props.disabled, false);
      assert.equal(field().props.editable, true);
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('new phone uses existing endpoints, six cells, guarded resend and mandatory name in both themes', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_800_000_000_000 });
  for (const dark of [false, true]) {
    const events: unknown[][] = [];
    const h = harness({ current: async () => null,
      startOtp: async (phone: string) => { events.push(['start', phone]); return { challengeId: 'challenge', expiresIn: 600 }; },
      verifyOtp: async (_challenge: string, code: string) => { events.push(['verify', code]); return { status: 'registration_required', registrationToken: 'grant' }; },
      register: async (_grant: string, name: string) => { events.push(['register', name]); return account; },
    }, dark);
    const tree: ReactTestRenderer = await h.renderAuth();
    try {
      await h.act(async () => input(tree, 'Teléfono mexicano').props.onChangeText('5512345678'));
      await h.act(async () => button(tree, 'Continuar').props.onPress());
      assert.deepEqual(events[0], ['start', '+525512345678']);
      assert.equal(input(tree, 'Código de verificación de seis dígitos').props.maxLength, 32);
      assert.equal(tree.root.findByProps({ testID: 'product-otp-field' }).findAllByType('Text' as never).length, 6);
      assert.equal(button(tree, 'Reenviar código').props.disabled, true);
      await h.act(async () => t.mock.timers.tick(60000));
      assert.equal(button(tree, 'Reenviar código').props.disabled, false);
      await h.act(async () => button(tree, 'Reenviar código').props.onPress());
      assert.equal(events.filter(e => e[0] === 'start').length, 2);
      await h.act(async () => input(tree, 'Código de verificación de seis dígitos').props.onChangeText('123456'));
      await h.act(async () => button(tree, 'Verificar código').props.onPress());
      assert.equal(button(tree, 'Continuar').props.disabled, true);
      await h.act(async () => input(tree, 'Nombre completo').props.onChangeText('María López'));
      await h.act(async () => button(tree, 'Continuar').props.onPress());
      assert.deepEqual(h.calls.at(-1), ['replace', '/passenger']);
      assert.deepEqual(events.at(-1), ['register', 'María López']);
      assert.equal(tree.root.findAllByType('ScrollView' as never).length, 1);
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('wrong code stays editable; local expiration disables verify and back changes phone without clearing a session', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 1_800_000_000_000 });
  const h = harness({ current: async () => null, startOtp: async () => ({ challengeId: 'c', expiresIn: 600 }),
    verifyOtp: async () => { throw new ProductAuthClientError(400, 'invalid_or_expired_code'); } });
  const tree: ReactTestRenderer = await h.renderAuth();
  try {
    await h.act(async () => input(tree, 'Teléfono mexicano').props.onChangeText('5512345678'));
    await h.act(async () => button(tree, 'Continuar').props.onPress());
    await h.act(async () => input(tree, 'Código de verificación de seis dígitos').props.onChangeText('123456'));
    await h.act(async () => button(tree, 'Verificar código').props.onPress());
    assert.ok(tree.root.findAll(n => n.props.accessibilityRole === 'alert').length);
    assert.equal(input(tree, 'Código de verificación de seis dígitos').props.editable, true);
    await h.act(async () => t.mock.timers.tick(600000));
    assert.equal(button(tree, 'Verificar código').props.disabled, true);
    await h.act(async () => h.back());
    assert.equal(input(tree, 'Teléfono mexicano').props.value, '5512345678');
    assert.equal(h.calls.some((c: unknown[]) => c[0] === 'clear'), false);
  } finally { await h.act(async () => tree.unmount()); }
});

test('stored session routes to existing Passenger restoration; offline restoration has recovery and retains credentials', async () => {
  for (const restored of [true, false]) {
    const h = harness({ current: async () => { if (restored) return account; throw new ProductAuthClientError(0, 'network_recoverable'); } });
    const tree: ReactTestRenderer = await h.renderAuth();
    try {
      if (restored) assert.deepEqual(h.calls.at(-1), ['replace', '/passenger']);
      else { assert.ok(button(tree, 'Reintentar')); assert.equal(h.calls.some((c: unknown[]) => c[0] === 'clear'), false); }
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('restoration UI does not abort a still-valid sequence at twelve seconds and back ignores its late account', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let complete!: (value: typeof account) => void; let signal!: AbortSignal;
  const h = harness({ current: (value: AbortSignal) => { signal = value; return new Promise(resolve => { complete = resolve; }); } });
  const tree = await h.renderAuth();
  try {
    await h.act(async () => t.mock.timers.tick(12001));
    assert.equal(signal.aborted, false); assert.equal(button(tree, 'Reintentar'), undefined);
    await h.act(async () => h.back()); assert.equal(signal.aborted, true);
    await h.act(async () => complete(account));
    assert.equal(h.calls.some((call: unknown[]) => call[0] === 'replace'), false);
  } finally { await h.act(async () => tree.unmount()); }
});

test('account shows real name, theme setting and confirmed product logout; unsupported actions are absent', async () => {
  let loggedOut = 0;
  const h = harness({ current: async () => account, logout: async () => { loggedOut++; } });
  const tree: ReactTestRenderer = await h.renderAccount();
  try {
    assert.ok(tree.root.findAllByType('Text' as never).some(n => n.props.children === account.displayName));
    const about = tree.root.findByProps({ testID: 'vima-about' });
    const info = about.findAllByType('Text' as never).map(n => React.Children.toArray(n.props.children).join('')).join('\n');
    assert.match(info, /Acerca de Vima/); assert.match(info, /Versión del APK · 2\.3\.4/);
    assert.match(info, /Desarrollo/); assert.doesNotMatch(info, /última versión/i);
    const labels = tree.root.findByType('ScrollView' as never).findAllByType('Pressable' as never).map(n => n.props.accessibilityLabel);
    assert.equal(labels.some(label => /foto|soporte|conductor/i.test(label ?? '')), false);
    assert.ok(labels.includes('Editar nombre'));
    for (const [label, route] of [['Viajes', '/trips'], ['Pagos', '/payments']] as const) {
      const shortcut = tree.root.findByType('ScrollView' as never).findAllByType('Pressable' as never)
        .find(node => node.props.accessibilityLabel === label);
      assert.ok(shortcut);
      await h.act(async () => shortcut.props.onPress());
      assert.deepEqual(h.calls.at(-1), ['replace', route]);
    }
    await h.act(async () => button(tree, 'Lugares guardados').props.onPress());
    assert.deepEqual(h.calls.at(-1), ['dismissTo', { pathname: '/passenger', params: { panel: 'saved' } }]);
    await h.act(async () => button(tree, 'Cambiar apariencia').props.onPress()); assert.ok(h.calls.some((c: unknown[]) => c[0] === 'theme'));
    await h.act(async () => button(tree, 'Cerrar sesión').props.onPress()); assert.equal(loggedOut, 0);
    await h.act(async () => button(tree, 'Confirmar cierre de sesión').props.onPress());
    assert.equal(loggedOut, 1); assert.deepEqual(h.calls.slice(-3), [['clear'], ['dismiss'], ['replace', '/auth']]);
  } finally { await h.act(async () => tree.unmount()); }
});

test('editing the account name displays the server result and the linked provider', async () => {
  const submitted: string[] = [];
  const h = harness({
    current: async () => ({...account, signInProvider:'google'}),
    updateDisplayName: async (name: string) => {
      submitted.push(name);
      return {...account, displayName:name, signInProvider:'google'};
    },
  });
  const tree: ReactTestRenderer = await h.renderAccount();
  try {
    assert.ok(tree.root.findAllByType('Text' as never).some(node => node.props.children === 'Google vinculado'));
    await h.act(async () => button(tree,'Editar nombre').props.onPress());
    await h.act(async () => tree.root.findByType('TextInput' as never).props.onChangeText('  Nombre   Nuevo '));
    await h.act(async () => button(tree,'Guardar nombre').props.onPress());
    assert.deepEqual(submitted,['Nombre Nuevo']);
    assert.ok(tree.root.findAllByType('Text' as never).some(node => node.props.children === 'Nombre Nuevo'));
  } finally { await h.act(async () => tree.unmount()); }
});

test('About Vima is a discrete final Profile section in both themes, without replacing settings or logout', async () => {
  for (const dark of [false, true]) {
    const h = harness({ current: async () => account }, dark);
    const tree: ReactTestRenderer = await h.renderAccount();
    try {
      const about = tree.root.findByProps({ testID: 'vima-about' });
      const views = tree.root.findAll(n => typeof n.type === 'string');
      assert.ok(views.indexOf(about) > views.indexOf(button(tree, 'Cerrar sesión')));
      assert.equal(about.findAllByType('Pressable' as never).length, 0);
      const credits = about.findAllByType('Text' as never).filter(node => node.props.accessibilityRole === 'link');
      assert.deepEqual(credits.map(node => node.props.children.split(' (')[0]), [
        '© OpenStreetMap contributors', '© OpenMapTiles', 'OpenFreeMap', 'Positron / CARTO',
      ]);
      assert.ok(button(tree, 'Cambiar apariencia'));
      assert.equal(h.calls.length, 0); // Metadata reading has no session/update/navigation side effect.
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('Android product offers only Google, ignores repeat taps, and routes existing and new accounts', async () => {
  for (const dark of [false, true]) {
    let attempts = 0;
    const h = harness({ current: async () => null,
      signInWithGoogle: async () => {
        attempts++;
        if (attempts === 1) return null;
        return dark ? { status: 'registration_required', registrationToken: 'grant' } : { status: 'authenticated', session: account };
      },
      register: async (grant: string, name: string) => { assert.equal(grant, 'grant'); assert.equal(name, 'María López'); },
    }, dark, true);
    const tree: ReactTestRenderer = await h.renderAuth();
    try {
      assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'Teléfono mexicano' }).length, 0);
      assert.equal(tree.root.findAllByProps({ testID: 'product-otp-field' }).length, 0);
      await h.act(async () => { const press = button(tree, 'Continuar con Google').props.onPress; press(); press(); });
      assert.equal(attempts, 1);
      assert.equal(h.calls.length, 0);
      await h.act(async () => button(tree, 'Continuar con Google').props.onPress());
      if (dark) {
        await h.act(async () => input(tree, 'Nombre completo').props.onChangeText('María López'));
        await h.act(async () => button(tree, 'Continuar').props.onPress());
      }
      assert.deepEqual(h.calls.at(-1), ['replace', '/passenger']);
    } finally { await h.act(async () => tree.unmount()); }
  }
});

test('existing phone enters Passenger without registration; rapid taps use one verification', async () => {
  let calls = 0;
  const h = harness({ current: async () => null, startOtp: async () => ({ challengeId: 'c', expiresIn: 600 }),
    verifyOtp: async () => { calls++; return { status: 'authenticated', session: account }; } });
  const tree: ReactTestRenderer = await h.renderAuth();
  try {
    await h.act(async () => input(tree, 'Teléfono mexicano').props.onChangeText('5512345678'));
    await h.act(async () => button(tree, 'Continuar').props.onPress());
    await h.act(async () => input(tree, 'Código de verificación de seis dígitos').props.onChangeText('123456'));
    await h.act(async () => { const press = button(tree, 'Verificar código').props.onPress; press(); press(); });
    assert.equal(calls, 1); assert.deepEqual(h.calls.at(-1), ['replace', '/passenger']);
    assert.equal(tree.root.findAllByProps({ accessibilityLabel: 'Nombre completo' }).length, 0);
  } finally { await h.act(async () => tree.unmount()); }
});

test('Passenger presentation reveals restored state only after the existing active-request bootstrap, without remount', async () => {
  const { createHarness } = require('./support/passenger-renderer.cjs');
  const { createPassengerFixtureGateway } = await import('../src/dev/passenger/gateway.ts');
  let release!: (value: null) => void;
  const active = new Promise<null>(resolve => { release = resolve; });
  const fixture = createPassengerFixtureGateway({ after: () => () => {}, delay: async () => {} });
  let gpsCalls = 0;
  fixture.controls.setConnection('offline');
  const h = createHarness({ renderRestoration: ({ ready, offline }: { ready: boolean; offline: boolean }) =>
    ready ? null : React.createElement('View', { testID: 'restore-before-home', accessibilityState: { disabled: offline } }) });
  const tree: ReactTestRenderer = await h.render({ ...fixture.gateway, source: 'server', activeRequest: () => active,
    locate: async () => { gpsCalls++; return fixture.gateway.locate(); } });
  try {
    const restore = () => tree.root.findByProps({ testID: 'restore-before-home' });
    assert.equal(restore().props.accessibilityState.disabled, true);
    assert.equal(gpsCalls, 0);
    await h.act(async () => fixture.controls.setConnection('online'));
    assert.equal(restore().props.accessibilityState.disabled, false);
    assert.equal(gpsCalls, 0);
    await h.act(async () => release(null));
    assert.equal(gpsCalls, 1);
    assert.equal(tree.root.findAllByProps({ testID: 'restore-before-home' }).length, 0);
    assert.equal(h.mounted.map, 1); assert.equal(h.mounted.sheet, 1);
  } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
});

test('Viajes, Pagos and Perfil open only with corresponding product boundaries', async () => {
  const { createHarness } = require('./support/passenger-renderer.cjs');
  const { createPassengerFixtureGateway } = await import('../src/dev/passenger/gateway.ts');
  for (const enabled of [false, true]) {
    const opened: string[] = [];
    const h = createHarness(enabled ? { account: () => opened.push('Perfil'),
      trips: () => opened.push('Viajes'), payments: () => opened.push('Pagos') } : {});
    const fixture = createPassengerFixtureGateway({ after: () => () => {}, delay: async () => {} });
    const tree: ReactTestRenderer = await h.render(fixture.gateway);
    try {
      for (const label of ['Viajes', 'Pagos', 'Perfil']) {
        const tab = button(tree, label);
        assert.equal(tab.props.disabled, !enabled);
        assert.equal(tab.props.accessibilityState.selected, false);
        if (enabled) await h.act(async () => tab.props.onPress());
      }
      assert.deepEqual(opened, enabled ? ['Viajes', 'Pagos', 'Perfil'] : []);
    } finally { await h.act(async () => tree.unmount()); fixture.controls.dispose(); }
  }
});

const textNode = (tree: ReactTestRenderer, value: string) =>
  tree.root.findAllByType('Text' as never).find(node => React.Children.toArray(node.props.children).join('') === value);

test('startup keeps one centered live status without the old checklist or duplicate controls', async () => {
  for (const dark of [false, true]) {
    const h = harness({}, dark);
    const tree: ReactTestRenderer = await h.renderRestoration(false);
    try {
      assert.equal(textNode(tree, 'Preferencias listas'), undefined);
      assert.equal(tree.root.findAllByType('ActivityIndicator' as never).length, 0);
      const status = tree.root.findAllByType('View' as never).filter(node =>
        node.props.accessibilityState?.busy && node.props.accessibilityLiveRegion === 'polite');
      assert.equal(status.length, 1);
      assert.equal(status[0]!.props.accessibilityLabel, 'Verificando tu cuenta');
      for (const value of ['Verificando tu cuenta']) {
        const text = textNode(tree, value);
        assert.ok(text);
        assert.ok(text.props.style.flat(Infinity).some((style: { textAlign?: string } | undefined) => style?.textAlign === 'center'));
      }
    } finally { await h.act(async () => tree.unmount()); }
  }
});

function assertPassengerTabs(tree: ReactTestRenderer, selected: string) {
  const tabs = tree.root.findAllByType('Pressable' as never).filter(node => node.props.accessibilityRole === 'tab');
  assert.deepEqual(tabs.map(node => node.props.accessibilityLabel), ['Inicio', 'Viajes', 'Pagos', 'Perfil']);
  assert.deepEqual(tabs.filter(node => node.props.accessibilityState.selected).map(node => node.props.accessibilityLabel), [selected]);
  const frame = tree.root.findByType('SafeAreaView' as never);
  assert.deepEqual(frame.props.edges, ['top', 'left', 'right']);
  const bar = frame.findByProps({ testID: 'passenger-bottom-navigation' });
  assert.equal(Object.assign({}, ...bar.props.style).paddingBottom, 28);
  assert.equal(frame.findByType('ScrollView' as never).findAllByProps({ testID: 'passenger-bottom-navigation' }).length, 0);
}

test('Passenger tabs use bottom navigation without a back arrow or stacked routes', async () => {
  const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
  for (const dark of [false, true]) {
    const client = new QueryClient();
    const session = { status: 'authenticated', generation: 4 };
    const h = harness({ current: async () => account, getSnapshot: () => session, subscribe: () => () => {},
      api: { request: async (request: ApiRequest<unknown>) => request.decode({ items: [], nextCursor: null }) },
    }, dark, false, undefined, { QueryClientProvider, client });
    const sections = { Viajes: '/trips', Pagos: '/payments', Perfil: '/account' } as const;
    for (const current of Object.keys(sections)) {
      const tree: ReactTestRenderer = current === 'Perfil' ? await h.renderAccount()
        : await h.renderActivity(current === 'Viajes' ? 'trips' : 'cash');
      try {
        assertPassengerTabs(tree, current);
        assert.equal(tree.root.findByProps({ testID: 'passenger-section-header' })
          .findAllByProps({ accessibilityLabel: 'Volver' }).length, 0);
        await h.act(async () => new Promise(resolve => setTimeout(resolve, 25)));
        assertPassengerTabs(tree, current);
        const header = tree.root.findByProps({ testID: 'passenger-section-header' });
        assert.equal(header.findAllByProps({ accessibilityLabel: 'Volver' }).length, 0);
        assert.equal(header.findAllByProps({ testID: 'vima-theme-track' }).length, 1);
        assert.equal(header.findAllByProps({ accessibilityRole: 'header' }).filter(node => String(node.type) === 'Text').length, 1);
        assert.equal(tree.root.findByType('ScrollView' as never).findAllByProps({ testID: 'passenger-section-header' }).length, 0);
        h.calls.length = 0;
        for (const [label, route] of Object.entries(sections)) {
          await h.act(async () => button(tree, label).props.onPress());
          assert.deepEqual(h.calls.splice(0), label === current ? [] : [['replace', route]]);
        }
        await h.act(async () => button(tree, 'Inicio').props.onPress());
        assert.deepEqual(h.calls.splice(0), [['dismissTo', '/passenger']]);
      } finally { await h.act(async () => tree.unmount()); client.clear(); }
    }
  }
});

test('Passenger payments show real receipts, recover offline and clear details on expiration', async () => {
  const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
  const client = new QueryClient();
  const listeners = new Set<() => void>();
  let session: ProductSessionState = { status: 'authenticated', generation: 3 };
  let offline = true;
  const requests: string[] = [];
  const h = harness({ current: async () => account, getSnapshot: () => session,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); },
    api: { request: async (request: ApiRequest<unknown>) => {
      requests.push(request.path);
      assert.equal(request.operationalContext, 'passenger');
      if (offline) throw new TypeError('offline');
      if (request.path === '/v1/passenger/support/paid-trip/cash') {
        if (request.method === 'GET') return request.decode(null);
        assert.deepEqual(request.body, {details:'Revisar registro de efectivo'});
        return request.decode({id:'2f8be537-c886-4b6d-a780-68519a0ca46f',status:'open'});
      }
      return request.decode({ items: [{ id: 'paid-trip', createdAt: 1_800_000_000_000, origin: 'Recogida registrada',
        destination: 'Destino registrado', status: 'COMPLETED', cash: { totalMinor: 6850, currency: 'MXN',
          outcome: 'cash_received', distanceMeters: 700, durationSeconds: 129 } }], nextCursor: null });
    } },
  }, true, false, undefined, { QueryClientProvider, client });
  const tree: ReactTestRenderer = await h.renderActivity('cash');
  async function waitFor(check: () => unknown) {
    for (let i = 0; i < 40 && !check(); i++) await h.act(async () => new Promise(resolve => setTimeout(resolve, 5)));
    assert.ok(check());
  }
  try {
    await waitFor(() => button(tree, 'Reintentar'));
    assertPassengerTabs(tree, 'Pagos');
    offline = false;
    await h.act(async () => button(tree, 'Reintentar').props.onPress());
    await waitFor(() => textNode(tree, 'Destino registrado'));
    assertPassengerTabs(tree, 'Pagos');
    assert.deepEqual(requests, ['/v1/passenger/history?view=cash', '/v1/passenger/history?view=cash']);
    const row = tree.root.findAllByType('Pressable' as never).find(node => node.props.accessibilityLabel?.startsWith('Destino registrado'));
    assert.ok(row);
    await h.act(async () => row.props.onPress());
    const detail = tree.root.findByType('Modal' as never);
    assert.equal(detail.props.animationType, 'none');
    assert.equal(detail.findAllByType('Pressable' as never).filter(node => node.props.accessibilityLabel === 'Volver').length, 1);
    assert.ok(textNode(tree, 'Recogida registrada'));
    await h.act(async () => button(tree, 'Ayuda con este pago').props.onPress());
    await waitFor(() => button(tree, 'Enviar reporte'));
    await h.act(async () => tree.root.findByType('TextInput' as never).props.onChangeText('Revisar registro de efectivo'));
    await h.act(async () => button(tree, 'Enviar reporte').props.onPress());
    await waitFor(() => button(tree, 'Actualizar estado'));
    assert.ok(textNode(tree, 'Abierto'));
    assert.ok(textNode(tree, '$68.50 MXN'));
    await h.act(async () => {
      session = { status: 'signed-out', reason: 'expired', generation: 4 };
      listeners.forEach(listener => listener());
    });
    assert.equal(tree.root.findAllByType('Modal' as never).length, 0);
    assert.equal(textNode(tree, 'Destino registrado'), undefined);
    assert.deepEqual(h.calls, [['replace', '/auth?notice=session_expired']]);
    await waitFor(() => !client.getQueryData(['passenger-activity', account.accountId, 3, 'cash']));
  } finally { await h.act(async () => tree.unmount()); client.clear(); }
});

test('logout storage failure is recoverable and cannot claim a successful local logout', async () => {
  const h = harness({ current: async () => account, logout: async () => { throw new ProductAuthClientError(0, 'session_storage_unavailable'); } });
  const tree: ReactTestRenderer = await h.renderAccount();
  try {
    await h.act(async () => button(tree, 'Cerrar sesión').props.onPress());
    await h.act(async () => button(tree, 'Confirmar cierre de sesión').props.onPress());
    assert.equal(h.calls.some((c: unknown[]) => c[0] === 'clear' || c[0] === 'replace'), false);
    assert.equal(button(tree, 'Confirmar cierre de sesión').props.disabled, false);
    assert.ok(tree.root.findAll(n => n.props.accessibilityRole === 'alert').length);
  } finally { await h.act(async () => tree.unmount()); }
});
