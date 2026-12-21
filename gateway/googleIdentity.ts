import { randomBytes } from 'node:crypto';
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';

export class GoogleAccessError extends Error {
  readonly status: number;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
  }
}

type Settings = {
  clientId: string;
  androidClientId: string;
  link?: { accountId: string; email: string };
};

const clientPattern = /^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/;
const invalid = () => new GoogleAccessError(401, 'invalid_google_identity');

// A challenge lives for a single account picker on the single Gateway replica.
// A restart invalidates outstanding challenges, never the user's Vima session.
export function createGoogleIdentity(settings: Settings, keys: JWTVerifyGetKey = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs'), { timeoutDuration: 5000, cooldownDuration: 30000 }
), now = Date.now) {
  const { clientId, androidClientId, link } = settings;
  if (!clientPattern.test(clientId) || !clientPattern.test(androidClientId) || clientId === androidClientId ||
      (link && (!/^[0-9a-f-]{36}$/.test(link.accountId) || !/^[a-z0-9.]+@gmail\.com$/.test(link.email)))) {
    throw new Error('invalid_google_auth_config');
  }
  const pending = new Map<string, number>();
  const lifetime = 180_000;
  return {
    reservedId: link?.accountId,
    start() {
      const time = now();
      for (const [key, expires] of pending) if (expires <= time) pending.delete(key);
      if (pending.size >= 1000) throw new GoogleAccessError(429, 'google_busy');
      const nonce = randomBytes(32).toString('base64url');
      pending.set(nonce, time + lifetime);
      return { clientId, nonce };
    },
    async verify(nonce: unknown, idToken: unknown) {
      if (typeof nonce !== 'string' || typeof idToken !== 'string' || !idToken || idToken.length > 8192) throw invalid();
      const expires = pending.get(nonce);
      pending.delete(nonce);
      if (!expires || expires <= now()) throw invalid();
      try {
        const { payload } = await jwtVerify(idToken, keys, {
          algorithms: ['RS256'], issuer: ['https://accounts.google.com', 'accounts.google.com'],
          audience: clientId, requiredClaims: ['sub', 'nonce', 'iat', 'exp'],
          maxTokenAge: '3 minutes', clockTolerance: 5, currentDate: new Date(now()),
        });
        if (payload.aud !== clientId || payload.nonce !== nonce || expires <= now() ||
            (payload.azp !== undefined && payload.azp !== androidClientId && payload.azp !== clientId) ||
            typeof payload.sub !== 'string' || !/^[\x21-\x7e]{1,255}$/.test(payload.sub)) throw invalid();
        // Only the explicitly reserved, Google-verified Gmail can bind the old
        // phone account. All subsequent logins use the immutable subject.
        const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
        const reserved = link && email === link.email;
        if (reserved && payload.email_verified !== true) throw invalid();
        return { subject: payload.sub, legacyId: reserved ? link.accountId : undefined };
      } catch (error) {
        if (error instanceof GoogleAccessError) throw error;
        if (error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout) &&
            !(error instanceof errors.JWKSInvalid) && error.code !== 'ERR_JOSE_GENERIC') throw invalid();
        throw new GoogleAccessError(503, 'google_unavailable');
      }
    },
  };
}

export type GoogleIdentity = ReturnType<typeof createGoogleIdentity>;

export function googleFromEnv(env: NodeJS.ProcessEnv) {
  const accountId = env.VIMA_GOOGLE_LINK_ACCOUNT_ID;
  const email = env.VIMA_GOOGLE_LINK_EMAIL?.trim().toLowerCase();
  return createGoogleIdentity({
    clientId: env.VIMA_GOOGLE_WEB_CLIENT_ID ?? '',
    androidClientId: env.VIMA_GOOGLE_ANDROID_CLIENT_ID ?? '',
    link: accountId || email ? { accountId: accountId ?? '', email: email ?? '' } : undefined,
  });
}
