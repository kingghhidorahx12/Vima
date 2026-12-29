import { vehiclePaint } from './vehiclePaint';
import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import { useEffect, useRef } from 'react';
import Animated, { cancelAnimation, useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import { useVimaTheme } from '../design/themes';
import { useMotionPolicy } from '../motion/ReducedMotion';
import { fadeTo } from '../motion/helpers';
import { motionTimings } from '../motion/timing';
import { useVehicleMotion } from './useVehicleMotion';
import { createVehicleMotion, validHeading, type DriverVehicleSample } from './vehicleMotion';
import type { DriverState } from '../services/matching/contracts';
import { useFreshVehicleLocation } from './useFreshVehicleLocation';

const AnimatedSource = Animated.createAnimatedComponent(GeoJSONSource);
const approvedVehicle = require('../../assets/driver/vehicle-approved.png');
const images = {
  'vima-drive-blue': require('../../assets/driver/navigation-sedan.png'),
  'vima-drive-white': require('../../assets/driver/navigation-sedan-white.png'),
  'vima-drive-black': require('../../assets/driver/navigation-sedan-black.png'),
  'vima-drive-gray': require('../../assets/driver/navigation-sedan-gray.png'),
  'vima-drive-silver': require('../../assets/driver/navigation-sedan-silver.png'),
  'vima-drive-red': require('../../assets/driver/navigation-sedan-red.png'),
  'vima-drive-wine': require('../../assets/driver/navigation-sedan-wine.png'),
  'vima-drive-green': require('../../assets/driver/navigation-sedan-green.png'),
  'vima-drive-yellow': require('../../assets/driver/navigation-sedan-yellow.png'),
  'vima-drive-orange': require('../../assets/driver/navigation-sedan-orange.png'),
  'vima-drive-brown': require('../../assets/driver/navigation-sedan-brown.png'),
  'vima-drive-gold': require('../../assets/driver/navigation-sedan-gold.png'),
  'vima-drive-violet': require('../../assets/driver/navigation-sedan-violet.png'),
  'vima-drive-pink': require('../../assets/driver/navigation-sedan-pink.png'),
  'vima-drive-cyan': require('../../assets/driver/navigation-sedan-cyan.png'),
  'vima-driver-light': approvedVehicle, 'vima-driver-dark': approvedVehicle };
export function drivingArtwork(color?:string) {
  return images[`vima-drive-${vehiclePaint(color)}`];
}
const motion = createVehicleMotion(() => { 'worklet'; return false; });
const empty = JSON.stringify({ type: 'FeatureCollection', features: [] });

/** Native GeoJSON updates at the existing vehicle cadence; no React frame updates. */
export function DriverVehicleMarker({ pinned, color, driving, location, sequence, online = true }: {
  pinned?:boolean; color?: string; driving?: boolean; location?: DriverState['location']; sequence: number; online?: boolean;
}) {
  return <VehicleMarker pinned={pinned} color={color} driving={driving} location={location} sequence={sequence} online={online} essential />;
}

/** Approved north-facing PNG: 30×50 canvas, ~21×46 silhouette without distortion; Metro @2x/@3x. */
export function VehicleMarker({ pinned, color, driving, location: incoming, sequence, online = true, essential = false, id = 'driver-vehicle' }: {
  location?: DriverState['location']; sequence: number; online?: boolean; driving?: boolean; essential?: boolean; pinned?:boolean; color?: string; id?: string;
}) {
  const location = useFreshVehicleLocation(incoming);
  const theme = useVimaTheme(); const { reducedMotion } = useMotionPolicy();
  const sample = useSharedValue<DriverVehicleSample | null>(null);
  const pulse = useSharedValue(1);
  const acquired = useRef(false); const reconnect = useRef(false);
  const lastSample = useRef('');
  const accepted = useRef<{ sequence: number; captured: number } | null>(null);
  const lng = location?.coordinate[0]; const lat = location?.coordinate[1]; const heading = location?.heading; const captured = location?.receivedAt;
  useEffect(() => { if (!online) reconnect.current = true; }, [online]);
  useEffect(() => {
    if (lng === undefined || lat === undefined) { sample.set(null); acquired.current = false; lastSample.current = ''; return; }
    if (accepted.current && (sequence < accepted.current.sequence || captured! < accepted.current.captured)) return;
    const key = JSON.stringify([lng, lat, heading, captured]);
    if (lastSample.current === key) return;
    lastSample.current = key;
    accepted.current = { sequence, captured: captured! };
    sample.set({ coordinate: [lng, lat], heading: validHeading(heading) ? heading : null, sequence, reconnected: reconnect.current });
    reconnect.current = false;
    if (!acquired.current) {
      acquired.current = true; pulse.set(reducedMotion ? 1 : 0);
      if (!reducedMotion) pulse.set(fadeTo(1, motionTimings.map));
    }
  }, [lng, lat, heading, captured, sequence, sample, pulse, reducedMotion]);
  useEffect(() => () => cancelAnimation(pulse), [pulse]);
  const pose = useVehicleMotion(sample, motion, { driver: true, essential });
  const animatedProps = useAnimatedProps(() => ({ data: pose.get() ? JSON.stringify({ type: 'Feature',
    properties: { heading: pose.get()!.heading, acquisition: reducedMotion ? 1 : pulse.get() },
    geometry: { type: 'Point', coordinates: pose.get()!.coordinate } }) : empty }));
  return <><Images images={images} /><AnimatedSource id={`${id}-source`} data={empty} animatedProps={animatedProps}>
    <Layer id={`${id}-acquisition`} type="circle" paint={{
      'circle-radius': ['interpolate', ['linear'], ['get', 'acquisition'], 0, 29, 1, 32],
      'circle-color': theme.roles.positive,
      'circle-opacity': ['interpolate', ['linear'], ['get', 'acquisition'], 0, 0.05, 1, 0],
    }} />
    <Layer id={id} type="symbol" paint={{'icon-opacity':pinned?0:1}} filter={['!=', ['get', 'heading'], null]} layout={{ 'icon-image': driving ? 'vima-drive-'+vehiclePaint(color) : `vima-driver-${theme.name}`, 'icon-size': driving ? 1.18 : 1,
      'icon-anchor': 'center', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-pitch-alignment': 'viewport', 'icon-rotation-alignment': driving ? 'viewport' : 'map', 'icon-rotate': driving ? 0 : ['get', 'heading'] }} />
    <Layer id={`${id}-unoriented`} type="symbol" paint={{'icon-opacity':pinned?0:1}} filter={['==', ['get', 'heading'], null]}
      layout={{ 'icon-image': driving ? 'vima-drive-'+vehiclePaint(color) : `vima-driver-${theme.name}`, 'icon-size': driving ? 1.18 : 1, 'icon-anchor': 'center', 'icon-allow-overlap': true,
        'icon-ignore-placement': true, 'icon-rotation-alignment': 'viewport' }} />
  </AnimatedSource></>;
}
