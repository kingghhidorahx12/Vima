import { freshFix } from '../../services/location/freshFix.ts';
import type { DriverLocationSample, DriverLocationSubscription } from '../../dev/driver/locationSession.ts';
import type { DriverState } from '../../services/matching/contracts.ts';

export function previewFix(sample: DriverLocationSample, now = Date.now()): DriverState['location'] {
  const {longitude, latitude, heading, accuracy} = sample.coords;
  if (!freshFix(sample.timestamp,accuracy ?? null,now) || !Number.isFinite(longitude) || Math.abs(longitude)>180 ||
      !Number.isFinite(latitude) || Math.abs(latitude)>90) return;
  return {coordinate:[longitude,latitude],receivedAt:Math.floor(sample.timestamp),
    ...(heading != null && heading >= 0 && heading < 360 ? {heading} : {})};
}

// No API client, permission prompt or availability mutation in this observer.
export function observePreview(granted: () => Promise<boolean>,
  watch: (emit: (sample:DriverLocationSample)=>void, fail:()=>void) => Promise<DriverLocationSubscription>,
  update: (sample:DriverLocationSample)=>void) {
  let stopped=false, generation=0;
  let sub: DriverLocationSubscription | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = async () => {
    const id = ++generation;
    const current = () => !stopped && generation === id;
    const fail = () => {
      if (!current()) return;
      generation++; sub?.remove(); sub=undefined;
      timer=setTimeout(start,10000);
    };
    try {
      if (!await granted() || !current()) return;
      const created = await watch(sample => { if (current()) update(sample); }, fail);
      if (current()) sub=created; else created.remove();
    } catch { fail(); }
  };
  void start();
  return () => { stopped=true; clearTimeout(timer); sub?.remove(); };
}
