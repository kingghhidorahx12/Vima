import type { CatalogPoint } from './pointCatalog.ts';
import { distanceMeters, normalizePlaceName } from './placeIdentity.ts';
import { searchPoints } from './pointSearch.ts';

export function reviewQueue(pending: readonly CatalogPoint[], published: readonly CatalogPoint[], query: string, limit: number) {
  const matches = query.trim() ? searchPoints(pending, query) : pending;
  const rows = matches.slice(0, limit).map(item => {
    const name = normalizePlaceName(item.name);
    let nearby: CatalogPoint | undefined;
    let meters = Infinity;
    for (const other of published) {
      if (other.category !== item.category && (!name || normalizePlaceName(other.name) !== name)) continue;
      const distance = distanceMeters(item.coordinate, other.coordinate);
      if (distance <= 50 && distance < meters) {
        nearby = other;
        meters = distance;
      }
    }
    return { item, warning: nearby ? 'Revisa posible duplicado · ' + nearby.name + ' a ' + Math.round(meters) + ' m' : undefined };
  });
  return { rows, count: matches.length };
}
