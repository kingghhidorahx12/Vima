import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { distanceMeters } from '../services/geospatial/placeIdentity';
import { routeProgress } from './remainingRoute';
import type { Coordinate } from './models';
import type { RouteFeature } from './routeGeometry';

// Presentation only. A nearby street or the start of a loop cannot trigger arrival.
export function approachMeters(route: RouteFeature, fix: Coordinate, target: Coordinate) {
  const direct = distanceMeters(fix, target);
  if (direct > 80) return;
  const progress = routeProgress(route, fix);
  if (!progress || progress.remaining > 80) return;
  return Math.ceil(Math.max(direct, progress.remaining));
}

export function useApproach(route?: RouteFeature, fix?: Coordinate, time?: number, target?: Coordinate) {
  const fresh = useNavigationFix(time);
  const meters = useMemo(() => route && fix && target ? approachMeters(route, fix, target) : undefined,
    [route, fix, target]);
  return fresh ? meters : undefined;
}

export function useNavigationFix(time?: number) {
  const subscribe = useCallback((notify: () => void) => {
    if (!time) return () => {};
    const timer = setTimeout(notify, Math.max(0, time + 10000 - Date.now()));
    const change = AppState.addEventListener('change', notify);
    return () => { clearTimeout(timer); change.remove(); };
  }, [time]);
  const current = useCallback(() => {
    const now = Date.now();
    return !!time && time <= now + 5000 && now - time < 10000;
  }, [time]);
  return useSyncExternalStore(subscribe, current, current);
}
