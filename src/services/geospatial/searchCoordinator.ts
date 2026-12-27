import type { Coordinate } from '../../map/models.ts';
import type { PlaceSuggestion } from './contracts.ts';
import type { VimaLocalPlace } from './localPlaces.ts';
import { normalizeSearchText, placeDistanceFrom, rankRegionalPlaces, rankingReason } from './regionalRanking.ts';

/** In-memory only: personal places and reviewed local catalog appear before the network responds. */
export function createSearchCoordinator(local: readonly VimaLocalPlace[]) {
  const cache = new Map<string, { results: readonly PlaceSuggestion[]; at: number }>();
  const matches = (place: PlaceSuggestion, query: string) => rankingReason(place, query).relevance < 3;
  return {
    remember(query: string, results: readonly PlaceSuggestion[], bias?: Coordinate) {
      const normalized = normalizeSearchText(query); if (!normalized) return;
      const key = JSON.stringify([normalized, bias]);
      cache.delete(key); cache.set(key, { results, at: Date.now() });
      while (cache.size > 20) cache.delete(cache.keys().next().value!);
    },
    visible(query: string, favorites: readonly PlaceSuggestion[], recents: readonly PlaceSuggestion[],
      remote?: readonly PlaceSuggestion[], remoteQuery?: string, bias?: Coordinate): readonly PlaceSuggestion[] {
      const key = normalizeSearchText(query); if (!key) return [];
      const personal = [...favorites, ...recents].filter(place => matches(place, key));
      const entry = cache.get(JSON.stringify([key, bias]));
      const remembered = entry && Date.now() - entry.at < 15_000 ? entry.results : [];
      const compatible = remoteQuery && normalizeSearchText(remoteQuery) === key ? remote ?? [] :
        (remote ?? []).filter(place => matches(place, key));
      const ranked = rankRegionalPlaces([...personal, ...compatible, ...remembered], local, key, bias);
      return bias ? ranked.map(place => {
        const distance = placeDistanceFrom(place, bias);
        return Number.isFinite(distance) ? { ...place, distanceMeters: Math.round(distance) } : place;
      }) : ranked;
    },
    clear() { cache.clear(); },
  };
}
