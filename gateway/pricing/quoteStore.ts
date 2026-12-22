import { PricingError, type QuoteResponse } from './contracts.ts';

export function freezeSnapshot<T>(value: T): T {
  if (value && typeof value === 'object') { Object.values(value).forEach(freezeSnapshot); Object.freeze(value); }
  return value;
}
const snapshot = (value: QuoteResponse) => value.status === 'priced' ? value.quote : value.routePreview;
function pricedChoices(value: QuoteResponse) {
  if (value.status !== 'priced' || !value.alternatives?.length) return [value];
  return [value.quote, ...value.alternatives].map(quote => ({ status: 'priced' as const, quote }));
}
export function createQuoteStore(now = Date.now, maximum = 500) {
  const operations = new Map<string, { fingerprint: string; promise: Promise<QuoteResponse>; value?: QuoteResponse }>();
  const quotes = new Map<string, QuoteResponse>();
  const owners = new Map<string, string>();
  const cleanup = () => {
    for (const [id, entry] of operations) if (entry.value && snapshot(entry.value).expiresAt <= now()) {
      operations.delete(id);
      for (const choice of pricedChoices(entry.value)) { quotes.delete(snapshot(choice).id); owners.delete(snapshot(choice).id); }
    }
  };
  return {
    cleanup,
    lookup(id: string) { cleanup(); return quotes.get(id); },
    lookupOwned(id: string, owner: string) { cleanup(); return owners.get(id) === owner ? quotes.get(id) : undefined; },
    async getOrCreate(operationId: string, fingerprint: string, create: () => Promise<QuoteResponse>, owner?: string) {
      cleanup();
      const key = JSON.stringify([owner ?? null, operationId]);
      const existing = operations.get(key);
      if (existing) {
        if (existing.fingerprint !== fingerprint) throw new PricingError('idempotency_conflict');
        return existing.promise;
      }
      if (operations.size >= maximum) throw new PricingError('quote_capacity');
      const entry: { fingerprint: string; promise: Promise<QuoteResponse>; value?: QuoteResponse } = {
        fingerprint, promise: Promise.resolve().then(create).then(result => {
          const value = freezeSnapshot(structuredClone(result)); entry.value = value;
          for (const choice of pricedChoices(value)) {
            const { id } = snapshot(choice);
            quotes.set(id, freezeSnapshot(choice)); if (owner) owners.set(id, owner);
          }
          return value;
        }).catch(error => { operations.delete(key); throw error; }),
      };
      operations.set(key, entry); return entry.promise;
    },
    get size() { cleanup(); return operations.size; },
  };
}
