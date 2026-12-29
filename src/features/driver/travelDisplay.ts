import type { RouteFeature } from '../../map/routeGeometry.ts';
import { routeProgress } from '../../map/remainingRoute.ts';
import type { Coordinate } from '../../map/models.ts';

export type MotionReading = { leg: string; captured: number; speed?: number; bearing?: number };
export function motionReading(leg: string, captured: number, speed?: number, heading?: number): MotionReading {
  const valid = speed !== undefined && Number.isFinite(speed) && speed >= 0 && speed <= 65;
  return {leg, captured, speed: valid ? Math.round(speed * 3.6) : undefined,
    bearing: valid && speed >= 2 && heading !== undefined && heading >= 0 && heading < 360 ? heading : undefined};
}
export function remainingEstimate(route: RouteFeature, point: Coordinate, seconds?: number) {
  const progress = routeProgress(route,point);
  if (!progress) return;
  const total = progress.meters + progress.remaining;
  const minutes = progress.remaining <= 15 ? 0 : seconds && total > 0 ? Math.max(1, Math.round(seconds * progress.remaining / total / 60)) : undefined;
  return {meters:Math.round(progress.remaining), minutes, seconds: seconds && total > 0 ? seconds*progress.remaining/total : undefined};
}

export function guidancePath(geometry: RouteFeature['geometry']) {
  if (geometry.type === 'LineString') return geometry.coordinates;
  const path: number[][] = [];
  for (const line of geometry.coordinates) {
    const first = line[0], last = path.at(-1);
    if (!first || line.length < 2 || (last && (first[0] !== last[0] || first[1] !== last[1]))) return;
    for (let i = last ? 1 : 0; i < line.length; i++) path.push(line[i]!);
  }
  return path;
}

// MapLibre centers the GPS fix in the padded viewport. Leave the road ahead visible.
export function driveView(height:number, sheet:number, north:boolean, fast:boolean) {
  const visible=Math.max(0,height-sheet);
  const bottom=Math.max(0,sheet)+Math.min(40,visible*0.15);
  const top=Math.round(visible*(north ? 0.18 : 0.53));
  return {
    padding:{top,bottom,left:0,right:0},
    pitch:north ? 0 : visible<310 ? 36 : 51,
    zoom:north ? 16 : fast ? 16 : 16.9,
  };
}
