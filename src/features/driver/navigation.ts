import type { Coordinate } from '../../map/models.ts';
import type { RouteFeature } from '../../map/routeGeometry.ts';
import { distanceMeters } from '../../services/geospatial/placeIdentity.ts';

type Fix = {coordinate: Coordinate; receivedAt: number};

export function nearPath(route: RouteFeature, point: Coordinate, limit: number) {
  return firstMatch(route, point, limit, 0) !== undefined;
}

// A new guidance line must still visit every outstanding stop in order.
export function followsStops(route: RouteFeature, stops: readonly Coordinate[]) {
  let cursor = 0;
  for (const point of stops) {
    const match = firstMatch(route, point, 50, cursor);
    if (match === undefined) return false;
    cursor = match;
  }
  return true;
}

function firstMatch(route: RouteFeature, point: Coordinate, limit: number, cursor: number) {
  const g = route.geometry;
  const scale = Math.cos(point[1] * Math.PI / 180);
  const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
  let segment = 0;
  for (const line of lines) for (let i = 1; i < line.length; i++, segment++) {
    if (segment + 1 < cursor) continue;
    const b = line[i]!;
    const a = line[i-1]!;
    const dx = (b[0]! - a[0]!) * scale, dy = b[1]! - a[1]!;
    const x = (point[0] - a[0]!) * scale, y = point[1] - a[1]!;
    const t = Math.max(0, Math.min(1, (x*dx+y*dy)/(dx*dx+dy*dy || 1)));
    if (segment + t >= cursor && Math.hypot(x-t*dx, y-t*dy)*111195 <= limit) return segment + t;
  }
}

export function deviationGuard() {
  let first: Fix | undefined, last: Fix | undefined, count = 0;
  let attempts = 0, retryAt = 0;
  return (route: RouteFeature, fix: Fix, now: number) => {
    if (!Number.isFinite(fix.receivedAt) || now - fix.receivedAt >= 10000 || now < fix.receivedAt - 2000 ||
        !fix.coordinate.every(Number.isFinite) || Math.abs(fix.coordinate[0]) > 180 || Math.abs(fix.coordinate[1]) > 90) return 'ignore';
    if (last && last.receivedAt >= fix.receivedAt) return 'ignore';
    const gap = last ? fix.receivedAt - last.receivedAt : Infinity;
    const jump = last && distanceMeters(last.coordinate,fix.coordinate) > 50 * gap/1000 + 20;
    last = fix;
    if (gap > 12000 || jump) { first = undefined; count = 0; }
    if (nearPath(route,fix.coordinate,50)) { first = undefined; count = 0; return 'on-route'; }
    first ??= fix;
    if (++count < 3 || fix.receivedAt - first.receivedAt < 8000 ||
      distanceMeters(first.coordinate,fix.coordinate) < 20) return 'observe';
    if (attempts >= 4 || now < retryAt) return 'wait';
    attempts++; retryAt = now + 60000; count = 0; first = undefined;
    return 'reroute';
  };
}

// One preview and at most one nearer reminder per provider maneuver.
// Geometry-only bends do not qualify for a second instruction.
export function turnAnnouncements() {
  const spoken = new Map<number, { meters: number; time: number; final: boolean }>();
  return (turn: {id: number; meters: number}, time: number, speed?: number, provider = true) => {
    const previous = spoken.get(turn.id);
    const threshold = Math.max(50, Math.min(110, (speed ?? 0) * 1.4));
    const close = turn.meters <= threshold;
    if (previous && (!provider || previous.final || !close || time - previous.time < 8000 ||
        previous.meters - turn.meters < 60)) return false;
    spoken.set(turn.id, { meters: turn.meters, time, final: close });
    return true;
  };
}
