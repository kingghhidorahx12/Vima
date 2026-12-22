import { readFileSync } from 'node:fs';
import type { Coordinate } from '../src/map/models.ts';
import { distanceMeters } from '../src/services/geospatial/placeIdentity.ts';
import type { RouteResult } from '../src/services/geospatial/contracts.ts';

const strengths: Readonly<Record<string, number>> = { motorway: 1, trunk: 1, primary: 0.94, secondary: 0.84, tertiary: 0.62 };
type Road = readonly [id: number, classification: string, name: string, points: readonly Coordinate[]];
type Edge = { a: Coordinate; b: Coordinate; priority: number; name: string };
type Option = { route: RouteResult; sections: unknown };
type Preference = { share: number; name?: string; source?: 'openstreetmap' };
const cellSize = 0.002;
const searchMargin = 0.00022;
const maximumOffsetMeters = 18;
const cell = (value: number) => Math.floor(value / cellSize);
const cellKey = (x: number, y: number) => x + ':' + y;

function indexRoads(roads: readonly Road[]) {
  const cells = new Map<string, Edge[]>();
  for (const [, classification, name, points] of roads) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!, b = points[i]!;
      const edge = { a, b, priority: strengths[classification] ?? 0, name };
      const east = cell(Math.max(a[0], b[0]) + searchMargin), north = cell(Math.max(a[1], b[1]) + searchMargin);
      for (let x = cell(Math.min(a[0], b[0]) - searchMargin); x <= east; x++) {
        for (let y = cell(Math.min(a[1], b[1]) - searchMargin); y <= north; y++) {
          const key = cellKey(x, y); const entries = cells.get(key);
          if (entries) entries.push(edge); else cells.set(key, [edge]);
        }
      }
    }
  }
  return cells;
}

const atlas = (() => {
  try {
    const data = JSON.parse(readFileSync(new URL('./data/atlacomulco-road-hierarchy.json', import.meta.url), 'utf8')) as { roads: Road[] };
    return indexRoads(data.roads);
  } catch { return new Map<string, Edge[]>(); }
})();

function nearestAlignedRoad(point: Coordinate, direction: Coordinate, edges: readonly Edge[]) {
  const lngMeters = 111_200 * Math.cos(point[1] * Math.PI / 180);
  const routeX = direction[0] * lngMeters, routeY = direction[1] * 111_200;
  const routeLength = Math.hypot(routeX, routeY);
  let nearest: Edge | undefined; let distance = Infinity; let competingDistance = Infinity;
  for (const edge of edges) {
    const x = (edge.b[0] - edge.a[0]) * lngMeters, y = (edge.b[1] - edge.a[1]) * 111_200;
    const length = Math.hypot(x, y);
    if (!length || Math.abs(routeX * x + routeY * y) < 0.88 * length * routeLength) continue;
    const ax = (edge.a[0] - point[0]) * lngMeters, ay = (edge.a[1] - point[1]) * 111_200;
    const fraction = Math.max(0, Math.min(1, -(ax * x + ay * y) / (length * length)));
    const offset = Math.hypot(ax + fraction * x, ay + fraction * y);
    if (offset > maximumOffsetMeters) continue;
    if (offset < distance) {
      if (nearest?.priority !== edge.priority) competingDistance = distance;
      nearest = edge; distance = offset;
    } else if (nearest?.priority !== edge.priority) competingDistance = Math.min(competingDistance, offset);
  }
  // Nearly parallel streets with different classes are ambiguous, so do not award either class.
  return competingDistance - distance >= 3 ? nearest : undefined;
}

function regionalPreference(route: RouteResult): Preference | undefined {
  const geometry = route.geometry.geometry;
  const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
  const names = new Map<string, number>();
  const spacing = Math.max(28, route.distanceMeters / 1400);
  let total = 0, matched = 0, weighted = 0, samples = 0;
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const a: Coordinate = [line[i - 1]![0]!, line[i - 1]![1]!], b: Coordinate = [line[i]![0]!, line[i]![1]!];
      const distance = distanceMeters(a, b);
      if (!distance) continue;
      const pieces = Math.ceil(distance / spacing), meters = distance / pieces;
      const direction: Coordinate = [b[0] - a[0], b[1] - a[1]];
      total += distance; samples += pieces;
      if (samples > 5000) return undefined;
      for (let part = 0; part < pieces; part++) {
        const fraction = (part + 0.5) / pieces;
        const point: Coordinate = [a[0] + direction[0] * fraction, a[1] + direction[1] * fraction];
        const edges = atlas.get(cellKey(cell(point[0]), cell(point[1])));
        const edge = edges && nearestAlignedRoad(point, direction, edges);
        if (!edge) continue;
        matched += meters;
        weighted += meters * edge.priority;
        if (edge.name && edge.priority) names.set(edge.name, (names.get(edge.name) ?? 0) + meters * edge.priority);
      }
    }
  }
  if (!total || matched < total * 0.65) return;
  const road = [...names].sort((a, b) => b[1] - a[1])[0];
  const name = weighted >= 100 ? road && road[1] >= 75 ? road[0].slice(0, 80) : 'vialidades principales' : undefined;
  return { share: weighted / total, name, source: 'openstreetmap' };
}

function motorwayPreference({ route, sections }: Option): Preference {
  const geometry = route.geometry.geometry;
  const spans = sections && typeof sections === 'object' && 'motorway' in sections ? sections.motorway : undefined;
  if (geometry.type !== 'LineString' || !Array.isArray(spans) || !spans.length || !route.distanceMeters) return { share: 0 };
  const path = geometry.coordinates.map(([longitude, latitude]): Coordinate => [longitude!, latitude!]);
  const edges = new Uint8Array(path.length - 1);
  for (const span of spans) {
    if (!span || typeof span !== 'object') continue;
    const { startPathIndex: start, endPathIndex: end } = span;
    if (Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end < path.length) edges.fill(1, start, end);
  }
  let meters = 0;
  for (let i = 0; i < edges.length; i++) if (edges[i]) meters += distanceMeters(path[i]!, path[i + 1]!);
  return meters >= Math.max(400, route.distanceMeters * 0.15)
    ? { share: Math.min(1, meters / route.distanceMeters), name: 'autopista' } : { share: 0 };
}

export function preferMainRoads(options: readonly Option[]): RouteResult[] {
  const regional = options.map(({ route }) => regionalPreference(route));
  const comparable = regional.every(Boolean);
  const candidates = options.map((option, i) => {
    const preference = comparable ? regional[i]! : motorwayPreference(option);
    const route = preference.name || preference.source ? { ...option.route, conditions: {
      tollRoad: false, notices: [], ...option.route.conditions,
      ...(preference.name ? { mainRoad: preference.name } : {}), ...(preference.source ? { roadSource: preference.source } : {}),
    } } : option.route;
    return { route, share: preference.share };
  });
  const first = candidates[0];
  if (!first) return [];
  const reference = first.route;
  const eta = (route: RouteResult) => route.trafficDurationSeconds ?? route.durationSeconds;
  const maxExtraDistance = Math.min(500, Math.max(100, reference.distanceMeters * 0.15));
  const preferred = candidates.slice(1).filter(({ route, share }) => {
    const shorter = route.distanceMeters <= reference.distanceMeters * 0.85;
    const improvement = share >= first.share + 0.07 || (shorter && share >= 0.18 && share >= first.share - 0.02);
    const maxExtraTime = shorter ? 180 : Math.min(90, Math.max(45, eta(reference) * 0.20));
    return improvement && route.distanceMeters <= reference.distanceMeters + maxExtraDistance &&
      !route.conditions?.notices.includes('roadClosed') && eta(route) <= eta(reference) + maxExtraTime;
  }).sort((a, b) => b.share - a.share || a.route.distanceMeters - b.route.distanceMeters || eta(a.route) - eta(b.route))[0];
  return (preferred ? [preferred, ...candidates.filter(candidate => candidate !== preferred)] : candidates).map(candidate => candidate.route);
}
