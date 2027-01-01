import type { IncomingMessage } from 'node:http';
import { allowFields } from '../validation.ts';
import { MatchingError, type AuthConfig } from './auth.ts';
import type { createSupportReports } from '../supportReports.ts';
import type { MatchingCoordinator } from './coordinator.ts';
import { parseLifecycleCommand, parseTelemetry } from './lifecycle.ts';
import type { Coordinate } from '../../src/map/models.ts';
import { parseTripHistoryCursor } from '../../src/services/matching/tripHistory.ts';

export async function matchingHttp(request: IncomingMessage, path: string, auth: AuthConfig | undefined,
  matching: MatchingCoordinator | undefined, read: () => Promise<unknown>, signal: AbortSignal,
  reply: (status: number, value: unknown) => void, support?: ReturnType<typeof createSupportReports>): Promise<boolean> {
  if (!/^\/v1\/(matching\/|driver\/|passenger\/(requests|support\/|history(?:\?|$)))/.test(path)) return false;
  if (!auth) throw new MatchingError(503, 'matching_unavailable');
  const context = request.headers['x-vima-operational-context'];
  if (context !== undefined && context !== 'passenger' && context !== 'driver') throw new MatchingError(400, 'invalid_operational_context');
  const principal = auth.authenticate(request.headers.authorization, context);
  if (path.startsWith('/v1/driver/') && principal.role !== 'driver' || path.startsWith('/v1/passenger/') && principal.role !== 'passenger') throw new MatchingError(403, 'forbidden');
  if (path === '/v1/matching/session' && request.method === 'GET') {
    if (principal.role === 'driver' && auth.authorizeDriver) { if (!matching) throw new MatchingError(503, 'matching_unavailable'); await matching.driver(principal); }
    reply(200, { ...principal, matchingAvailable: !!matching }); return true;
  }
  if (!matching) throw new MatchingError(503, 'matching_unavailable');
  const url = new URL(path, 'http://localhost'); const method = request.method;
  if (method === 'GET' && (url.pathname === '/v1/passenger/history' || url.pathname === '/v1/driver/history')) {
    const views = url.searchParams.getAll('view');
    const cursors = url.searchParams.getAll('cursor');
    const view = views[0] ?? 'trips';
    const cursor = cursors.length ? parseTripHistoryCursor(cursors[0]!) : undefined;
    if (views.length + cursors.length !== url.searchParams.size || views.length > 1 || cursors.length > 1 ||
      (view !== 'trips' && view !== 'cash') || (cursors.length && !cursor)) throw new MatchingError(400, 'invalid_matching_input');
    if (url.pathname === '/v1/driver/history') {
      if (view !== 'cash') throw new MatchingError(400, 'invalid_matching_input');
      reply(200, await matching.driverCash(principal, cursor)); return true;
    }
    reply(200, await matching.passengerHistory(principal, view, cursor)); return true;
  }
  const supportRoute = /^\/v1\/(?:passenger|driver)\/support\/([A-Za-z0-9-]{1,100})\/(trip|cash)$/.exec(url.pathname);
  if (support && supportRoute && !url.search && (method === 'GET' || method === 'POST')) {
    const id = supportRoute[1]!;
    const area = supportRoute[2] === 'cash' ? 'cash' : 'trip';
    const details = method === 'POST' ? allowFields(await read(), ['details']).details : undefined;
    await matching.authorizeSupport(principal, id, area);
    if (method === 'GET') reply(200, await support.get(principal, id, area));
    else reply(200, await support.create(principal, id, area, details));
    return true;
  }
  const poll = () => {
    if ([...url.searchParams.keys()].length !== 1 || !/^\d{1,16}$/.test(url.searchParams.get('afterRevision') ?? '')) throw new MatchingError(400, 'invalid_matching_input');
    return Number(url.searchParams.get('afterRevision'));
  };
  if (method === 'GET' && url.pathname === '/v1/passenger/requests/active') {
    if (url.search) throw new MatchingError(400, 'invalid_matching_input');
    reply(200, await matching.activeRequest(principal)); return true;
  }
  const trip = /^\/v1\/passenger\/requests\/([A-Za-z0-9-]+)(?:\/(commands|changes|rating))?$/.exec(url.pathname);
  if (method === 'GET' && trip?.[2] === 'changes') { reply(200, await matching.wait(principal, trip[1]!, poll(), signal)); return true; }
  if (method === 'GET' && url.pathname === '/v1/driver/changes') { reply(200, await matching.wait(principal, undefined, poll(), signal)); return true; }
  if (url.search) throw new MatchingError(400, 'invalid_matching_input');
  if (method === 'POST' && trip?.[2] === 'rating') {
    const body = allowFields(await read(), ['rating']);
    reply(200, await matching.rateTrip(principal, trip[1]!, body.rating)); return true;
  }
  if (method === 'POST' && path === '/v1/passenger/requests') {
    const body = allowFields(await read(), ['quoteId', 'requestId']);
    reply(200, await matching.create(principal, body.quoteId as string, body.requestId as string)); return true;
  }
  if (trip && method === 'GET' && !trip[2]) { reply(200, await matching.fetch(principal, trip[1]!)); return true; }
  if (trip && method === 'POST' && trip[2] === 'commands') {
    const body = allowFields(await read(), ['tripId', 'commandId', 'name', 'payload']);
    if (body.tripId !== trip[1] || body.name !== 'cancel') throw new MatchingError(400, 'invalid_matching_input');
    const payload = allowFields(body.payload, ['reason', 'assignmentId']);
    reply(200, await matching.cancel(principal, trip[1]!, body.commandId as string, payload.reason as string, payload.assignmentId as string | undefined)); return true;
  }
  if (method === 'GET' && path === '/v1/driver/state') { reply(200, await matching.driver(principal)); return true; }
  if (method === 'POST' && path === '/v1/driver/availability') {
    const body = allowFields(await read(), ['availability', 'operationId']);
    if (body.availability === 'AVAILABLE' || body.availability === 'OFFLINE') matching.traceDriverAction('driver_action_http_received', principal,
      body.operationId as string, { kind: body.availability === 'AVAILABLE' ? 'availability_available' : 'availability_offline' });
    reply(200, await matching.availability(principal, body.availability as 'AVAILABLE' | 'OFFLINE', body.operationId as string)); return true;
  }
  if (method === 'POST' && path === '/v1/driver/location') {
    const body = allowFields(await read(), ['coordinate', 'heading', 'operationId']);
    reply(200, await matching.location(principal, body.coordinate as Coordinate, body.heading as number | undefined, body.operationId as string)); return true;
  }
  const offer = /^\/v1\/driver\/offers\/([A-Za-z0-9-]+)\/(accept|reject)$/.exec(path);
  if (method === 'POST' && offer) {
    const body = allowFields(await read(), ['actionId']);
    matching.traceDriverAction('driver_action_http_received', principal, body.actionId as string,
      { kind: offer[2] === 'accept' ? 'offer_accept' : 'offer_reject', offerId: offer[1]! });
    reply(200, await matching.offerAction(principal, offer[1]!, offer[2] as 'accept' | 'reject', body.actionId as string)); return true;
  }
  const lifecycle = /^\/v1\/driver\/assignments\/([A-Za-z0-9-]+)\/(commands|telemetry)$/.exec(path);
  if (method === 'POST' && lifecycle) {
    const body = allowFields(await read(), lifecycle[2] === 'commands' ? ['assignmentId', 'commandId', 'command'] : ['assignmentId', 'sample']);
    reply(200, lifecycle[2] === 'commands' ? await matching.lifecycleCommand(principal, lifecycle[1]!, body.assignmentId as string,
      body.commandId as string, parseLifecycleCommand(body.command)) : await matching.telemetry(principal, lifecycle[1]!, body.assignmentId as string, parseTelemetry(body.sample)));
    return true;
  }
  const assignment = /^\/v1\/driver\/assignments\/([A-Za-z0-9-]+)\/cancel$/.exec(path);
  if (method === 'POST' && assignment) {
    const body = allowFields(await read(), ['actionId', 'assignmentId']);
    matching.traceDriverAction('driver_action_http_received', principal, body.actionId as string,
      { kind: 'assignment_cancel', requestId: assignment[1]! });
    reply(200, await matching.cancelAssignment(principal, assignment[1]!, body.actionId as string, body.assignmentId as string)); return true;
  }
  throw new MatchingError(404, 'matching_endpoint_not_found');
}
