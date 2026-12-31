import { freshFix } from './freshFix';
import * as Location from 'expo-location';
import type { PassengerGateway, Place } from '../../features/passenger/model';
import type { GeospatialClient } from '../geospatial/client';
import { GeospatialError } from '../geospatial/contracts';

function ensureActive(signal?: AbortSignal) {
  if (signal?.aborted) throw new GeospatialError('cancelled');
}

/** Foreground, one-shot location. A denial/failure leaves manual entry available. */
export async function locateCoordinates(signal?: AbortSignal, unavailable?: Parameters<PassengerGateway['locate']>[1]): Promise<Place | null> {
  ensureActive(signal);
  const existing=await Location.getForegroundPermissionsAsync?.();
  ensureActive(signal);
  const permission = existing?.granted || existing?.status==='denied' ? existing : await Location.requestForegroundPermissionsAsync();
  ensureActive(signal);
  // Android approximate access cannot supply the precision required for pickup.
  if (!permission.granted || permission.android?.accuracy === 'coarse') {
    unavailable?.('permission');
    return null;
  }
  if (Location.hasServicesEnabledAsync && !await Location.hasServicesEnabledAsync()) {
    ensureActive(signal);
    unavailable?.('services');
    return null;
  }
  ensureActive(signal);
  let imprecise = false;
  const acceptable=(fix:Location.LocationObject|null):fix is Location.LocationObject=>!!fix &&
    freshFix(fix.timestamp,fix.coords.accuracy) && Number.isFinite(fix.coords.longitude) &&
    Number.isFinite(fix.coords.latitude) && Math.abs(fix.coords.longitude)<=180 && Math.abs(fix.coords.latitude)<=90;
  // A first coarse sample is common indoors. Keep listening until an accurate fix or the deadline.
  const result=await new Promise<Location.LocationObject|null>(resolve=>{
    let subscription:Location.LocationSubscription|undefined;
    let done=false;
    let cachedPending = !!Location.getLastKnownPositionAsync;
    let watchFailed = false;
    const finish=(fix:Location.LocationObject|null)=>{
      if(done) return;
      done=true;
      clearTimeout(timer);
      signal?.removeEventListener?.('abort',cancel);
      subscription?.remove();
      resolve(fix);
    };
    const cancel=()=>finish(null);
    const failWatch=()=>{ watchFailed = true; if (!cachedPending) finish(null); };
    const timer=setTimeout(cancel,12000);
    signal?.addEventListener?.('abort',cancel);
    // A very recent cached fix can avoid waiting for the first new GPS sample.
    // Race it with the watcher and apply the same accuracy and coordinate checks.
    if (Location.getLastKnownPositionAsync) {
      void Location.getLastKnownPositionAsync({ maxAge: 5000, requiredAccuracy: 50 })
        .then(fix => {
          cachedPending = false;
          if (acceptable(fix) && Date.now() - fix.timestamp <= 5000) finish(fix);
          else if (watchFailed) finish(null);
        }, () => { cachedPending = false; if (watchFailed) finish(null); });
    }
    if(!Location.watchPositionAsync){
      void Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High}).then(f=>{ if (acceptable(f)) finish(f); else failWatch(); },failWatch);
      return;
    }
    void Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:1000,distanceInterval:0},
      fix=>{if(acceptable(fix)) finish(fix); else imprecise=true;},failWatch).then(sub=>{if(done)sub.remove();else subscription=sub;},failWatch);
  });
  ensureActive(signal);
  if (!result) { unavailable?.(imprecise ? 'accuracy' : 'timeout'); return null; }
  const { coords } = result;
  ensureActive(signal);
  const { longitude, latitude } = coords;
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) return null;
  return { id: `current-location:${longitude}:${latitude}`, name: 'Tu ubicación actual', address: '',
    coordinate: [longitude, latitude] };
}

export async function locateCurrentPlace(signal?: AbortSignal, reverse?: GeospatialClient['reverseGeocode']): Promise<Place | null> {
  const place = await locateCoordinates(signal);
  if (!place) return null;
  const [longitude, latitude] = place.coordinate;
  const coords = { longitude, latitude };
  let address = '';
  try {
    if (reverse) address = (await reverse([coords.longitude, coords.latitude], signal))?.address ?? '';
    else {
      const [reference] = await Location.reverseGeocodeAsync(coords);
      if (reference) address = [reference.street, reference.streetNumber, reference.district, reference.city].filter(Boolean).join(', ');
    }
  } catch { /* Coordinates remain useful when the device geocoder has no address. */ }
  ensureActive(signal);
  return { ...place, address };

}
