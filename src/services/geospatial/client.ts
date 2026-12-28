import { ApiError, type ApiClient, type ApiRequest } from '../api/client.ts';
import { normalizeCoordinate, type Coordinate } from '../../map/models.ts';
import { GeospatialError, type GeospatialErrorCode, type PlacesSession, type RouteRequest } from './contracts.ts';
import { decodeContribution, decodeDiscovery, decodeOptionalPlace, decodePlace, decodeRoute, decodeSession,
  decodeSignalAck, decodeSuggestions } from './normalize.ts';
import { decodeQuoteResponse } from '../pricing/normalize.ts';
import type { QuoteRequest } from '../pricing/contracts.ts';

/** Dormant until a Vima HTTPS backend is supplied. Provider credentials never enter the app. */
export function createGeospatialClient(api: ApiClient, timeoutMs: number) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error('A positive backend timeout is required');
  async function request<T>(input: ApiRequest<T>, unavailable: GeospatialErrorCode): Promise<T> {
    const controller = new AbortController();
    let timedOut = false;
    let rejectAbort: (error: GeospatialError) => void = () => {};
    const interrupted = new Promise<never>((_, reject) => { rejectAbort = reject; });
    const abort = () => { controller.abort(); rejectAbort(new GeospatialError('cancelled')); };
    const timer = setTimeout(() => {
      timedOut = true; controller.abort(); rejectAbort(new GeospatialError('timeout'));
    }, timeoutMs);
    input.signal?.addEventListener('abort', abort, { once: true });
    try {
      if (input.signal?.aborted) throw new GeospatialError('cancelled');
      return await Promise.race([api.request({ ...input, timeoutMs, signal: controller.signal }), interrupted]);
    } catch (error) {
      if (timedOut) throw new GeospatialError('timeout');
      if (input.signal?.aborted) throw new GeospatialError('cancelled');
      if (error instanceof GeospatialError) throw error;
      if (error instanceof ApiError) {
        const codes: readonly string[] = ['map_unavailable', 'search_unavailable', 'geocoding_unavailable', 'route_unavailable',
          'no_result', 'timeout', 'invalid_result', 'network_recoverable', 'cancelled'];
        if (error.code && codes.includes(error.code)) throw new GeospatialError(error.code as GeospatialErrorCode);
        if (error.status === 404) throw new GeospatialError('no_result');
        if (error.status === 408 || error.status === 504) throw new GeospatialError('timeout');
        throw new GeospatialError(unavailable);
      }
      if (error instanceof TypeError) throw new GeospatialError('network_recoverable');
      throw new GeospatialError(unavailable);
    } finally { clearTimeout(timer); input.signal?.removeEventListener('abort', abort); }
  }
  return {
    quote(input: QuoteRequest, signal?: AbortSignal, compareRoutes = false) {
      const place = ({ id, name, address, coordinate }: QuoteRequest['origin']) => ({ id, name, address, coordinate });
      const body = { operationId: input.operationId, origin: place(input.origin), ...(input.referenceOrigin ? {referenceOrigin: place(input.referenceOrigin)} : {}), destination: place(input.destination), stops: input.stops.map(place) };
      const send = (path: string) => request({ path, method: 'POST', body, decode: decodeQuoteResponse, signal }, 'route_unavailable');
      if (!compareRoutes) return send('/v1/passenger/quotes');
      return send('/v1/passenger/quote-options').catch(error => {
        if (!(error instanceof GeospatialError) || error.code !== 'no_result') throw error;
        return send('/v1/passenger/quotes');
      });
    },
    async startPlacesSession(signal?: AbortSignal): Promise<PlacesSession> {
      const sessionId = await request({ path: '/v1/geospatial/places/sessions', method: 'POST',
        decode: decodeSession, signal }, 'search_unavailable');
      let closed = false;
      const path = '/v1/geospatial/places/sessions/' + encodeURIComponent(sessionId);
      const requireOpen = () => { if (closed) throw new GeospatialError('search_unavailable'); };
      return {
        autocomplete(input, signal, bias) {
          requireOpen();
          return request({ path: path + '/autocomplete', method: 'POST', body: { input, ...(bias ? { bias } : {}) },
            decode: decodeSuggestions, signal }, 'search_unavailable');
        },
        search(input, signal, bias) {
          requireOpen();
          return request({ path: path + '/search', method: 'POST', body: { input, ...(bias ? { bias } : {}) },
            decode: decodeSuggestions, signal }, 'search_unavailable');
        },
        followUp(id, signal, bias) {
          requireOpen();
          return request({ path: path + '/follow-up', method: 'POST', body: { id, ...(bias ? { bias } : {}) },
            decode: decodeSuggestions, signal }, 'search_unavailable');
        },
        async resolve(id, signal) {
          requireOpen();
          // Resolve closes this Vima session handle even after an ambiguous network response.
          closed = true;
          return request({ path: path + '/resolve', method: 'POST', body: { id },
            decode: decodePlace, signal }, 'search_unavailable');
        },
        async close(signal) {
          if (closed) return;
          closed = true;
          await request({ path, method: 'DELETE', decode: () => undefined, signal }, 'search_unavailable');
        },
      };
    },
    geocode(input: string, signal?: AbortSignal, bias?: Coordinate) {
      if (!input.trim()) throw new GeospatialError('invalid_result');
      return request({ path: '/v1/geospatial/geocode', method: 'POST', body: { input, ...(bias ? { bias } : {}) },
        decode: decodeOptionalPlace, signal }, 'geocoding_unavailable');
    },
    reverseGeocode(coordinate: readonly [number, number], signal?: AbortSignal) {
      let point;
      try { point = normalizeCoordinate(coordinate); } catch { throw new GeospatialError('invalid_result'); }
      return request({ path: '/v1/geospatial/reverse-geocode', method: 'POST', body: { coordinate: point },
        decode: decodeOptionalPlace, signal }, 'geocoding_unavailable');
    },
    contributePlace(input: { name: string; coordinate: Coordinate; reference?: string }, idempotencyKey: string,
      signal?: AbortSignal) {
      let point;
      try { point = normalizeCoordinate(input.coordinate); } catch { throw new GeospatialError('invalid_result'); }
      return request({ path: '/v1/geospatial/place-contributions', method: 'POST',
        body: { name: input.name, coordinate: point, ...(input.reference ? { reference: input.reference } : {}) },
        idempotencyKey, decode: decodeContribution, signal }, 'search_unavailable');
    },
    discovery(regionId: string, signal?: AbortSignal) {
      if (!/^[a-z-]{3,40}$/.test(regionId)) throw new GeospatialError('invalid_result');
      return request({ path: `/v1/geospatial/discovery?regionId=${encodeURIComponent(regionId)}`, method: 'GET',
        decode: decodeDiscovery, signal }, 'search_unavailable');
    },
    signalPlace(input: { eventId: string; type: 'place_selected' | 'destination_confirmed'; canonicalPlaceId: string;
      regionId: string; occurredAt: number; installationId: string }, signal?: AbortSignal) {
      return request({ path: '/v1/geospatial/place-signals', method: 'POST', body: input,
        decode: decodeSignalAck, signal }, 'search_unavailable');
    },
    route(input: RouteRequest, signal?: AbortSignal) {
      let body: RouteRequest;
      try { body = { origin: normalizeCoordinate(input.origin), destination: normalizeCoordinate(input.destination),
        stops: input.stops.map(normalizeCoordinate) }; }
      catch { throw new GeospatialError('invalid_result'); }
      return request({ path: '/v1/geospatial/routes', method: 'POST', body, decode: decodeRoute, signal }, 'route_unavailable');
    },
  };
}
export type GeospatialClient = ReturnType<typeof createGeospatialClient>;
