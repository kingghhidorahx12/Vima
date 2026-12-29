import type { PassengerGateway, RideQuote } from '../../features/passenger/model.ts';
import type { GeospatialClient } from './client.ts';
import { createPlaceSearch } from './search.ts';
import { geospatialClientConfig } from './config.ts';
import type { PersonalPlacesRepository, SavedPlace } from './personalPlaces.ts';
import { createPlaceMediaResolver } from './placeMedia.ts';
import type { MatchingClient } from '../matching/client.ts';
import { GeospatialError } from './contracts.ts';
import { approvedLocalPlaces } from './localPlaces.ts';
import type { QuoteResponse } from '../pricing/contracts.ts';

const toPlace = (place: SavedPlace) => ({ ...place, id: place.canonicalId });

/** Quotes and requests share Vima authority; capability is obtained from the authenticated backend. */
export function createPassengerLiveGateway(client: GeospatialClient, locate: PassengerGateway['locate'],
  personal?: PersonalPlacesRepository, installationId?: () => Promise<string>, mediaBaseUrl?: string,
  live?: { matching: MatchingClient; accountId: string; available: boolean; compareRoutes?: boolean }): PassengerGateway {
  const search = createPlaceSearch(client, geospatialClientConfig.debounceMs);
  const unavailable = async (): Promise<never> => { throw new Error('Servicio no disponible'); };
  return {
    scope: `vima-geospatial-live${live ? `:${live.accountId}` : ''}`, source: 'server', routeComparison: !!live?.compareRoutes, locate,
    resolvePlaceMedia: mediaBaseUrl ? createPlaceMediaResolver(mediaBaseUrl) : undefined,
    paymentReady: true, tripRequestAvailable: live?.available === true,
    recentPlaces: async () => (await personal?.recents() ?? []).map(toPlace),
    favoritePlaces: async () => (await personal?.favorites() ?? []).map(toPlace),
    saveFavorite: personal ? (place,replaceId) => personal.saveFavorite(place,replaceId) : undefined,
    removeFavorite: personal ? id => personal.removeFavorite(id) : undefined,
    recordConfirmedDestination: personal ? place => personal.recordConfirmedDestination(place) : undefined,
    savedSlots: personal ? async () => {
      const slots = await personal.slots();
      return { home: slots.home ? toPlace(slots.home) : null, work: slots.work ? toPlace(slots.work) : null };
    } : undefined,
    saveSavedSlot: personal ? (slot, place) => personal.saveSlot(slot, place) : undefined,
    removeSavedSlot: personal ? slot => personal.removeSlot(slot) : undefined,
    suggestPlaces: search.suggest, searchPlaces: search.search, followPlaceAction: search.followUp,
    async resolvePlace(id, signal) {
      if (signal?.aborted) throw new GeospatialError('cancelled');
      // Discovery/saved suggestions need not belong to a provider session.
      // Only an exact, verified catalog ID may bypass provider Details.
      const local = approvedLocalPlaces.find(place => place.status === 'verified' && place.id === id);
      if (!local) return search.resolve(id, signal);
      search.close();
      return local;
    },
    closePlaces: search.close,
    reversePlace: client.reverseGeocode,
    contributePlace: async (input, key, signal) => (await client.contributePlace(input, key, signal)).place,
    discoverPlaces: client.discovery,
    sendPlaceSignal: installationId ? async (type, place) => {
      const canonicalPlaceId = place.canonicalId ?? place.id;
      if (!place.regionId || !/^(vima-local:|tomtom:)/.test(canonicalPlaceId)) return;
      const eventId = `signal-${Date.now()}-${Math.floor(Math.random() * 0x1_0000_0000).toString(16)}`;
      await client.signalPlace({ eventId, type, canonicalPlaceId, regionId: place.regionId,
        occurredAt: Date.now(), installationId: await installationId() });
    } : undefined,
    async findPlaces(query, signal) {
      const result = await client.geocode(query, signal);
      return result ? [result] : [];
    },
    async quote(draft, signal, operationId) {
      if (!operationId) throw new Error('quote_operation_required');
      const response = await client.quote({ ...draft, operationId }, signal, live?.compareRoutes);
      const locations = (value: typeof draft) => JSON.stringify([...(value.referenceOrigin ? [value.referenceOrigin] : []), value.origin, ...value.stops, value.destination].map(place => [place.id, place.coordinate]));
      const expected = locations(draft);
      const toQuote = (pricing: QuoteResponse): RideQuote => {
        const snapshot = pricing.status === 'priced' ? pricing.quote : pricing.routePreview;
        if (locations(snapshot) !== expected) throw new GeospatialError('route_unavailable');
        const route = snapshot.route;
        return { ...draft, id: snapshot.id, pricing, route: route.geometry, paymentMethod: 'Efectivo',
          durationMinutes: Math.ceil((route.trafficDurationSeconds ?? route.durationSeconds) / 60),
          distanceKm: Math.round(route.distanceMeters / 100) / 10 };
      };
      if (response.status !== 'priced') return toQuote(response);
      const primary = toQuote({ status: 'priced', quote: response.quote });
      const alternatives = response.alternatives?.map(quote => toQuote({ status: 'priced', quote }));
      return alternatives?.length ? { ...primary, alternatives } : primary;
    },
    request: live?.available ? (quote, id, context) => live.matching.request(quote.id, id, context) : unavailable,
    activeRequest: live?.available ? live.matching.activeRequest : undefined,
    fetch: live?.matching.fetch ?? unavailable, execute: live?.matching.execute ?? unavailable,
    getConnection: live?.matching.getConnection ?? (() => 'online'),
    subscribeConnection: live?.matching.subscribeConnection ?? (() => () => {}), subscribeTrip: live?.matching.subscribeTrip ?? (() => () => {}),
  };
}
