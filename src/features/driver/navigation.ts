import type { Coordinate } from '../../map/models.ts';
import type { RouteFeature } from '../../map/routeGeometry.ts';
import { distanceMeters } from '../../services/geospatial/placeIdentity.ts';

type Fix = {coordinate: Coordinate; receivedAt: number};

export function nearPath(route: RouteFeature, point: Coordinate, limit: number) {
  const g = route.geometry;
  const scale = Math.cos(point[1] * Math.PI / 180);
  const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
  return lines.some(line => line.some((b, i) => {
    if (!i) return false;
    const a = line[i-1]!;
    const dx = (b[0]! - a[0]!) * scale, dy = b[1]! - a[1]!;
    const x = (point[0] - a[0]!) * scale, y = point[1] - a[1]!;
    const t = Math.max(0, Math.min(1, (x*dx+y*dy)/(dx*dx+dy*dy || 1)));
    return Math.hypot(x-t*dx, y-t*dy)*111195 <= limit;
  }));
}

export function deviationGuard() {
  let first: Fix | undefined, last: Fix | undefined, count = 0;
  let attempts = 0, retryAt = 0;
  return (route: RouteFeature, fix: Fix, now: number) => {
    if (last && last.receivedAt >= fix.receivedAt) return 'ignore';
    const gap = last ? fix.receivedAt - last.receivedAt : Infinity;
    const jump = last && distanceMeters(last.coordinate,fix.coordinate) > 50 * gap/1000 + 20;
    last = fix;
    if (gap > 12000 || jump) { first = undefined; count = 0; }
    if (now - fix.receivedAt > 10000 || now < fix.receivedAt - 2000) { first = undefined; count = 0; return 'ignore'; }
    if (nearPath(route,fix.coordinate,50)) { first = undefined; count = 0; return 'on-route'; }
    first ??= fix;
    if (++count < 3 || fix.receivedAt - first.receivedAt < 8000 ||
      distanceMeters(first.coordinate,fix.coordinate) < 20) return 'observe';
    if (attempts >= 4 || now < retryAt) return 'wait';
    attempts++; retryAt = now + 60000; count = 0; first = undefined;
    return 'reroute';
  };
}
