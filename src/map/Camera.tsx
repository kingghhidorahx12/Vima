import { Camera as NativeCamera, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { useMotionPolicy } from '../motion/ReducedMotion';
import { motionTimings } from '../motion/timing';
import { cameraBounds, type CameraTarget, type ApprovedCameraMotion, type MapPadding } from './models';
export type { CameraTarget, ApprovedCameraMotion } from './models';
export type CameraMode = 'automatic' | 'search-locked' | 'user-controlled';
export interface RecenterIntent {
  readonly coordinate: readonly [number, number]; readonly sequence: number; readonly zoom?: number;
}
export interface RouteFitIntent { readonly coordinates: readonly (readonly [number, number])[]; readonly sequence: number; readonly padding?: MapPadding }

export function Camera({ target, motion, mode = 'automatic', recenter, recenterPadding, fitRoute, northRequest,
  ready = true, initialTarget }: {
  target?: CameraTarget; motion?: ApprovedCameraMotion; mode?: CameraMode; recenter?: RecenterIntent;
  recenterPadding?: MapPadding; fitRoute?: RouteFitIntent; northRequest?: number;
  /** Driver bootstrap only; Passenger intents retain their existing lifecycle. */
  ready?: boolean; initialTarget?: CameraTarget;
}) {
  const ref = useRef<CameraRef>(null);
  const { allowCameraAnimation } = useMotionPolicy();
  // Read the latest viewport at an explicit recenter without refitting on sheet changes during Search.
  const currentPadding = useRef(recenterPadding ?? target?.padding);
  useEffect(() => { currentPadding.current = recenterPadding ?? target?.padding; }, [target, recenterPadding]);
  useEffect(() => {
    if (!ready || !target || mode !== 'automatic') return;
    const { padding, zoom, pitch, bearing } = target;
    const options = { padding, zoom, pitch, bearing };
    const stop = target.center
      ? { ...options, center: [...target.center] as [number, number] }
      : { ...options, bounds: cameraBounds(target.bounds ? [target.bounds.southwest, target.bounds.northeast] : target.coordinates!) };
    void ref.current?.setStop({ ...stop, ...(allowCameraAnimation && motion ? motion : { duration: 0 }) });
  }, [target, motion, allowCameraAnimation, mode, ready]);
  useEffect(() => {
    if (!recenter) return;
    void ref.current?.setStop({ center: [...recenter.coordinate] as [number, number],
      ...(recenter.zoom === undefined ? {} : { zoom: recenter.zoom }),
      padding: currentPadding.current,
      ...(allowCameraAnimation ? { duration: motionTimings.map.duration, easing: 'ease' as const } : { duration: 0 }) });
  }, [recenter, allowCameraAnimation]);
  const fittedSequence = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!fitRoute || mode === 'search-locked' || fittedSequence.current === fitRoute.sequence) return;
    fittedSequence.current = fitRoute.sequence;
    void ref.current?.setStop({ bounds: cameraBounds(fitRoute.coordinates), padding: fitRoute.padding ?? target?.padding,
      ...(allowCameraAnimation ? { duration: motionTimings.map.duration, easing: 'ease' as const } : { duration: 0 }) });
  }, [fitRoute, target, mode, allowCameraAnimation]);
  const appliedNorthRequest = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (northRequest === undefined || appliedNorthRequest.current === northRequest) return;
    appliedNorthRequest.current = northRequest;
    // Compass action only: preserve center, zoom, pitch and both kinds of fit padding.
    void ref.current?.setStop({ bearing: 0,
      ...(allowCameraAnimation ? { duration: motionTimings.map.duration, easing: 'ease' as const } : { duration: 0 }) });
  }, [northRequest, allowCameraAnimation]);
  const [initial] = useState(() => initialTarget ? { padding: initialTarget.padding, zoom: initialTarget.zoom,
    pitch: initialTarget.pitch, bearing: initialTarget.bearing,
    ...(initialTarget.center ? { center: [...initialTarget.center] as [number, number] }
      : { bounds: cameraBounds(initialTarget.bounds ? [initialTarget.bounds.southwest, initialTarget.bounds.northeast] : initialTarget.coordinates!) }) } : undefined);
  return <NativeCamera ref={ref} initialViewState={initial} />;
}
