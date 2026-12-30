import { createHash, randomBytes } from 'node:crypto';
import { MatchingError } from './matching/auth.ts';
import { allowFields } from './validation.ts';

type Grant = {
  owner: string; requestId: string; assignmentId: string;
  expires: number; sessionValid: () => boolean;
};
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

// Only live in the active writer. An old backup or restart must never restore access.
export function tripSharing(now: () => number) {
  const grants = new Map<string, Grant>();
  function cleanup() {
    for (const [key, grant] of grants) {
      if (grant.expires <= now() || !grant.sessionValid()) grants.delete(key);
    }
  }
  return {
    cleanup,
    change(input: unknown, owner: string, sessionValid: () => boolean,
      observe: (id: string, assignment: string) => boolean) {
      const { action, requestId, assignmentId } = allowFields(input, ['requestId','assignmentId','action']);
      if (typeof requestId !== 'string' || typeof assignmentId !== 'string' ||
          (action !== 'start' && action !== 'stop')) throw new MatchingError(400,'invalid_matching_input');
      cleanup();
      if (!sessionValid()) throw new MatchingError(401,'unauthorized');
      if (!observe(requestId,assignmentId)) throw new MatchingError(409,'sharing_unavailable');
      for (const [key, grant] of grants) if (grant.owner === owner) grants.delete(key);
      if (action === 'stop') return { active:false };
      const token = randomBytes(32).toString('base64url');
      grants.set(digest(token), { owner, requestId, assignmentId, expires:now()+900_000, sessionValid });
      return { active:true, token };
    },
    read(input: unknown, observe: (owner: string, id: string, assignment: string) =>
      {coordinate: readonly number[]; capturedAt?: number} | undefined) {
      const {token} = allowFields(input,['token']);
      if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return;
      const key = digest(token);
      const grant = grants.get(key);
      if (!grant) return;
      const remaining = grant.expires - now();
      const sample = remaining > 0 && grant.sessionValid()
        ? observe(grant.owner, grant.requestId, grant.assignmentId) : undefined;
      if (!sample) { grants.delete(key); return; }
      const age = sample.capturedAt === undefined ? undefined : now() - sample.capturedAt;
      return {
        remaining,
        ...(age !== undefined && age >= 0 && age <= 30_000 ? {
          age, point:sample.coordinate.map(n=>Number(n.toFixed(3))),
        } : {}),
      };
    },
  };
}
