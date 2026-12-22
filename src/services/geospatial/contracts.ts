import type { Bounds, Coordinate } from '../../map/models.ts';
import type { RouteFeature } from '../../map/routeGeometry.ts';
import type { PlaceImageRef } from './placeMedia.ts';

export interface PlaceSuggestion {
  readonly id: string; readonly name: string; readonly address: string;
  /** Stable Vima identity; never a raw provider response or session choice ID. */
  readonly canonicalId?: string;
  readonly distanceMeters?: number;
  readonly kind?: 'action';
  readonly provenance?: 'provider' | 'vima-local' | 'contribution'; readonly category?: string;
  readonly regionId?: string;
  readonly image?: PlaceImageRef;
}
export interface ResolvedPlace extends PlaceSuggestion { readonly coordinate: Coordinate }
export const routeNoticeKinds = ['traffic', 'accident', 'works', 'laneClosed', 'roadClosed', 'hazard', 'incident'] as const;
export type RouteNoticeKind = typeof routeNoticeKinds[number];
export interface RouteConditions {
  readonly tollRoad: boolean;
  readonly mainRoad?: string;
  readonly roadSource?: 'openstreetmap';
  readonly notices: readonly RouteNoticeKind[];
}
export interface RouteResult {
  readonly conditions?: RouteConditions;
  readonly geometry: RouteFeature;
  readonly bounds: Bounds;
  readonly distanceMeters: number;
  /** Travel time without traffic; seconds. */
  readonly durationSeconds: number;
  readonly trafficDurationSeconds?: number;
}
export interface RouteRequest {
  readonly origin: Coordinate; readonly destination: Coordinate; readonly stops: readonly Coordinate[];
}
export type GeospatialErrorCode = 'map_unavailable' | 'search_unavailable' | 'route_unavailable' |
  'geocoding_unavailable' | 'no_result' | 'timeout' | 'invalid_result' | 'network_recoverable' | 'cancelled';
export class GeospatialError extends Error {
  readonly code: GeospatialErrorCode;
  constructor(code: GeospatialErrorCode) { super(code); this.name = 'GeospatialError'; this.code = code; }
}
export interface PlacesSession {
  autocomplete(input: string, signal?: AbortSignal, bias?: Coordinate): Promise<readonly PlaceSuggestion[]>;
  search(input: string, signal?: AbortSignal, bias?: Coordinate): Promise<readonly PlaceSuggestion[]>;
  followUp(id: string, signal?: AbortSignal, bias?: Coordinate): Promise<readonly PlaceSuggestion[]>;
  resolve(id: string, signal?: AbortSignal): Promise<ResolvedPlace>;
  close(signal?: AbortSignal): Promise<void>;
}
