import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { generateKeyPair, SignJWT } from 'jose';
import { createGoogleIdentity } from '../gateway/googleIdentity.ts';
import { createProductAuth } from '../gateway/productAuth.ts';
import { createProductAuthClient } from '../src/services/auth/productSession.ts';
import { createGateway } from '../gateway/server.ts';
import { gatewayConfig } from '../gateway/config.ts';
import type { TomTomAdapter } from '../gateway/tomtom.ts';
import { syntheticPricing } from './support/pricing-fixture.ts';

const config = { clientId: '123-web.apps.googleusercontent.com', androidClientId: '123-android.apps.googleusercontent.com' };
const pair = await generateKeyPair('RS256');
const secret = 'test-only-secret-never-used-in-production';
const signer = (nonce: string, claims: Record<string, unknown> = {}, key = pair.privateKey) =>
  new SignJWT({ nonce, iss: 'https://accounts.google.com', aud: config.clientId, azp: config.androidClientId,
    sub: 'unique-google-id', email_verified: true, email: 'reserved@gmail.com', ...claims })
    .setIssuedAt().setExpirationTime('1m').setProtectedHeader({ alg: 'RS256' }).sign(key);

test('Google Android client and HTTP Gateway register, restore, sign out and re-enter without SMS', async t => {
  const runtimeDir = await mkdtemp(join(tmpdir(), 'vima-google-http-'));
  const google = createGoogleIdentity(config, async () => pair.publicKey);
  const productAuth = createProductAuth({ runtimeDir, secret, google });
  const server = createGateway({ ...gatewayConfig({}), runtimeDir }, {} as TomTomAdapter,
    { configured: true, productAuth, pricing: { status: 'ready', config: syntheticPricing() } });
  t.after(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await rm(runtimeDir, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  let saved: string | null = null;
  const mobile = () => createProductAuthClient('https://vima.example', {
    read: async () => saved, write: async s => { saved = s; }, clear: async () => { saved = null; }
  }, (url, init) => fetch(base + new URL(String(url)).pathname, init));
  const pick = async (id: string, nonce: string) => {
    assert.equal(id, config.clientId);
    return signer(nonce);
  };
  const app = mobile();
  const result = await app.signInWithGoogle(pick);
  assert.ok(result && result.status === 'registration_required');
  const account = await app.register(result.registrationToken, 'Nombre de prueba');
  const reopened = mobile();
  assert.equal((await reopened.current())?.accountId, account.accountId);
  await reopened.logout();
  assert.equal(await mobile().current(), null);
  const login = await mobile().signInWithGoogle(pick);
  assert.ok(login && login.status === 'authenticated');
  assert.equal(login.session.accountId, account.accountId);
  const post = (path: string) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal((await post('/v1/auth/otp/start')).status, 410);
  assert.equal((await post('/v1/auth/otp/verify')).status, 410);
  assert.equal((await post('/v1/auth/google/verify')).status, 401);
  assert.equal((await fetch(base + '/v1/auth/me')).status, 401);
  assert.equal((await fetch(base + '/v1/driver/state')).status, 401);
});

test('Google verifies signature, audience, issuer, authorized party, verified reservation, nonce, expiry and one-time use', async () => {
  let now = Date.now();
  const provider = createGoogleIdentity({ ...config, link: { email: 'reserved@gmail.com', accountId: randomUUID() } },
    async () => pair.publicKey, () => now);
  for (const claims of [{ nonce: 'other' }, { iss: 'untrusted' }, { aud: 'foreign' }, { azp: 'foreign' },
    { sub: '' }, { email_verified: false }]) {
    const { nonce } = provider.start();
    await assert.rejects(provider.verify(nonce, await signer(nonce, claims)), /invalid_google_identity/);
  }
  const first = provider.start();
  await assert.rejects(provider.verify(first.nonce, await signer(first.nonce, {}, (await generateKeyPair('RS256')).privateKey)), /invalid_google_identity/);
  const { nonce } = provider.start();
  const token = await signer(nonce);
  assert.equal((await provider.verify(nonce, token)).subject, 'unique-google-id');
  await assert.rejects(provider.verify(nonce, token), /invalid_google_identity/);
  const late = provider.start();
  now += 181_000;
  await assert.rejects(provider.verify(late.nonce, await signer(late.nonce)), /invalid_google_identity/);
});

test('Google preserves legacy account and session, blocks SMS grants and never grants Driver or links a second subject', async t => {
  const runtimeDir = await mkdtemp(join(tmpdir(), 'vima-google-'));
  t.after(() => rm(runtimeDir, { recursive: true, force: true }));
  const legacy = createProductAuth({ runtimeDir, secret, provider: {
    start: async () => 'VE' + 'b'.repeat(32), verify: async () => true } });
  await legacy.ready;
  const otp = async (phone: string) => {
    const { challengeId } = await legacy.start({ phone }, 'local');
    const result = await legacy.verify({ challengeId, code: '123456' });
    assert.equal(result.status, 'registration_required');
    return result.registrationToken;
  };
  const { session } = await legacy.register({ registrationToken: await otp('5511111111'), name: 'Nombre original' });
  const outstanding = await otp('5511111112');
  const file = join(runtimeDir, 'auth-v1.json');
  const before = JSON.parse(await readFile(file, 'utf8'));
  delete before.admin;
  before.version = 1;
  await writeFile(file, JSON.stringify(before));
  const make = (accountId = session.accountId) => {
    const google = createGoogleIdentity({ ...config, link: { accountId, email: 'reserved@gmail.com' } }, async () => pair.publicKey);
    const auth = createProductAuth({ runtimeDir, secret, google });
    const login = async (claims = {}) => {
      const { nonce } = google.start();
      return auth.googleSignIn({ nonce, idToken: await signer(nonce, claims) });
    };
    return { google, auth, login };
  };
  await assert.rejects(make(randomUUID()).auth.ready, /invalid_product_auth_store/);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), before);
  const { auth, login } = make();
  await auth.ready;
  await assert.rejects(auth.start({}, 'test'), /sms_disabled/);
  await assert.rejects(auth.verify({}), /sms_disabled/);
  await assert.rejects(auth.register({ registrationToken: outstanding, name: 'Unconfirmed' }), /registration_expired/);
  await assert.rejects(auth.googleSignIn({ accountId: session.accountId }), /invalid_auth_input/);
  const signed = await login();
  assert.equal(signed.status, 'authenticated');
  assert.equal(signed.session.accountId, session.accountId);
  assert.equal(signed.session.displayName, 'Nombre original');
  assert.equal((await auth.me('Bearer ' + session.accessToken)).accountId, session.accountId);
  await assert.rejects(login({ sub: 'imposter' }), /identity_conflict/);
  for (const sub of ['second', 'third']) {
    const fresh = await login({ sub, email: sub + '@gmail.com' });
    assert.equal(fresh.status, 'registration_required');
    const input = { registrationToken: fresh.registrationToken, name: 'Nombre nuevo' };
    const next = await auth.register(input);
    assert.notEqual(next.session.accountId, session.accountId);
    assert.deepEqual(next.session.capabilities, ['passenger']);
    await assert.rejects(auth.register(input), /registration_expired/);
  }
  const contents = await readFile(file, 'utf8');
  const after = JSON.parse(contents);
  assert.equal(after.users.length, 3);
  assert.equal(after.users[0].phoneHash, before.users[0].phoneHash);
  assert.doesNotMatch(contents, /gmail.com|unique-google-id/);
  const restored = make();
  await restored.auth.ready;
  const back = await restored.login({ email: 'changed@gmail.com' });
  assert.equal(back.status, 'authenticated');
  assert.equal(back.session.accountId, session.accountId);
  await restored.auth.logout('Bearer ' + back.session.accessToken);
  await assert.rejects(restored.auth.refresh({ refreshToken: back.session.refreshToken }), /unauthorized/);
  after.users[1].googleHash = after.users[0].googleHash;
  await writeFile(file, JSON.stringify(after));
  await assert.rejects(make().auth.ready, /invalid_product_auth_store/);
});

test('Google v2 preserves both sessions and allows Driver approval for exactly the configured pilot account', async t => {
  const runtimeDir = await mkdtemp(join(tmpdir(), 'vima-google-driver-pilot-'));
  t.after(() => rm(runtimeDir, { recursive: true, force: true }));
  const google = createGoogleIdentity(config, async () => pair.publicKey);
  const seed = createProductAuth({ runtimeDir, secret, google });
  const register = async (subject: string) => {
    const { nonce } = google.start();
    const result = await seed.googleSignIn({ nonce, idToken: await signer(nonce, { sub: subject }) });
    assert.equal(result.status, 'registration_required');
    return (await seed.register({ registrationToken: result.registrationToken, name: 'Perfil de prueba' })).session;
  };
  const owner = await register('test-pilot-owner');
  const guest = await register('test-pilot-passenger');
  const options = { runtimeDir, secret, google, driverPilotAccountId: owner.accountId };
  const pilot = createProductAuth(options);
  const bearer = (session: typeof owner) => 'Bearer ' + session.accessToken;
  for (const session of [owner, guest]) {
    const restored = await pilot.me(bearer(session));
    assert.equal(restored.accountId, session.accountId);
    assert.deepEqual(restored.capabilities, ['passenger']);
  }
  const decision = { action: 'approve', operationId: 'test-pilot-approve', reason: 'Prueba de piloto',
    vehicle: { name: 'Vehículo de pruebas', plate: 'PLACA-SIMULADA', color: 'Azul' } };
  await assert.rejects(pilot.administer({ ...decision, accountId: guest.accountId }), { status: 403, code: 'driver_pilot_account_only' });
  assert.equal(pilot.pilotStatus().status, 'passenger');
  const approved = await pilot.administer({ ...decision, accountId: owner.accountId });
  const status = pilot.pilotStatus();
  assert.equal(status.status,'approved');
  assert.deepEqual(status.recent.map(a => a.action),['approve']);
  assert.equal(JSON.stringify(status).includes(owner.accountId),false);
  assert.equal(approved.status, 'approved');
  await assert.rejects(pilot.administer({ ...decision, accountId: owner.accountId, operationId: 'test-new-plate',
    vehicle: { ...decision.vehicle, plate: 'OTRA-PLACA' } }), { status: 409, code: 'driver_profile_immutable' });

  const reopened = createProductAuth(options);
  assert.deepEqual((await reopened.me(bearer(owner))).capabilities, ['passenger', 'driver']);
  assert.deepEqual((await reopened.me(bearer(guest))).capabilities, ['passenger']);
  assert.equal(reopened.authConfig.authenticate(bearer(owner), 'driver').accountId, owner.accountId);
  assert.throws(() => reopened.authConfig.authenticate(bearer(guest), 'driver'), { status: 403 });
  const refreshed = (await reopened.refresh({ refreshToken: owner.refreshToken })).session;
  assert.equal(refreshed.accountId, owner.accountId);
  assert.deepEqual(refreshed.capabilities, ['passenger', 'driver']);
});

test('Android Google sign-in stops on cancel, persists only Vima credentials and fences late replies after logout', async () => {
  let stored: string | null = null;
  const calls: string[] = [];
  const session = { accountId: randomUUID(), displayName: 'Pasajero', capabilities: ['passenger'],
    accessToken: 'a'.repeat(43), refreshToken: 'b'.repeat(43), accessExpiresIn: 900 };
  const client = createProductAuthClient('https://test.example', {
    read: async () => stored, write: async v => { stored = v; }, clear: async () => { stored = null; }
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    if (path === '/v1/auth/google/start') return Response.json({ clientId: config.clientId, nonce: 'n'.repeat(43) });
    if (path === '/v1/auth/google/verify') {
      assert.deepEqual(JSON.parse(String(init?.body)), { nonce: 'n'.repeat(43), idToken: 'device-token' });
      return Response.json({ status: 'authenticated', session });
    }
    if (path === '/v1/auth/logout') return Response.json({ status: 'logged_out' });
    throw new Error(path);
  });
  assert.equal(await client.signInWithGoogle(async () => null), null);
  assert.equal(calls.length, 1);
  const result = await client.signInWithGoogle(async () => 'device-token');
  assert.equal(result?.status, 'authenticated');
  assert.equal(JSON.parse(String(stored)).accountId, session.accountId);
  assert.doesNotMatch(String(stored), /device-token/);
  await assert.rejects(client.signInWithGoogle(async () => { await client.logout(); return 'device-token'; }), /auth_cancelled/);
  assert.equal(stored, null);
  assert.equal(calls.filter(p => p.endsWith('/verify')).length, 1);
});
