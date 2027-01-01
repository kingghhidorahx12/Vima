import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { durableJson } from './durableJson.ts';
import { parseDriverAdmin, validDriverPermission, type DriverPermission } from './driverAuthority.ts';
import { join } from 'node:path';
import type { IncomingMessage } from 'node:http';
import { isSupportStatus } from '../src/services/matching/support.ts';
import type { AuthConfig } from './matching/auth.ts';
import type { GoogleIdentity } from './googleIdentity.ts';

type User = { accountId: string; phoneHash?: string; googleHash?: string; name: string; createdAt: number; capabilities: ['passenger']; driver?: DriverPermission };
type Challenge = { id: string; phoneHash: string; verificationSid: string; expiresAt: number; attempts: number; ipHash: string };
type Grant = { tokenHash: string; phoneHash?: string; googleHash?: string; expiresAt: number };
type Session = { id: string; accountId: string; accessHash: string; refreshHash: string; accessExpiresAt: number; refreshExpiresAt: number; revokedAt?: number };
type Attempt = { phoneHash: string; ipHash: string; sent: number[]; lastSentAt: number };
type AdminReceipt = { operationId: string; fingerprint: string; accountId: string; action: string; reason: string; actor: string; at: number; result: { accountId: string; status: string; blocked: boolean } };
type State = { version: 1 | 2; admin?: AdminReceipt[]; users: User[]; challenges: Challenge[]; grants: Grant[]; sessions: Session[]; attempts: Attempt[] };

export class ProductAuthError extends Error {
  readonly status: number; readonly code: string;
  constructor(status: number, code: string) { super(code); this.status = status; this.code = code; }
}
export interface OtpProvider { start(phone: string): Promise<string>; verify(verificationSid: string, code: string): Promise<boolean> }
export type ProductAuthOptions = { runtimeDir: string; secret: string; now?: () => number; driverPilotAccountId?: string } &
  ({ provider: OtpProvider; google?: never } | { google: GoogleIdentity; provider?: never });
const empty = (): State => ({ version: 2, admin: [], users: [], challenges: [], grants: [], sessions: [], attempts: [] });
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const phone = (value: unknown): string => {
  if (typeof value !== 'string') throw new ProductAuthError(400, 'invalid_phone');
  const digits = value.replace(/[ ()-]/g, '');
  const normalized = /^\d{10}$/.test(digits) ? `+52${digits}` : /^\+52\d{10}$/.test(digits) ? digits : '';
  if (!normalized) throw new ProductAuthError(400, 'invalid_phone');
  return normalized;
};
const fields = (value: unknown, allowed: readonly string[]) => {
  if (!object(value) || Object.keys(value).some(key => !allowed.includes(key))) throw new ProductAuthError(400, 'invalid_auth_input');
  return value;
};
const token = () => randomBytes(32).toString('base64url');
const tokenHash = (value: string) => createHmac('sha256', value).update('vima-product-session-v1').digest('hex');
const validHash = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
function validIdentity(raw: Record<string, unknown>, version: unknown, grant = false) {
  if (raw.phoneHash !== undefined && !validHash(raw.phoneHash)) return false;
  if (raw.googleHash === undefined) return validHash(raw.phoneHash);
  return version === 2 && validHash(raw.googleHash) && (!grant || raw.phoneHash === undefined);
}

function validState(value: unknown): State {
  const fail = (): never => { throw new Error('invalid_product_auth_store'); };
  if (!object(value) || ![1, 2].includes(value.version as number) || !Array.isArray(value.users) || !Array.isArray(value.challenges) ||
      !Array.isArray(value.grants) || !Array.isArray(value.sessions) || !Array.isArray(value.attempts) ||
      value.users.length > 50_000 || value.challenges.length > 2_000 || value.grants.length > 2_000 ||
      value.sessions.length > 100_000 || value.attempts.length > 100_000) return fail();
  if (Object.keys(value).some(k => !['version', 'users', 'challenges', 'grants', 'sessions', 'attempts', ...(value.version === 2 ? ['admin'] : [])].includes(k))) return fail();
  if (value.version === 2 && (!Array.isArray(value.admin) || value.admin.length > 100_000)) return fail();
  for (const raw of value.users) if (!object(raw) || typeof raw.accountId !== 'string' || !/^[0-9a-f-]{36}$/.test(raw.accountId) ||
    !validIdentity(raw, value.version) || typeof raw.name !== 'string' || !raw.name.trim() ||
    raw.name.length > 100 || /[\u0000-\u001f<>]/.test(raw.name) || !Number.isSafeInteger(raw.createdAt) || !Array.isArray(raw.capabilities) ||
    raw.capabilities.length !== 1 || raw.capabilities[0] !== 'passenger') return fail();
  for (const raw of value.sessions) if (!object(raw) || typeof raw.id !== 'string' || typeof raw.accountId !== 'string' ||
    typeof raw.accessHash !== 'string' || !/^[0-9a-f]{64}$/.test(raw.accessHash) || typeof raw.refreshHash !== 'string' ||
    !/^[0-9a-f]{64}$/.test(raw.refreshHash) || !Number.isSafeInteger(raw.accessExpiresAt) || !Number.isSafeInteger(raw.refreshExpiresAt) ||
    raw.revokedAt !== undefined && !Number.isSafeInteger(raw.revokedAt)) return fail();
  for (const raw of value.challenges) if (!object(raw) || typeof raw.id !== 'string' || !/^[0-9a-f-]{36}$/.test(raw.id) ||
    typeof raw.phoneHash !== 'string' || !/^[0-9a-f]{64}$/.test(raw.phoneHash) || typeof raw.verificationSid !== 'string' ||
    !/^VE[0-9a-fA-F]{32}$/.test(raw.verificationSid) || !Number.isSafeInteger(raw.expiresAt) || !Number.isSafeInteger(raw.attempts) ||
    typeof raw.ipHash !== 'string' || !/^[0-9a-f]{64}$/.test(raw.ipHash)) return fail();
  for (const raw of value.grants) if (!object(raw) || typeof raw.tokenHash !== 'string' || !/^[0-9a-f]{64}$/.test(raw.tokenHash) ||
    !validIdentity(raw, value.version, true) || !Number.isSafeInteger(raw.expiresAt)) return fail();
  for (const raw of value.attempts) if (!object(raw) || typeof raw.phoneHash !== 'string' || !/^[0-9a-f]{64}$/.test(raw.phoneHash) ||
    typeof raw.ipHash !== 'string' || !/^[0-9a-f]{64}$/.test(raw.ipHash) || !Array.isArray(raw.sent) ||
    !raw.sent.every(Number.isSafeInteger) || !Number.isSafeInteger(raw.lastSentAt)) return fail();
  const keys = (raw: object, allowed: string[]) => { if (Object.keys(raw).some(k => !allowed.includes(k))) fail(); };
  for (const raw of value.users as User[]) {
    keys(raw, ['accountId', 'phoneHash', 'name', 'createdAt', 'capabilities', ...(value.version === 2 ? ['driver', 'googleHash'] : [])]);
    if (raw.driver !== undefined && !validDriverPermission(raw.driver)) return fail();
  }
  for (const raw of value.sessions as Session[]) keys(raw, ['id', 'accountId', 'accessHash', 'refreshHash', 'accessExpiresAt', 'refreshExpiresAt', 'revokedAt']);
  for (const raw of value.challenges as Challenge[]) keys(raw, ['id', 'phoneHash', 'verificationSid', 'expiresAt', 'attempts', 'ipHash']);
  for (const raw of value.grants as Grant[]) keys(raw, ['tokenHash', 'phoneHash', 'googleHash', 'expiresAt']);
  for (const raw of value.attempts as Attempt[]) keys(raw, ['phoneHash', 'ipHash', 'sent', 'lastSentAt']);
  if (value.version === 2) {
    const receipts = value.admin as AdminReceipt[];
    if (new Set(receipts.map(r => r.operationId)).size !== receipts.length) return fail();
    for (const r of receipts) {
      if (!object(r)) return fail();
      keys(r, ['operationId', 'fingerprint', 'accountId', 'action', 'reason', 'actor', 'at', 'result']);
      if (typeof r.fingerprint !== 'string' || !/^[0-9a-f]{64}$/.test(r.fingerprint) || r.actor !== 'gateway-operator' || !Number.isSafeInteger(r.at) ||
        !object(r.result) || r.result.accountId !== r.accountId || !['approved', 'suspended', 'revoked'].includes(r.result.status) || typeof r.result.blocked !== 'boolean') return fail();
      try { parseDriverAdmin({ operationId: r.operationId, accountId: r.accountId, action: r.action, reason: r.reason,
        ...(r.action === 'approve' ? { vehicle: (value.users as User[]).find(u => u.accountId === r.accountId)?.driver?.profile.vehicle } : {}) }); } catch { return fail(); }
      if (!(value.users as User[]).some(u => u.accountId === r.accountId && u.driver)) return fail();
      keys(r.result, ['accountId', 'status', 'blocked']);
    }
  }
  const users = value.users as User[]; const sessions = value.sessions as Session[];
  const natural = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (users.some(u => !natural(u.createdAt)) || sessions.some(s => !/^[0-9a-f-]{36}$/.test(s.id) ||
    !natural(s.accessExpiresAt) || !natural(s.refreshExpiresAt) || s.refreshExpiresAt < s.accessExpiresAt ||
    s.revokedAt !== undefined && !natural(s.revokedAt)) ||
    (value.challenges as Challenge[]).some(c => !natural(c.expiresAt) || !natural(c.attempts) || c.attempts > 5) ||
    (value.grants as Grant[]).some(g => !natural(g.expiresAt)) ||
    (value.attempts as Attempt[]).some(a => !natural(a.lastSentAt) || a.sent.some(t => !natural(t)))) return fail();
  const unique = <T>(items: T[], key: (item: T) => string) => new Set(items.map(key)).size === items.length;
  if (new Set(users.map(user => user.accountId)).size !== users.length ||
    !unique(users.filter(u => u.phoneHash), u => u.phoneHash!) ||
    !unique(users.filter(u => u.googleHash), u => u.googleHash!) ||
    new Set(sessions.map(session => session.id)).size !== sessions.length ||
    !unique(sessions, s => s.accessHash) || !unique(sessions, s => s.refreshHash) ||
    !unique(value.challenges as Challenge[], c => c.id) || !unique(value.grants as Grant[], g => g.tokenHash) ||
    !unique(value.attempts as Attempt[], a => a.phoneHash + a.ipHash) ||
    sessions.some(session => !users.some(user => user.accountId === session.accountId))) return fail();
  // Every current permission must be explained by the serialized audit, including
  // a separate security block; a plausible but inconsistent JSON fails closed.
  const permissions = new Map<string, { status: string; blocked: boolean }>();
  for (const r of (value.admin ?? []) as AdminReceipt[]) {
    const previous = permissions.get(r.accountId);
    if (!natural(r.at) || r.action !== 'approve' && !previous) return fail();
    const next = { status: previous?.status ?? 'approved', blocked: previous?.blocked ?? false };
    if (r.action === 'approve') next.status = 'approved';
    if (r.action === 'suspend') next.status = 'suspended';
    if (r.action === 'revoke') next.status = 'revoked';
    if (r.action === 'security_block') next.blocked = true;
    if (r.action === 'security_unblock') next.blocked = false;
    if (r.result.status !== next.status || r.result.blocked !== next.blocked) return fail();
    permissions.set(r.accountId, next);
  }
  for (const u of users) if (u.driver && (u.driver.profile.driver.name !== u.name ||
    permissions.get(u.accountId)?.status !== u.driver.status || permissions.get(u.accountId)?.blocked !== u.driver.blocked)) return fail();
  return value as unknown as State;
}

/** Product OTP/session authority. QA's file-backed createAuthConfig stays independent. */
export function createProductAuth(options: ProductAuthOptions) {
  if (options.secret.length < 32) throw new Error('invalid_product_auth_secret');
  const pilotAccountId = options.driverPilotAccountId;
  if (pilotAccountId !== undefined && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(pilotAccountId)) {
    throw new Error('invalid_driver_pilot_account');
  }
  if (!!options.google === !!options.provider) throw new Error('invalid_product_auth_provider');
  const now = options.now ?? Date.now; const path = join(options.runtimeDir, 'auth-v1.json');
  let state = empty(); let tail = Promise.resolve(); let failed = false; let maintenance = false;
  const healthy = () => { if (failed || maintenance) throw new ProductAuthError(503, 'product_authority_unavailable'); };
  const capabilities = (user: User): ('passenger' | 'driver')[] => user.driver?.status === 'approved' && !user.driver.blocked ? ['passenger', 'driver'] : ['passenger'];
  const digest = (value: string) => createHmac('sha256', options.secret).update(value).digest('hex');
  const validate = (raw: unknown) => {
    const value = validState(raw);
    // JSONB does not preserve key order. Rebuild only after strict validation,
    // in the historical order used by parseDriverAdmin for signed receipts.
    for (const user of value.users) {
      if (!user.driver) continue;
      const { name, plate, color } = user.driver.profile.vehicle;
      user.driver.profile.vehicle = { name, plate, color };
    }
    for (const r of value.admin ?? []) {
      const vehicle = r.action === 'approve' ? value.users.find(u => u.accountId === r.accountId)!.driver!.profile.vehicle : null;
      if (r.fingerprint !== digest(JSON.stringify([r.accountId, r.action, r.reason, vehicle]))) throw new Error('invalid_product_auth_store');
    }
    return value;
  };
  const run = async <T>(operation: () => Promise<T> | T): Promise<T> => {
    const previous = tail; let release!: () => void; tail = new Promise<void>(resolve => { release = resolve; }); await previous;
    try { healthy(); return await operation(); } finally { release(); }
  };
  async function save(next: State) {
    healthy();
    try { await mkdir(options.runtimeDir, { recursive: true, mode: 0o700 }); validate(next); await durableJson(path, next); state = next; }
    catch { failed = true; throw new ProductAuthError(503, 'product_auth_storage_unavailable'); }
  }
  const ready = (async () => {
    let raw: string;
    try { raw = await readFile(path, 'utf8'); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT' && !options.google?.reservedId) return; failed = true; throw new Error('invalid_product_auth_store'); }
    try {
      state = validate(JSON.parse(raw));
      if (options.google) {
        const reserved = options.google.reservedId;
        if ((reserved && !state.users.some(u => u.accountId === reserved && u.phoneHash)) ||
            state.users.some(u => !u.googleHash && u.accountId !== reserved)) throw new Error('unlinked_legacy_account');
      }
      if (state.version === 1) {
        await durableJson(join(options.runtimeDir, 'auth-v1.before-v2.' + randomUUID() + '.json'), state, true);
        await save({ ...state, version: 2, admin: [] });
      }
    } catch { failed = true; throw new Error('invalid_product_auth_store'); }
  })();
  const accessSession = (bearer: string | undefined): { session: Session; user: User } => {
    healthy();
    if (!bearer || !/^Bearer [A-Za-z0-9_-]{43}$/.test(bearer)) throw new ProductAuthError(401, 'unauthorized');
    const hash = tokenHash(bearer.slice(7)); const session = state.sessions.find(item => item.accessHash === hash && !item.revokedAt && item.accessExpiresAt > now());
    const user = session && state.users.find(item => item.accountId === session.accountId);
    if (!session || !user) throw new ProductAuthError(401, 'unauthorized');
    return { session, user };
  };
  const accountView = (user: User) => ({
    accountId: user.accountId, displayName: user.name, capabilities: capabilities(user),
    ...(user.googleHash ? { signInProvider: 'google' as const } : { signInProvider: 'phone' as const }),
  });
  const issue = async (next: State, user: User) => {
    const accessToken = token(); const refreshToken = token(); const created = now(); const id = randomUUID();
    next.sessions = next.sessions.filter(item => !item.revokedAt && item.refreshExpiresAt > created);
    next.sessions.push({ id, accountId: user.accountId, accessHash: tokenHash(accessToken), refreshHash: tokenHash(refreshToken),
      accessExpiresAt: created + 15 * 60_000, refreshExpiresAt: created + 30 * 24 * 60 * 60_000 });
    const active = next.sessions.filter(item => item.accountId === user.accountId && !item.revokedAt && item.refreshExpiresAt > created)
      .sort((a, b) => a.refreshExpiresAt - b.refreshExpiresAt);
    for (const old of active.slice(0, -5)) old.revokedAt = created;
    await save(next);
    return { accountId: user.accountId, displayName: user.name, capabilities: capabilities(user),
      accessToken, refreshToken, accessExpiresIn: 900 };
  };
  const config: AuthConfig = {
    get drivers() { return state.users.filter(u => !!u.driver).map(u => u.accountId); },
    isReady: () => !failed && !maintenance,
    principal: accountId => state.users.some(user => user.accountId === accountId) ? { accountId, role: 'passenger' } : undefined,
    hasIdentity: (id, role) => state.users.some(u => u.accountId === id && (role === 'passenger' || !!u.driver)),
    eligibleDriver: id => !failed && !maintenance && state.users.some(u => u.accountId === id && u.driver?.status === 'approved' && !u.driver.blocked),
    profile(id) { healthy(); const profile = state.users.find(u => u.accountId === id)?.driver?.profile;
      if (!profile) throw new ProductAuthError(403, 'forbidden'); return structuredClone(profile); },
    authorizeDriver(id, operation, active) {
      healthy(); const driver = state.users.find(u => u.accountId === id)?.driver;
      if (!driver || driver.blocked || driver.status !== 'approved' && !(active && ['state', 'trip'].includes(operation)) && operation !== 'receipt')
        throw new ProductAuthError(403, 'driver_not_authorized');
    },
    authenticate(header, context = 'passenger') {
      try { const { user } = accessSession(header);
        if (context === 'driver' && !user.driver) throw new ProductAuthError(403, 'driver_not_authorized');
        return { accountId: user.accountId, role: context }; }
      catch (error) {
        if (header && /^Bearer [A-Za-z0-9_-]{43}$/.test(header)) {
          const hash = tokenHash(header.slice(7)); const user = state.sessions.find(s => s.refreshHash === hash && !s.revokedAt && s.refreshExpiresAt > now());
          if (user) throw new ProductAuthError(401, 'access_token_required');
        }
        throw error;
      }
    },
  };
  return {
    ready, authConfig: config,
    sharingSession(header: string | undefined) {
      const {id,accountId} = accessSession(header).session;
      return {accountId, valid: () => !failed && !maintenance &&
        state.sessions.some(s => s.id === id && !s.revokedAt && s.refreshExpiresAt > now()) &&
        state.users.some(u => u.accountId === accountId && !u.driver?.blocked)};
    },
    operations() {
      healthy();
      const counts = {accounts:state.users.length, approved:0, suspended:0, revoked:0, blocked:0};
      for (const {driver} of state.users) {
        if (!driver) continue;
        if (driver.blocked) counts.blocked++;
        else counts[driver.status]++;
      }
      return counts;
    },
    // Invoked only through the active coordinator's exclusive administration section.
    pilotStatus() {
      healthy();
      if (!pilotAccountId) throw new ProductAuthError(503, 'pilot_not_configured');
      const user = state.users.find(u => u.accountId === pilotAccountId);
      if (!user) throw new ProductAuthError(404, 'account_not_found');
      return {
        status: user.driver?.status ?? 'passenger', blocked: user.driver?.blocked ?? false,
        vehicle: user.driver ? structuredClone(user.driver.profile.vehicle) : null,
        recent: (state.admin ?? []).filter(a => a.accountId === pilotAccountId).slice(-10).reverse()
          .map(({action,at}) => ({action,at})),
      };
    },
    async administer(input: unknown) {
      await ready; let command: ReturnType<typeof parseDriverAdmin>;
      try { command = parseDriverAdmin(input); } catch { throw new ProductAuthError(400, 'invalid_driver_admin_input'); }
      if (command.action === 'approve' && pilotAccountId !== undefined && command.accountId !== pilotAccountId) {
        throw new ProductAuthError(403, 'driver_pilot_account_only');
      }
      return run(async () => {
        const next = structuredClone(state); const encoded = digest(JSON.stringify([command.accountId, command.action, command.reason, command.vehicle ?? null]));
        const old = next.admin!.find(r => r.operationId === command.operationId);
        if (old) { if (old.fingerprint !== encoded) throw new ProductAuthError(409, 'admin_idempotency_conflict'); return structuredClone(old.result); }
        const user = next.users.find(u => u.accountId === command.accountId);
        if (!user) throw new ProductAuthError(404, 'account_not_found');
        if (command.action === 'approve') {
          // D1 creates an immutable profile: later vehicle editing needs versioned history in D2.
          if (user.driver && JSON.stringify(user.driver.profile.vehicle) !== JSON.stringify(command.vehicle)) throw new ProductAuthError(409, 'driver_profile_immutable');
          user.driver ??= { status: 'approved', blocked: false, profile: { driver: { name: user.name, rating: null, ratingCount: 0 }, vehicle: command.vehicle! } };
          user.driver.status = 'approved';
        } else {
          if (!user.driver) throw new ProductAuthError(409, 'driver_not_provisioned');
          if (command.action === 'security_block') user.driver.blocked = true;
          else if (command.action === 'security_unblock') user.driver.blocked = false;
          else user.driver.status = command.action === 'suspend' ? 'suspended' : 'revoked';
        }
        const result = { accountId: user.accountId, status: user.driver.status, blocked: user.driver.blocked };
        if (next.admin!.length >= 100_000) throw new ProductAuthError(503, 'admin_audit_full');
        next.admin!.push({ accountId: result.accountId, operationId: command.operationId, fingerprint: encoded, action: command.action,
          reason: command.reason, actor: 'gateway-operator', at: now(), result });
        await save(next); return structuredClone(result);
      });
    },
    async rollbackPassengerSchema() {
      await ready; return run(async () => {
        if (state.users.some(u => u.googleHash) || state.grants.some(g => g.googleHash)) throw new ProductAuthError(409, 'rollback_google_history_present');
        if (state.admin!.length || state.users.some(u => u.driver)) throw new ProductAuthError(409, 'rollback_driver_history_present');
        const next = structuredClone(state); delete next.admin; next.version = 1;
        // Archive the CURRENT v2 state, never restore an old session backup.
        await durableJson(join(options.runtimeDir, 'auth-rollback.' + randomUUID() + '.json'), { actor: 'gateway-operator', at: now(), state }, true);
        await save(next); maintenance = true; return { status: 'rollback_ready_restart_required' };
      });
    },
    async googleSignIn(input: unknown) {
      await ready;
      const google = options.google;
      if (!google) throw new ProductAuthError(404, 'provider_disabled');
      const body = fields(input, ['nonce', 'idToken']);
      const { subject, legacyId } = await google.verify(body.nonce, body.idToken);
      const googleHash = digest('google:' + subject);
      return run(async () => {
        const next = structuredClone(state);
        const existing = next.users.find(u => u.googleHash === googleHash);
        if (existing && legacyId && existing.accountId !== legacyId) throw new ProductAuthError(409, 'identity_conflict');
        const user = existing ?? (legacyId ? next.users.find(u => u.accountId === legacyId) : undefined);
        if (legacyId && (!user || user.googleHash && user.googleHash !== googleHash)) throw new ProductAuthError(409, 'identity_conflict');
        if (user) {
          user.googleHash = googleHash;
          return { status: 'authenticated' as const, session: await issue(next, user) };
        }
        const registrationToken = token();
        next.grants = next.grants.filter(g => g.expiresAt > now() && g.googleHash !== googleHash);
        if (next.grants.length >= 2000 || next.users.length >= 50_000) throw new ProductAuthError(503, 'google_busy');
        next.grants.push({ tokenHash: tokenHash(registrationToken), googleHash, expiresAt: now() + 600_000 });
        await save(next);
        return { status: 'registration_required' as const, registrationToken };
      });
    },
    async start(input: unknown, ip: string) {
      const provider = options.provider;
      if (!provider) throw new ProductAuthError(410, 'sms_disabled');
      await ready; const body = fields(input, ['phone']); const normalized = phone(body.phone); const phoneHash = digest(normalized); const ipHash = digest(ip.slice(0, 128));
      return run(async () => {
        const next = structuredClone(state); const current = now();
        next.attempts = next.attempts.filter(item => item.sent.some(at => at > current - 24 * 60 * 60_000));
        if (next.attempts.length >= 100_000) throw new ProductAuthError(503, 'otp_unavailable');
        let attempts = next.attempts.find(item => item.phoneHash === phoneHash && item.ipHash === ipHash);
        if (!attempts) { attempts = { phoneHash, ipHash, sent: [], lastSentAt: 0 }; next.attempts.push(attempts); }
        const phoneSends = next.attempts.filter(item => item.phoneHash === phoneHash)
          .reduce((sum, item) => sum + item.sent.filter(at => at > current - 60 * 60_000).length, 0);
        if (attempts.lastSentAt > current - 60_000 || phoneSends >= 5)
          throw new ProductAuthError(429, 'otp_rate_limited');
        attempts.sent.push(current); attempts.lastSentAt = current; await save(next);
        let verificationSid: string;
        try { verificationSid = await provider.start(normalized); }
        catch { throw new ProductAuthError(503, 'otp_unavailable'); }
        const challengeId = randomUUID(); const stateWithChallenge = structuredClone(state);
        stateWithChallenge.challenges = stateWithChallenge.challenges.filter(item => item.expiresAt > current).slice(-499);
        stateWithChallenge.challenges.push({ id: challengeId, phoneHash, verificationSid, expiresAt: current + 10 * 60_000, attempts: 0, ipHash });
        await save(stateWithChallenge);
        return { challengeId, expiresIn: 600, message: 'Si el número puede recibir SMS, enviaremos un código.' };
      });
    },
    async verify(input: unknown) {
      const provider = options.provider;
      if (!provider) throw new ProductAuthError(410, 'sms_disabled');
      await ready; const body = fields(input, ['challengeId', 'code']);
      if (typeof body.challengeId !== 'string' || !/^[0-9a-f-]{36}$/.test(body.challengeId) || typeof body.code !== 'string' || !/^\d{4,10}$/.test(body.code))
        throw new ProductAuthError(400, 'invalid_auth_input');
      return run(async () => {
        const next = structuredClone(state); const challenge = next.challenges.find(item => item.id === body.challengeId && item.expiresAt > now());
        if (!challenge || challenge.attempts >= 5) throw new ProductAuthError(400, 'invalid_or_expired_code');
        challenge.attempts++; await save(next);
        let approved = false;
        try { approved = await provider.verify(challenge.verificationSid, body.code as string); } catch { throw new ProductAuthError(503, 'otp_unavailable'); }
        if (!approved) throw new ProductAuthError(400, 'invalid_or_expired_code');
        const completed = structuredClone(state); completed.challenges = completed.challenges.filter(item => item.id !== body.challengeId);
        const user = completed.users.find(item => item.phoneHash === challenge.phoneHash);
        if (user) return { status: 'authenticated' as const, session: await issue(completed, user) };
        const registrationToken = token(); completed.grants = completed.grants.filter(item => item.expiresAt > now());
        completed.grants.push({ tokenHash: tokenHash(registrationToken), phoneHash: challenge.phoneHash, expiresAt: now() + 10 * 60_000 });
        completed.grants = completed.grants.slice(-2_000);
        await save(completed); return { status: 'registration_required' as const, registrationToken };
      });
    },
    async register(input: unknown) {
      await ready; const body = fields(input, ['registrationToken', 'name']);
      if (typeof body.registrationToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(body.registrationToken) || typeof body.name !== 'string')
        throw new ProductAuthError(400, 'invalid_auth_input');
      const displayName = body.name.trim().replace(/\s+/g, ' ');
      if (displayName.length < 2 || displayName.length > 100 || /[\u0000-\u001f<>]/.test(displayName)) throw new ProductAuthError(400, 'invalid_name');
      return run(async () => {
        const next = structuredClone(state); const hash = tokenHash(body.registrationToken as string);
        const grant = next.grants.find(item => item.tokenHash === hash && item.expiresAt > now());
        if (!grant || !!grant.googleHash !== !!options.google) throw new ProductAuthError(401, 'registration_expired');
        if (next.users.some(user => grant.googleHash ? user.googleHash === grant.googleHash : user.phoneHash === grant.phoneHash)) throw new ProductAuthError(409, 'account_exists');
        if (next.users.length >= 50_000) throw new ProductAuthError(503, 'registration_unavailable');
        next.grants = next.grants.filter(item => item.tokenHash !== hash);
        const identity = grant.googleHash ? { googleHash: grant.googleHash } : { phoneHash: grant.phoneHash };
        const user: User = { accountId: randomUUID(), ...identity, name: displayName, createdAt: now(), capabilities: ['passenger'] };
        next.users.push(user);
        return { status: 'authenticated' as const, session: await issue(next, user) };
      });
    },
    async refresh(input: unknown) {
      await ready; const body = fields(input, ['refreshToken']);
      if (typeof body.refreshToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(body.refreshToken)) throw new ProductAuthError(401, 'unauthorized');
      return run(async () => {
        const next = structuredClone(state); const hash = tokenHash(body.refreshToken as string);
        const existing = next.sessions.find(item => item.refreshHash === hash && !item.revokedAt && item.refreshExpiresAt > now());
        const user = existing && next.users.find(item => item.accountId === existing.accountId);
        if (!existing || !user) throw new ProductAuthError(401, 'unauthorized');
        existing.revokedAt = now(); return { status: 'authenticated' as const, session: await issue(next, user) };
      });
    },
    async logout(header: string | undefined) {
      await ready; const { session } = accessSession(header);
      await run(async () => { const next = structuredClone(state); const item = next.sessions.find(value => value.id === session.id);
        if (item && !item.revokedAt) { item.revokedAt = now(); await save(next); } });
      return { status: 'logged_out' as const };
    },
    async me(header: string | undefined) {
      await ready; const { user } = accessSession(header);
      return accountView(user);
    },
    async updateDisplayName(header: string | undefined, input: unknown) {
      await ready;
      const body = fields(input, ['name']);
      const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
      if (name.length < 2 || name.length > 100 || /[\u0000-\u001f<>]/.test(name))
        throw new ProductAuthError(400, 'invalid_name');
      return run(async () => {
        const { user } = accessSession(header);
        if (user.name === name) return accountView(user);
        const next = structuredClone(state);
        const updated = next.users.find(item => item.accountId === user.accountId)!;
        updated.name = name;
        if (updated.driver) {
          const profile = updated.driver.profile;
          updated.driver = { ...updated.driver, profile: { ...profile, driver: { ...profile.driver, name } } };
        }
        await save(next);
        return accountView(updated);
      });
    },
    async requestVehicleCorrection(header: string | undefined, input: unknown) {
      await ready;
      const body = fields(input, ['details']);
      const details = typeof body.details === 'string' ? body.details.trim().replace(/\s+/g, ' ') : '';
      if (details.length < 5 || details.length > 500 || /[\u0000-\u001f<>]/.test(details))
        throw new ProductAuthError(400, 'invalid_vehicle_correction');
      return run(async () => {
        const { user } = accessSession(header);
        if (!capabilities(user).includes('driver')) throw new ProductAuthError(403, 'driver_not_authorized');
        const queue = join(options.runtimeDir, 'vehicle-corrections');
        const filename = join(queue, user.accountId + '.json');
        await mkdir(queue, { recursive: true, mode: 0o700 });
        const current = await readFile(filename, 'utf8').then(raw => JSON.parse(raw) as { id: string; details: string; createdAt: number; status?: unknown },
          error => { if (error.code !== 'ENOENT') throw error; return undefined; });
        if (current?.details === details) return { id: current.id, status: isSupportStatus(current.status) ? current.status : 'open' };
        if (current && now() - current.createdAt < 60_000) throw new ProductAuthError(429, 'vehicle_correction_recent');
        const id = randomUUID();
        await durableJson(filename, { id, accountId: user.accountId, details, createdAt: now(), status: 'open' });
        return { id, status: 'open' as const };
      });
    },
    async latestVehicleCorrection(header: string | undefined) {
      await ready;
      const { user } = accessSession(header);
      if (!capabilities(user).includes('driver')) throw new ProductAuthError(403, 'driver_not_authorized');
      const filename = join(options.runtimeDir, 'vehicle-corrections', user.accountId + '.json');
      return readFile(filename, 'utf8').then(raw => {
        const value = JSON.parse(raw) as { id: string; status?: unknown };
        return { id: value.id, status: isSupportStatus(value.status) ? value.status : 'open' };
      },
        error => { if (error.code !== 'ENOENT') throw error; return { id: null }; });
    },
    async reviewVehicleCorrection(input: unknown) {
      await ready;
      const body = fields(input, ['id', 'accountId', 'status', 'expectedStatus']);
      const { accountId, id, status, expectedStatus } = body;
      if (typeof accountId !== 'string' || !/^[a-f0-9-]{36}$/.test(accountId) ||
          typeof id !== 'string' || !isSupportStatus(status) || !isSupportStatus(expectedStatus))
        throw new ProductAuthError(400, 'invalid_support_review');
      return run(async () => {
        const filename = join(options.runtimeDir, 'vehicle-corrections', accountId + '.json');
        const raw = await readFile(filename, 'utf8').catch(error => {
          if (error.code === 'ENOENT') throw new ProductAuthError(404, 'support_report_not_found');
          throw error;
        });
        const request = JSON.parse(raw) as { id: string; status?: unknown };
        if (request.id !== id) throw new ProductAuthError(404, 'support_report_not_found');
        const current = isSupportStatus(request.status) ? request.status : 'open';
        if (current === status) return { id, status };
        if (current !== expectedStatus) throw new ProductAuthError(409, 'support_status_changed');
        await durableJson(filename, { ...request, status, updatedAt: now() });
        return { id, status };
      });
    },
    async driverVehiclePhoto(header: string | undefined) {
      await ready;
      const { user } = accessSession(header);
      if (!capabilities(user).includes('driver')) throw new ProductAuthError(403, 'driver_not_authorized');
      const plate = user.driver!.profile.vehicle.plate.toUpperCase().replace(/[\s-]/g, '');
      if (!/^[A-Z0-9]{3,12}$/.test(plate)) return { jpeg: null };
      const directory = join(options.runtimeDir, 'vehicle-photos', user.accountId);
      const filename = join(directory, plate + '.jpg');
      const readPhoto = (path: string | URL) => readFile(path).catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return null;
      });
      let photo = await readPhoto(filename);
      if (!photo && user.accountId === options.driverPilotAccountId) {
        // A private deploy may seed the verified pilot photo once. The volume wins on later deploys.
        const seed = await readPhoto(new URL('./private-media/' + plate + '.jpg', import.meta.url));
        if (seed && seed.length <= 384_000 && seed[0] === 0xff && seed[1] === 0xd8) {
          await mkdir(directory, { recursive: true, mode: 0o700 });
          await writeFile(filename, seed, { flag: 'wx', mode: 0o600 }).catch(error => {
            if (error.code !== 'EEXIST') throw error;
          });
          photo = await readPhoto(filename);
        }
      }
      return { jpeg: photo && photo.length <= 384_000 && photo[0] === 0xff && photo[1] === 0xd8 ? photo.toString('base64') : null };
    },
    async handle(request: IncomingMessage, path: string, read: () => Promise<unknown>, reply: (status: number, body: unknown) => void) {
      await ready;
      if (options.google && request.method === 'POST' && path === '/v1/auth/google/start') {
        healthy(); fields(await read(), []); reply(200, options.google.start()); return true;
      }
      if (options.google && request.method === 'POST' && path === '/v1/auth/google/verify') {
        reply(200, await this.googleSignIn(await read())); return true;
      }
      if (request.method === 'POST' && path === '/v1/auth/otp/start') { reply(202, await this.start(await read(), request.socket.remoteAddress ?? 'unknown')); return true; }
      if (request.method === 'POST' && path === '/v1/auth/otp/verify') { reply(200, await this.verify(await read())); return true; }
      if (request.method === 'POST' && path === '/v1/auth/register') { reply(201, await this.register(await read())); return true; }
      if (request.method === 'POST' && path === '/v1/auth/refresh') { reply(200, await this.refresh(await read())); return true; }
      if (request.method === 'POST' && path === '/v1/auth/logout') { reply(200, await this.logout(request.headers.authorization)); return true; }
      if (request.method === 'POST' && path === '/v1/auth/profile/name') {
        reply(200, await this.updateDisplayName(request.headers.authorization, await read())); return true;
      }
      if (request.method === 'POST' && path === '/v1/auth/vehicle/correction') {
        reply(200, await this.requestVehicleCorrection(request.headers.authorization, await read())); return true;
      }
      if (request.method === 'GET' && path === '/v1/auth/vehicle/correction') {
        reply(200, await this.latestVehicleCorrection(request.headers.authorization)); return true;
      }
      if (request.method === 'GET' && path === '/v1/auth/vehicle/photo') {
        reply(200, await this.driverVehiclePhoto(request.headers.authorization)); return true;
      }
      if (request.method === 'GET' && path === '/v1/auth/me') { reply(200, await this.me(request.headers.authorization)); return true; }
      return false;
    },
  };
}

export function createTwilioVerifyProvider(options: { accountSid: string; serviceSid: string; authToken: string; fetcher?: typeof fetch }): OtpProvider {
  if (!/^AC[0-9a-fA-F]{32}$/.test(options.accountSid) || !/^VA[0-9a-fA-F]{32}$/.test(options.serviceSid) || options.authToken.length < 16)
    throw new Error('invalid_twilio_verify_config');
  const fetcher = options.fetcher ?? fetch; const base = `https://verify.twilio.com/v2/Services/${options.serviceSid}`;
  const authorization = `Basic ${Buffer.from(`${options.accountSid}:${options.authToken}`).toString('base64')}`;
  async function post(path: string, form: Record<string, string>) {
    const response = await fetcher(`${base}/${path}`, { method: 'POST', headers: { Authorization: authorization, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form), signal: AbortSignal.timeout(8_000) });
    if (!response.ok) throw new Error('twilio_verify_unavailable');
    return await response.json() as { sid?: unknown; status?: unknown };
  }
  return {
    async start(to) { const value = await post('Verifications', { To: to, Channel: 'sms' });
      if (typeof value.sid !== 'string' || !/^VE[0-9a-fA-F]{32}$/.test(value.sid)) throw new Error('twilio_invalid_response'); return value.sid; },
    async verify(verificationSid, code) { const value = await post('VerificationCheck', { VerificationSid: verificationSid, Code: code }); return value.status === 'approved'; },
  };
}
