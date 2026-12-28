import { freshFix } from './freshFix';
import * as Location from 'expo-location';
import type { Place } from '../../features/passenger/model';
import type { GeospatialClient } from '../geospatial/client';
import { GeospatialError } from '../geospatial/contracts';

function ensureActive(signal?: AbortSignal) {
  if (signal?.aborted) throw new GeospatialError('cancelled');
}

/** Foreground, one-shot location. A denial/failure leaves manual entry available. */
export async function locateCoordinates(signal?: AbortSignal): Promise<Place | null> {
  ensureActive(signal);
  const permission = await Location.requestForegroundPermissionsAsync();
  ensureActive(signal);
  if (!permission.granted) return null;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const result = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    new Promise<null>(resolve => { timeout = setTimeout(() => resolve(null), 12000); }),
  ]).finally(() => clearTimeout(timeout));
  if (!result || !freshFix(result.timestamp, result.coords.accuracy)) return null;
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
