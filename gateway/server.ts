import { rideAlerts, type Sender } from './rideAlerts.ts';
import { sharedTripPage } from './sharedTripPage.ts';
import { tripSharing } from './tripSharing.ts';
import { pointCatalog } from './pointCatalog.ts';
import { createServer, type IncomingMessage } from 'node:http';
import { randomUUID } from 'node:crypto';
import { GeospatialError, type GeospatialErrorCode } from '../src/services/geospatial/contracts.ts';
import { decodeSuggestion, decodePlace } from '../src/services/geospatial/normalize.ts';
import { nearbySearchRadiusMeters, normalizeSearchText, placeDistanceFrom, rankRegionalPlaces, rankingReason,
  regionForText } from '../src/services/geospatial/regionalRanking.ts';
import type { VimaLocalPlace } from '../src/services/geospatial/localPlaces.ts';
import type { GatewayConfig } from './config.ts';
import { createGatewayState } from './state.ts';
import { allowFields, coordinate, optionalBias, query, routeRequest } from './validation.ts';
import { providerCanonicalId, type TomTomAdapter, type UpstreamContext } from './tomtom.ts';
import { createContributionRepository } from './contributions.ts';
import { createPopularityRepository } from './popularity.ts';
import { createQuoteService } from './pricing/service.ts';
import { PricingError } from './pricing/contracts.ts';
import type { PricingConfiguration } from './pricing/config.ts';
import { emptyPlaceMediaCatalog, type PlaceMediaCatalog } from './placeMedia.ts';
import { MatchingCoordinator, type MatchingClock } from './matching/coordinator.ts';
import { MatchingError, type AuthConfig } from './matching/auth.ts';
import { createSupportReports } from './supportReports.ts';
import { matchingHttp } from './matching/http.ts';
import type { MatchingServerTrace } from './matching/trace.ts';
import type { createProductAuth } from './productAuth.ts';
import { ProductAuthError } from './productAuth.ts';
import { GoogleAccessError } from './googleIdentity.ts';

export interface GatewayLog { requestId: string; endpoint: string; durationMs: number; upstreamStatus?: number; count: number; error?: GeospatialErrorCode }
async function readBody(request: IncomingMessage, maximum: number): Promise<unknown> {
  if (request.headers['content-type'] && !request.headers['content-type'].startsWith('application/json')) throw new GeospatialError('invalid_result');
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += Buffer.byteLength(chunk);
    if (size > maximum) { request.resume(); throw new GeospatialError('invalid_result'); }
    chunks.push(Buffer.from(chunk));
  }
  try { return size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown : {}; }
  catch { throw new GeospatialError('invalid_result'); }
}
export function createGateway(config: GatewayConfig, adapter: TomTomAdapter, options: {
  now?: () => number; logger?: (entry: GatewayLog) => void; localPlaces?: readonly VimaLocalPlace[]; configured?: boolean;
  pricing?: PricingConfiguration; media?: PlaceMediaCatalog; auth?: AuthConfig; matchingClock?: MatchingClock; matchingTrace?: MatchingServerTrace;
  pointPublisherId?: string; productAuth?: ReturnType<typeof createProductAuth>;
  alertSender?: Sender;
} = {}) {
  // QA continues to use createAuthConfig/LiveAccountGate only. Product sessions
  // are a separate auth authority and are unavailable on QA deployments.
  const productAuth = config.qa ? undefined : options.productAuth;
  const legacyAuth = productAuth ? undefined : options.auth;
  const now = options.now ?? Date.now;
  const state = createGatewayState(config, now);
  const sharing = tripSharing(now);
  const support = productAuth ? createSupportReports(config.runtimeDir ?? '.runtime', now) : undefined;
  const alerts = productAuth && options.alertSender ? rideAlerts(now, options.alertSender) : undefined;
  const catalog = pointCatalog(config.runtimeDir ?? '.runtime',options.pointPublisherId);
  const contributions = createContributionRepository(config.runtimeDir ?? '.runtime', options.localPlaces ?? [], now);
  const popularity = createPopularityRepository(config.runtimeDir ?? '.runtime', options.localPlaces ?? [], now);
  const quotes = createQuoteService(adapter, config, options.pricing ?? { status: 'pricing_not_configured' }, now);
  let recovered = false;
  let matching: MatchingCoordinator | undefined;
  const auth: AuthConfig | undefined = productAuth?.authConfig ?? legacyAuth;
  const createMatching = (pricing: Extract<PricingConfiguration, { status: 'ready' }>, matchingAuth: AuthConfig) => new MatchingCoordinator({ pricingConfig: pricing.config,
        quotePricingConfig: () => quotes.pricingBasis, auth: matchingAuth, directory: config.runtimeDir ?? '.runtime',
        clock: options.matchingClock, trace: options.matchingTrace,
        notify: alerts?.notify,
        quote: (id, owner) => { const value = quotes.store.lookupOwned(id, owner); return value?.status === 'priced' ? value.quote : undefined; },
        eta: (origin, destination) => adapter.route({ origin, destination, stops: [] }, { signal: AbortSignal.timeout(config.upstreamTimeoutMs) }),
      });
  let matchingReady: Promise<void> = Promise.resolve();
  if (auth && options.configured && options.pricing?.status === 'ready') {
    const pricing = options.pricing; const matchingAuth = auth;
    if (productAuth) {
      matchingReady = productAuth.ready.then(async () => {
        matching = createMatching(pricing, matchingAuth); await matching.start(); recovered = true;
      }).catch(() => { recovered = false; });
    } else {
      // Preserve local/QA's synchronous snapshot validation and failure behavior.
      matching = createMatching(pricing, matchingAuth);
      matchingReady = matching.start().then(() => { recovered = true; }).catch(() => { recovered = false; });
    }
  }
  const media = options.media ?? emptyPlaceMediaCatalog();
  const attachImage = <T extends { id: string; canonicalId?: string; provenance?: string }>(place: T): T => {
    const image = place.provenance === 'vima-local' ? media.imageFor(place.canonicalId ?? place.id) : undefined;
    return image ? { ...place, image } : place;
  };
  const cleanup = setInterval(() => { state.cleanup(); quotes.store.cleanup(); sharing.cleanup(); alerts?.cleanup(); }, config.cleanupMs); cleanup.unref();
  const server = createServer({ maxHeaderSize: config.maxBodyBytes, requestTimeout: config.upstreamTimeoutMs * 2 }, async (request, response) => {
    const requestId = randomUUID(); const started = now(); const controller = new AbortController();
    const context: UpstreamContext = { signal: controller.signal };
    let endpoint = 'unknown'; let count = 0; let category: GeospatialErrorCode | undefined;
    request.on('aborted', () => controller.abort());
    response.on('close', () => { if (!response.writableEnded) controller.abort(); });
    const reply = (status: number, value: unknown, cache = false) => {
      if (response.destroyed) return;
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache ? 'private, max-age=60' : 'no-store',
        'X-Request-Id': requestId, 'X-Content-Type-Options': 'nosniff' });
      response.end(JSON.stringify(value));
    };
    try {
      const path = request.url ?? '';
      if (path.length > 512 || path.includes('#')) throw new GeospatialError('invalid_result');
      if (!state.allow(request.socket.remoteAddress ?? 'unknown')) {
        category = 'network_recoverable'; reply(429, { error: { code: category } }); return;
      }
      if (request.method === 'GET' && path === '/health') {
        endpoint = 'health'; reply(200, { status: 'ok', configured: options.configured === true }); return;
      }
      if (request.method === 'GET' && path === '/ready') {
        const ready = Boolean(options.configured && auth && options.pricing?.status === 'ready' && recovered && matching?.ready);
        reply(ready ? 200 : 503, { status: ready ? 'ready' : 'unavailable' }); return;
      }
      if (config.qa && path.startsWith('/v1/')) {
        if (!options.auth) throw new MatchingError(401, 'unauthorized');
        options.auth.authenticate(request.headers.authorization);
        if (request.headers['x-forwarded-proto'] !== 'https') throw new MatchingError(403, 'https_required');
      }
      await matchingReady;
      if (productAuth && alerts && path === '/v1/ride-alerts' && request.method === 'POST') {
        endpoint = 'ride-alerts';
        const input = await readBody(request, 3072);
        const { accountId, valid } = productAuth.sharingSession(request.headers.authorization);
        reply(200, alerts.register(input, accountId, valid)); return;
      }
      if (productAuth && matching && path === '/viaje' && request.method === 'GET') {
        endpoint = 'shared-trip-page'; sharedTripPage(response); return;
      }
      if (productAuth && matching && path === '/v1/shared-trip/read' && request.method === 'POST') {
        endpoint = 'shared-trip';
        const view = sharing.read(await readBody(request, 512), matching.sharedSample.bind(matching));
        reply(view ? 200 : 410, view ?? {error:{code:'link_inactive'}}); return;
      }
      if (productAuth && matching && path === '/v1/passenger/share' && request.method === 'POST') {
        endpoint = 'passenger-share';
        if (request.headers['x-vima-operational-context'] !== 'passenger') throw new MatchingError(403,'forbidden');
        const input = await readBody(request, 1024);
        const {accountId,valid} = productAuth.sharingSession(request.headers.authorization);
        reply(200,sharing.change(input,accountId,valid,(id,a)=>!!matching?.sharedSample(accountId,id,a))); return;
      }
      if (productAuth && await productAuth.handle(request, path, () => readBody(request, config.maxBodyBytes), reply)) {
        endpoint = 'product-auth'; count = 1; return;
      }
      if (productAuth && (path==='/v1/geospatial/catalog-points' || (path==='/v1/geospatial/catalog-points?version=2' && request.method==='GET')) && (request.method==='GET' || request.method==='POST')) {
        endpoint='catalog-points';
        const {accountId}=productAuth.authConfig.authenticate(request.headers.authorization);
        const result=request.method==='GET' ? await catalog.list(accountId,path==='/v1/geospatial/catalog-points')
          : await catalog.publish(accountId,await readBody(request,config.maxBodyBytes));
        reply(200,result); return;
      }
      if (await matchingHttp(request, path, auth, matching, () => readBody(request, config.maxBodyBytes), controller.signal, reply, support)) {
        endpoint = 'matching'; count = 1; return;
      }
      if (request.method === 'GET' && path.startsWith('/v1/geospatial/discovery?')) {
        endpoint = 'discovery'; const url = new URL(path, 'http://localhost');
        if (url.pathname !== '/v1/geospatial/discovery' || [...url.searchParams.keys()].length !== 1 ||
          !url.searchParams.has('regionId')) throw new GeospatialError('invalid_result');
        const result = await popularity.discovery(url.searchParams.get('regionId')!);
        count = result.popular.length + result.featured.length;
        reply(200, { popular: result.popular.map(attachImage), featured: result.featured.map(attachImage) }, true); return;
      }
      const mediaMatch = /^\/v1\/media\/place-images\/([a-z0-9][a-z0-9-]{0,79})\/thumbnail(?:\?v=([1-9]\d{0,15}))?$/.exec(path);
      if (request.method === 'GET' && mediaMatch) {
        endpoint = 'place-media.thumbnail';
        const version = mediaMatch[2] ? Number(mediaMatch[2]) : undefined;
        if (version !== undefined && !Number.isSafeInteger(version)) throw new GeospatialError('invalid_result');
        const bytes = await media.thumbnail(mediaMatch[1]!, version);
        if (!bytes) { category = 'no_result'; reply(404, { error: { code: category } }); return; }
        count = 1;
        response.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': bytes.length,
          'Cache-Control': config.qa ? 'private, no-store' : mediaMatch[2] ? 'public, max-age=86400, immutable' : 'public, max-age=60',
          'X-Request-Id': requestId, 'X-Content-Type-Options': 'nosniff' });
        response.end(bytes); return;
      }
      if (path.includes('?')) throw new GeospatialError('invalid_result');
      if (request.method === 'POST' && (path === '/v1/passenger/quotes' || path === '/v1/passenger/quote-options')) {
        endpoint = 'passenger.quotes';
        const includeOptions = path === '/v1/passenger/quote-options';
        const operation = request.headers['x-vima-operational-context'];
        if (operation !== undefined && operation !== 'passenger' && operation !== 'driver') throw new MatchingError(400, 'invalid_operational_context');
        const principal = request.headers.authorization ? auth?.authenticate(request.headers.authorization, operation) : undefined;
        if ((includeOptions || request.headers.authorization) && !principal) throw new MatchingError(401, 'unauthorized');
        if (principal && principal.role !== 'passenger') throw new MatchingError(403, 'forbidden');
        const result = await quotes.quote(await readBody(request, config.maxBodyBytes), context, principal?.accountId, includeOptions);
        count = 1; reply(200, result); return;
      }
      if (request.method === 'POST' && path === '/v1/geospatial/place-signals') {
        endpoint = 'place-signals';
        if (!state.allowSignal(request.socket.remoteAddress ?? 'unknown')) throw new GeospatialError('network_recoverable');
        const result = await popularity.signal(await readBody(request, config.maxBodyBytes) as Parameters<typeof popularity.signal>[0]);
        count = result.accepted ? 1 : 0; reply(200, result); return;
      }
      if (request.method === 'POST' && path === '/v1/geospatial/place-contributions') {
        endpoint = 'place-contributions';
        if (!config.serviceAreaBounds) throw new GeospatialError('map_unavailable');
        if (!state.allowContribution(request.socket.remoteAddress ?? 'unknown')) throw new GeospatialError('network_recoverable');
        const body = allowFields(await readBody(request, config.maxBodyBytes), ['name', 'coordinate', 'reference']);
        const point = coordinate(body.coordinate); const [west, south, east, north] = config.serviceAreaBounds;
        if (point[0] < west || point[0] > east || point[1] < south || point[1] > north) throw new GeospatialError('invalid_result');
        const key = request.headers['idempotency-key'];
        if (typeof key !== 'string') throw new GeospatialError('invalid_result');
        const result = await contributions.add({ name: body.name, coordinate: point, reference: body.reference }, key);
        count = 1; reply(201, result); return;
      }
      const sessionMatch = /^\/v1\/geospatial\/places\/sessions\/([a-f0-9-]{36})(?:\/(autocomplete|search|resolve|follow-up))?$/.exec(path);
      if (request.method === 'POST' && path === '/v1/geospatial/places/sessions') {
        endpoint = 'places.session.create'; allowFields(await readBody(request, config.maxBodyBytes), []);
        const session = state.create(); reply(201, { sessionId: session.id }); return;
      }
      if (sessionMatch) {
        const id = sessionMatch[1]!; const action = sessionMatch[2];
        endpoint = `places.session.${action ?? 'close'}`;
        if (request.method === 'DELETE' && !action) {
          allowFields(await readBody(request, config.maxBodyBytes), []); state.close(id); reply(200, {}); return;
        }
        if (request.method !== 'POST' || !action) { reply(405, { error: { code: 'invalid_result' } }); return; }
        const session = state.get(id); context.sessionId = session.id;
        const input = await readBody(request, config.maxBodyBytes);
        const sendSuggestions = (provider: Awaited<ReturnType<TomTomAdapter['search']>>, inputText: string, includeLocal: boolean,
          bias: ReturnType<typeof optionalBias>) => {
          const ranked = rankRegionalPlaces(provider.map(value => value.suggestion), includeLocal ? options.localPlaces ?? [] : [], inputText, bias)
            .slice(0, config.maxResults);
          for (const result of ranked) {
            const ref = provider.find(value => value.suggestion.id === result.id)?.reference;
            if (ref) session.choices.set(result.id, ref);
            else if ('status' in result && result.coordinate) session.choices.set(result.id, result);
          }
          while (session.choices.size > config.maxResults * 3) session.choices.delete(session.choices.keys().next().value!);
          count = ranked.length; reply(200, { suggestions: ranked.map(place => decodeSuggestion(attachImage(place))) });
        };
        if (action === 'resolve') {
          const body = allowFields(input, ['id']); const selection = query(body.id, config);
          const choice = session.choices.get(selection);
          if (!choice) throw new GeospatialError('no_result');
          if (!('coordinate' in choice) && choice.kind !== 'details') throw new GeospatialError('invalid_result');
          let place;
          try { place = 'coordinate' in choice ? decodePlace(choice) :
            { ...await adapter.resolve(choice, context), canonicalId: providerCanonicalId(choice.type, choice.id) }; }
          finally { state.close(id); }
          count = 1; reply(200, attachImage(place)); return;
        }
        if (action === 'follow-up') {
          const body = allowFields(input, ['id', 'bias']); const selection = query(body.id, config);
          const bias = optionalBias(body.bias);
          const choice = session.choices.get(selection);
          if (!choice || 'coordinate' in choice || choice.kind !== 'discover') throw new GeospatialError('no_result');
          const provider = await adapter.followDiscover(choice, bias, context);
          sendSuggestions(provider, choice.query ?? '', false, bias); return;
        }
        const body = allowFields(input, ['input', 'bias']); const inputText = query(body.input, config);
        const bias = optionalBias(body.bias);
        const provider = await adapter.search(inputText, bias, action === 'autocomplete', context);
        const local = rankRegionalPlaces([], options.localPlaces ?? [], inputText, bias);
        const discovery = provider.find(value => value.reference.kind === 'discover')?.reference;
        const hasNearbyMatch = bias && [...local, ...provider.map(value => value.suggestion)].some(place =>
          place.kind !== 'action' && placeDistanceFrom(place, bias) <= nearbySearchRadiusMeters &&
          rankingReason(place, inputText, 'aliases' in place ? place.aliases : []).relevance < 3);
        if (bias && !hasNearbyMatch && !regionForText(inputText) && normalizeSearchText(inputText).length >= 4) {
          const reference = discovery?.kind === 'discover' ? discovery : { kind: 'discover' as const, query: inputText };
          try {
            const nearbyContext = { ...context, signal: AbortSignal.any([context.signal, AbortSignal.timeout(1600)]) };
            const nearby = await adapter.followDiscover(reference, bias, nearbyContext, nearbySearchRadiusMeters);
            sendSuggestions([...nearby, ...provider], inputText, true, bias); return;
          } catch (error) {
            if (context.signal.aborted) throw error;
            // The nationwide results remain usable if the nearby query fails.
          }
          sendSuggestions(provider, inputText, true, bias); return;
        }
        const actionable = action === 'autocomplete' && !provider.some(value => value.reference.kind === 'details') &&
          local.length === 0 ? discovery : undefined;
        if (actionable?.kind === 'discover') {
          // At most one documented Suggest action is followed automatically per cycle.
          try { sendSuggestions(await adapter.followDiscover(actionable, bias, context), inputText, true, bias); return; }
          catch { /* Keep the explicit action selectable when Discover is unavailable. */ }
        }
        sendSuggestions(provider, inputText, true, bias); return;
      }
      if (request.method !== 'POST') { reply(404, { error: { code: 'no_result' } }); return; }
      const input = await readBody(request, config.maxBodyBytes);
      if (path === '/v1/geospatial/geocode') {
        endpoint = 'geocode'; const body = allowFields(input, ['input', 'bias']);
        const result = await adapter.geocode(query(body.input, config), optionalBias(body.bias), context);
        count = result ? 1 : 0; reply(200, { result }); return;
      }
      if (path === '/v1/geospatial/reverse-geocode') {
        endpoint = 'reverse-geocode'; const body = allowFields(input, ['coordinate']);
        const result = await adapter.reverse(coordinate(body.coordinate), context);
        count = result ? 1 : 0; reply(200, { result }); return;
      }
      if (path === '/v1/geospatial/routes') {
        endpoint = 'routes'; const result = await adapter.route(routeRequest(input, config), context);
        count = 1; reply(200, result); return;
      }
      category = 'no_result'; reply(404, { error: { code: category } });
    } catch (error) {
      if (error instanceof GoogleAccessError) { reply(error.status, { error: { code: error.message } }); return; }
      if (error instanceof ProductAuthError) { reply(error.status, { error: { code: error.code } }); return; }
      if (error instanceof MatchingError) { reply(error.status, { error: { code: error.code } }); return; }
      if (error instanceof PricingError) {
        reply(error.code === 'idempotency_conflict' ? 409 : 503, { error: { code: error.code } }); return;
      }
      category = error instanceof GeospatialError ? error.code : 'network_recoverable';
      const status = category === 'invalid_result' ? 400 : category === 'no_result' ? 404 : category === 'timeout' ? 504 :
        category === 'cancelled' ? 499 : 503;
      reply(status, { error: { code: category } });
    } finally {
      if (config.logging) options.logger?.({ requestId, endpoint, durationMs: now() - started, upstreamStatus: context.status, count, error: category });
    }
  });
  server.on('close', () => { clearInterval(cleanup); matching?.close(); });
  return Object.assign(server, {
    async operations() {
      await matchingReady;
      if (!productAuth || !matching?.ready || !options.pointPublisherId) throw new MatchingError(503,'product_administration_unavailable');
      const places = await catalog.list(options.pointPublisherId);
      return { generatedAt:now(), ...productAuth.operations(), ...matching.operations(),
        points:places.points.length, proposals:places.review?.length ?? 0, provider:adapter.usage?.() };
    },
    async supportInbox() {
      if (!support) throw new MatchingError(503, 'product_administration_unavailable');
      return support.inbox();
    },
    async reviewSupport(input: unknown) {
      if (!support) throw new MatchingError(503, 'product_administration_unavailable');
      return support.review(input);
    },
    async reviewVehicleCorrection(input: unknown) {
      if (!productAuth) throw new MatchingError(503, 'product_administration_unavailable');
      return productAuth.reviewVehicleCorrection(input);
    },
    async pilotStatus() {
      await matchingReady;
      if (!productAuth || !matching?.ready) throw new MatchingError(503, 'product_administration_unavailable');
      return productAuth.pilotStatus();
    },
    async administerDriver(input: unknown) {
      await matchingReady;
      if (!productAuth || !matching) throw new MatchingError(503, 'product_administration_unavailable');
      return matching.administer(() => productAuth.administer(input));
    },
    async rollbackPassengerAuth() {
      await matchingReady;
      if (!productAuth || !matching) throw new MatchingError(503, 'product_administration_unavailable');
      return matching.administer(() => productAuth.rollbackPassengerSchema());
    },
  });
}
