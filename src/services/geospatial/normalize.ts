import { readTurns } from './guidance.ts';
import { normalizeBounds, normalizeCoordinate } from '../../map/models.ts';
import { GeospatialError, routeNoticeKinds, type PlaceSuggestion, type ResolvedPlace, type RouteConditions, type RouteNoticeKind, type RouteResult } from './contracts.ts';
import { parsePlaceImageRef } from './placeMedia.ts';

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new GeospatialError('invalid_result');
  return value as Record<string, unknown>;
}
function text(value: unknown, empty = false): string {
  if (typeof value !== 'string' || (!empty && !value.trim())) throw new GeospatialError('invalid_result');
  return value;
}
function number(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new GeospatialError('invalid_result');
  return value;
}
export function decodeSession(value: unknown): string { return text(object(value).sessionId); }
export function decodeSuggestion(value: unknown): PlaceSuggestion {
  const v = object(value);
  if (v.provenance !== undefined && v.provenance !== 'provider' && v.provenance !== 'vima-local' &&
    v.provenance !== 'contribution') throw new GeospatialError('invalid_result');
  if (v.kind !== undefined && v.kind !== 'action') throw new GeospatialError('invalid_result');
  const image = v.image === undefined ? undefined : parsePlaceImageRef(v.image);
  return { id: text(v.id), name: text(v.name), address: text(v.address, true),
    ...(v.canonicalId === undefined ? {} : { canonicalId: text(v.canonicalId) }),
    ...(v.kind === 'action' ? { kind: 'action' as const } : {}),
    ...(v.provenance === undefined ? {} : { provenance: v.provenance }),
    ...(v.category === undefined ? {} : { category: text(v.category) }),
    ...(v.distanceMeters === undefined ? {} : { distanceMeters: number(v.distanceMeters) }),
    ...(v.regionId === undefined ? {} : { regionId: text(v.regionId) }),
    ...(image ? { image } : {}) };
}
export function decodeSuggestions(value: unknown): readonly PlaceSuggestion[] {
  const v = object(value);
  if (!Array.isArray(v.suggestions)) throw new GeospatialError('invalid_result');
  return v.suggestions.map(decodeSuggestion);
}
export function decodePlace(value: unknown): ResolvedPlace {
  try { return { ...decodeSuggestion(value), coordinate: normalizeCoordinate(object(value).coordinate) }; }
  catch { throw new GeospatialError('invalid_result'); }
}
export function decodeOptionalPlace(value: unknown): ResolvedPlace {
  const v = object(value);
  if (v.result === null) throw new GeospatialError('no_result');
  return decodePlace(v.result);
}
export function decodeContribution(value: unknown) {
  const v = object(value);
  if (v.status !== 'pending') throw new GeospatialError('invalid_result');
  return { contributionId: text(v.contributionId), status: 'pending' as const, place: decodePlace(v.place) };
}
export function decodeDiscovery(value: unknown) {
  const v = object(value);
  if (!Array.isArray(v.popular) || !Array.isArray(v.featured)) throw new GeospatialError('invalid_result');
  return { popular: v.popular.map(decodeSuggestion), featured: v.featured.map(decodeSuggestion) };
}
export function decodeSignalAck(value: unknown) {
  const v = object(value);
  if (typeof v.accepted !== 'boolean') throw new GeospatialError('invalid_result');
  return { accepted: v.accepted };
}
function routeConditions(value: unknown): RouteConditions {
  const conditions = object(value);
  const { tollRoad, notices, mainRoad, roadSource } = conditions;
  if (roadSource !== undefined && roadSource !== 'openstreetmap') throw new Error();
  if (mainRoad !== undefined && (typeof mainRoad !== 'string' || !mainRoad.trim() || mainRoad.length > 80)) throw new Error();
  if (typeof tollRoad !== 'boolean' || !Array.isArray(notices) || notices.length > routeNoticeKinds.length ||
    !notices.every((notice): notice is RouteNoticeKind => routeNoticeKinds.some(kind => kind === notice))) throw new Error();
  return { tollRoad, notices: [...new Set<RouteNoticeKind>(notices)], ...(mainRoad === undefined ? {} : { mainRoad }),
    ...(roadSource === undefined ? {} : { roadSource }) };
}
export function decodeRoute(value: unknown): RouteResult {
  try {
    const v = object(value);
    const feature = object(v.geometry);
    const geometry = object(feature.geometry);
    if (feature.type !== 'Feature' || !['LineString', 'MultiLineString'].includes(String(geometry.type)) ||
      !Array.isArray(geometry.coordinates)) throw new Error();
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
    if (!lines.length) throw new Error();
    const normalized = lines.map((line: unknown) => {
      if (!Array.isArray(line) || line.length < 2) throw new Error();
      return line.map(point => [...normalizeCoordinate(point)]);
    });
    const bounds = normalizeBounds(v.bounds);
    const [west, south] = bounds.southwest; const [east, north] = bounds.northeast;
    for (const line of normalized) for (const [lng, lat] of line) {
      if (lat! < south || lat! > north || (west <= east ? lng! < west || lng! > east : lng! < west && lng! > east)) throw new Error();
    }
    const circles = readTurns((feature.properties as { vimaCircles?: unknown } | null)?.vimaCircles).filter(s => s.turn === 'circle');
    const turns = readTurns((feature.properties as { vimaTurns?: unknown } | null)?.vimaTurns);
    // Reconstruct an allowlist; raw provider metadata/properties never pass into Vima.
    return {
      geometry: { type: 'Feature', properties: { ...(turns.length ? {vimaTurns: JSON.stringify(turns)} : {}), ...(circles.length ? {vimaCircles: JSON.stringify(circles)} : {}) }, geometry: geometry.type === 'LineString'
        ? { type: 'LineString', coordinates: normalized[0]! } : { type: 'MultiLineString', coordinates: normalized } },
      bounds, distanceMeters: number(v.distanceMeters), durationSeconds: number(v.durationSeconds),
      ...(v.conditions === undefined ? {} : { conditions: routeConditions(v.conditions) }),
      ...(v.trafficDurationSeconds === undefined ? {} : { trafficDurationSeconds: number(v.trafficDurationSeconds) }),
    };
  } catch { throw new GeospatialError('invalid_result'); }
}
