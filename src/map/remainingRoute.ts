import type { Coordinate } from './models.ts';
import { indexRoute, type RouteFeature } from './routeGeometry.ts';

// Trim only a unique nearby segment. Never change the GPS, routing or meter.
export function routeProgress(route: RouteFeature, fix: Coordinate) {
  const { segments, total } = indexRoute(route);
  const scale = Math.cos(fix[1] * Math.PI / 180);
  let best: { meters: number; distance: number; index: number; point: number[] } | undefined;
  let low = Infinity, high = 0;
  for (const [index, s] of segments.entries()) {
    const x = (s.end[0]! - s.start[0]!) * scale, y = s.end[1]! - s.start[1]!;
    const dx = (fix[0] - s.start[0]!) * scale, dy = fix[1] - s.start[1]!;
    const length2 = x*x + y*y;
    if (!length2) continue;
    const t = Math.max(0, Math.min(1, (dx*x + dy*y) / length2));
    const distance = Math.hypot(dx - t*x, dy - t*y) * 111195;
    if (distance > 20) continue;
    const meters = (s.from + t * (s.to - s.from)) * 6371000;
    low = Math.min(low, meters); high = Math.max(high, meters);
    if (!best || best.distance > distance)
      best = { meters, distance, index, point: [s.start[0]! + t*x/scale, s.start[1]! + t*y] };
  }
  if (!best || high - low > 55) return;
  const remaining = Math.max(0, total * 6371000 - best.meters);
  const parts: number[][][] = [];
  let part = -1;
  for (const s of segments.slice(best.index)) {
    if (s.part !== part) {
      parts.push([part === -1 ? best.point : s.start]);
      part = s.part;
    }
    parts.at(-1)!.push(s.end);
  }
  const feature: RouteFeature = { type: 'Feature', properties: {}, geometry: parts.length === 1
    ? { type: 'LineString', coordinates: parts[0]! } : { type: 'MultiLineString', coordinates: parts } };
  return { meters: best.meters, remaining, feature };
}
