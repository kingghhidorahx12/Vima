import { useEffect, useMemo, useRef, useState } from 'react';
import { advanceWindow, adjustedMinutes, type ProgressReading } from './arrivalEstimate';
import { remainingEstimate } from './travelDisplay';
import type { RouteFeature } from '../../map/routeGeometry';
import type { Coordinate } from '../../map/models';

export function useArrivalEstimate(leg: string, route?: RouteFeature, point?: Coordinate, timestamp?: number, seconds?: number) {
  const reading = useMemo(() => route && point ? remainingEstimate(route,point,seconds) : undefined, [route,point,seconds]);
  const window = useRef<{leg:string; samples:readonly ProgressReading[]}>({leg:'',samples:[]});
  const [estimate, update] = useState<{leg:string; time:number; minutes:number}>();
  useEffect(() => {
    if (!reading || !timestamp || reading.seconds === undefined || Math.abs(Date.now()-timestamp)>20000) return;
    const samples = advanceWindow(window.current.leg === leg ? window.current.samples : [], {remaining:reading.meters,timestamp});
    window.current = {leg,samples};
    const minutes = adjustedMinutes(samples,reading.seconds);
    if (minutes !== undefined && samples.at(-1)?.timestamp === timestamp)
      update(old => old?.leg === leg && old.time === timestamp && old.minutes === minutes ? old : {leg,time:timestamp,minutes});
  },[leg,reading,timestamp]);
  return reading && estimate && estimate.leg === leg && estimate.time === timestamp ? {...reading,minutes:estimate.minutes} : reading;
}
