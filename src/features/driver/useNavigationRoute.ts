import { useEffect, useRef, useState } from 'react';
import type { GeospatialClient } from '../../services/geospatial/client';
import type { DriverState } from '../../services/matching/contracts';
import type { RouteFeature } from '../../map/routeGeometry';
import { deviationGuard, nearPath, followsStops } from './navigation';
import { distanceMeters } from '../../services/geospatial/placeIdentity';

export function useNavigationRoute(state: DriverState | undefined, original: RouteFeature | undefined,
  active: boolean, calculate?: GeospatialClient['route']) {
  const a = state?.assignment;
  const fix = state?.location;
  const destination = a?.state === 'ASSIGNED' ? a.pickup.coordinate :
    a?.state === 'IN_PROGRESS' ? a.journey?.destination.coordinate : undefined;
  const key = a && destination ? JSON.stringify([state.accountId, a.value.id, a.state, a.lifecycle?.completedStops, destination]) : '';
  const [result, setResult] = useState<{key:string; route?: RouteFeature; seconds?: number; status?:string}>();
  const local = result?.key === key ? result : undefined;
  const route = local?.route ?? original;
  const guard = useRef(deviationGuard());
  const pending = useRef<AbortController | undefined>(undefined);
  const latest = useRef(fix);
  useEffect(() => {
    guard.current = deviationGuard();
  }, [key]);
  useEffect(() => () => {
    pending.current?.abort(); pending.current = undefined;
  }, [key, active, calculate]);
  useEffect(() => {
    latest.current = fix;
    if (!key || !calculate || !active || !route || !a || !destination || !fix) return;
    let currentEffect = true;
    const report = (status?: string) => {
      void Promise.resolve().then(() => {
        if (currentEffect) setResult({key, route: local?.route, seconds: local?.seconds, status});
      });
    };
    const cancelReport = () => { currentEffect = false; };
    const decision = guard.current(route, fix, Date.now());
    if ((decision === 'wait' || (local?.status === 'Recalculando…' && decision !== 'on-route' && decision !== 'reroute')) && !pending.current && local?.status !== 'Fuera de ruta · Sin guía') {
      report('Fuera de ruta · Sin guía'); return cancelReport;
    }
    if (decision === 'on-route') {
      pending.current?.abort(); pending.current = undefined;
      if (local?.status) report();
      return cancelReport;
    }
    const stops = a.state === 'IN_PROGRESS' ? a.stops.slice(a.lifecycle.completedStops).map(stop => stop.coordinate) : [];
    if (pending.current || decision !== 'reroute' || (!stops.length && distanceMeters(fix.coordinate, destination) < 60)) return;
    const controller = new AbortController();
    pending.current = controller;
    report('Recalculando…');
    void calculate({origin: fix.coordinate, destination, stops},controller.signal).then(response => {
      if (controller.signal.aborted) return;
      const current = latest.current;
      const geometry = response.geometry.geometry;
      const end = geometry.type === 'LineString' ? geometry.coordinates.at(-1) : geometry.coordinates.at(-1)?.at(-1);
      const start = geometry.type === 'LineString' ? geometry.coordinates[0] : geometry.coordinates[0]?.[0];
      if (!start || distanceMeters(fix.coordinate,[start[0]!,start[1]!]) > 60 || !followsStops(response.geometry, stops) ||
        !current || current.receivedAt < fix.receivedAt || Date.now()-current.receivedAt >= 10000 || current.receivedAt > Date.now()+2000 || !nearPath(response.geometry,current.coordinate,40) ||
        !end || distanceMeters(destination,[end[0]!,end[1]!]) > 100) throw new Error('route_mismatch');
      setResult({key, route: response.geometry, seconds: response.trafficDurationSeconds ?? response.durationSeconds});
    }).catch(() => {
      if (!controller.signal.aborted) setResult({key, route:local?.route, seconds:local?.seconds, status:'Fuera de ruta · Sin guía'});
    }).finally(() => { if (pending.current === controller) pending.current = undefined; });
    return cancelReport;
  }, [key, active, calculate, route, fix, a, destination, local]);
  const minutes = a?.state === 'ASSIGNED' ? a.value.etaMinutes : a?.preview?.minutes;
  return {route, seconds: local?.seconds ?? (minutes ? minutes * 60 : undefined), status: active && calculate ? local?.status : undefined};
}
