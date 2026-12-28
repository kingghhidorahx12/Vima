import { useMemo, useState } from 'react';
import type { Coordinate } from './models';
import type { RouteFeature } from './routeGeometry';
import { routeProgress } from './remainingRoute';

export function useRemainingRoute(route?: RouteFeature, fix?: Coordinate, leg?: string) {
  const key = useMemo(() => leg && route ? leg + JSON.stringify(route.geometry) : '', [leg, route]);
  const [previous, remember] = useState<{key: string; meters: number; feature: RouteFeature} | undefined>(undefined);
  const next = useMemo(() => leg && fix && route ? routeProgress(route, fix) : undefined, [leg, fix, route]);
  const last = key && previous?.key === key ? previous : undefined;
  const current = next && (!last || next.meters > last.meters + 0.5) ? next : last;
  if (current && current !== last) remember({ key, meters: current.meters, feature: current.feature });
  else if (!current && previous) remember(undefined);
  return current?.feature ?? route;
}
