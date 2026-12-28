import { samePickup, withinPickupArea } from '../../src/services/geospatial/pickup.ts';
import { randomUUID } from 'node:crypto';
import { allowFields, coordinate, query } from '../validation.ts';
import { GeospatialError, type ResolvedPlace, type RouteResult } from '../../src/services/geospatial/contracts.ts';
import { verifiedDestinationAccess, type TomTomAdapter, type UpstreamContext } from '../tomtom.ts';
import type { GatewayConfig } from '../config.ts';
import type { PricingConfiguration } from './config.ts';
import { selectPricing } from './selector.ts';
import { priceTrip } from './engine.ts';
import { freezeSnapshot, createQuoteStore } from './quoteStore.ts';
import type { AuthoritativeRideQuote, QuoteResponse, QuoteDraft } from './contracts.ts';

export function createQuoteService(adapter: TomTomAdapter, gateway: GatewayConfig, pricing: PricingConfiguration, now = Date.now) {
  const store = createQuoteStore(now);
  // A service instance prices every quote against this exact immutable configuration.
  pricing = freezeSnapshot(structuredClone(pricing));
  function place(raw: unknown): ResolvedPlace {
    const p = allowFields(raw, ['id', 'name', 'address', 'coordinate']);
    return { id: query(p.id, gateway), name: query(p.name, gateway),
      address: p.address === '' ? '' : query(p.address, gateway), coordinate: coordinate(p.coordinate) };
  }
  return { store, pricingBasis: pricing.status === 'ready' ? pricing.config : undefined, async quote(input: unknown, context: UpstreamContext, owner?: string, includeOptions = false): Promise<QuoteResponse> {
    const b = allowFields(input, ['operationId', 'origin', 'referenceOrigin', 'destination', 'stops']);
    if (typeof b.operationId !== 'string' || !/^[A-Za-z0-9._:-]{16,128}$/.test(b.operationId) ||
      !Array.isArray(b.stops) || b.stops.length > gateway.maxStops) throw new GeospatialError('invalid_result');
    const draft: QuoteDraft = { origin: place(b.origin), destination: place(b.destination), stops: b.stops.map(place) };
    if (b.referenceOrigin !== undefined) {
      const ref = place(b.referenceOrigin);
      if (!withinPickupArea(ref.coordinate, draft.origin.coordinate)) throw new GeospatialError('invalid_result');
      if (!samePickup(ref.coordinate, draft.origin.coordinate)) draft.referenceOrigin = ref;
    }
    const points = [draft.origin.coordinate, ...draft.stops.map(p => p.coordinate), draft.destination.coordinate];
    let selection: ReturnType<typeof selectPricing> | undefined;
    if (pricing.status === 'ready') { try { if (draft.referenceOrigin) selectPricing(pricing.config, [draft.referenceOrigin.coordinate, draft.referenceOrigin.coordinate]); selection = selectPricing(pricing.config, points); } catch { /* Route preview still available. */ } }
    const fingerprint = JSON.stringify(includeOptions ? [draft, 'route-options'] : draft);
    return store.getOrCreate(b.operationId, fingerprint, async () => {
      let routes: RouteResult[];
      const entryPoints = draft.stops.length ? undefined : verifiedDestinationAccess(draft.destination);
      const input = { origin: draft.origin.coordinate, destination: draft.destination.coordinate,
        stops: draft.stops.map(p => p.coordinate), ...(entryPoints ? { destinationEntryPoints: entryPoints } : {}) };
      try { routes = includeOptions && selection ? await adapter.routeOptions(input, context) : [await adapter.route(input, context)]; }
      catch { throw new GeospatialError('route_unavailable'); }
      const [route, ...alternatives] = routes;
      if (!route) throw new GeospatialError('route_unavailable');
      const createdAt = now(); const expiresAt = createdAt + (pricing.status === 'ready' ? pricing.config.quoteTtlSeconds : 300) * 1000;
      if (!Number.isSafeInteger(expiresAt)) throw new GeospatialError('invalid_result');
      const routePreview = { ...draft, id: randomUUID(), createdAt, expiresAt, route };
      if (pricing.status !== 'ready') return { status: 'unpriced', reason: pricing.status, routePreview };
      if (!selection) return { status: 'unpriced', reason: 'pricing_unavailable', routePreview };
      const { config } = pricing;
      const priceRoute = (option: typeof routePreview): AuthoritativeRideQuote => {
        const priced = priceTrip({ config, profile: selection.profile, routeMetrics: option.route, adjustments: selection.override });
        return { ...option, ...priced, configVersion: config.version,
          profile: selection.profile, ...(selection.override ? { overrideId: selection.override.id } : {}),
          distanceMeters: option.route.distanceMeters };
      };
      try {
        const quote = priceRoute(routePreview);
        const otherQuotes = alternatives.flatMap(route => {
          try { return [priceRoute({ ...routePreview, route, id: randomUUID() })]; } catch { return []; }
        });
        return { status: 'priced', quote, ...(otherQuotes.length ? { alternatives: otherQuotes } : {}) };
      } catch { return { status: 'unpriced', reason: 'pricing_unavailable', routePreview }; }
    }, owner);
  } };
}
