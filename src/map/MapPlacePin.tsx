import { MapMarker } from './MapMarker';
import { PinArt, pinColor } from './PinArt';
import { StyleSheet, View } from 'react-native';
import { useEffect, useMemo, useRef } from 'react';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence } from 'react-native-reanimated';
import { visualTokens as t } from '../design/tokens';
import { useMotionPolicy } from '../motion/ReducedMotion';
import { fadeTo } from '../motion/helpers';
import { motionTimings } from '../motion/timing';
import { locationRingFrame, mapPersonality } from '../motion/mapPersonality';
import { pinEntrance } from './pinMotion';
import type { Coordinate } from './models';



/** Shared approved pickup/origin artwork; no Passenger flow dependency. */
export function MapPlacePin({ place, kind, nearby = false, lifted = false, pressed = false, id = `passenger-${kind}-pin` }: {
  place: { coordinate: Coordinate; id?: string; name?: string; address?: string }; kind: 'origin' | 'destination'; id?: string; nearby?: boolean; lifted?: boolean; pressed?: boolean;
}) {
  const color = pinColor(kind === 'origin');
  const { reducedMotion } = useMotionPolicy();
  const entrance = useMemo(() => pinEntrance(reducedMotion), [reducedMotion]);
  const [longitude, latitude] = place.coordinate;
  const entranceKey = lifted ? 'held' : `${longitude},${latitude}`;
  const translateY = useSharedValue(entrance.fromY); const opacity = useSharedValue(0); const accent = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(translateY); cancelAnimation(opacity); cancelAnimation(accent); accent.set(0);
    if (!reducedMotion) accent.set(fadeTo(1, motionTimings.map));
    if (lifted) {
      opacity.set(1);
      translateY.set(reducedMotion ? -32 : fadeTo(-32, entrance.enter));
      return () => { cancelAnimation(translateY); cancelAnimation(accent); };
    }
    if (!pressed) { translateY.set(entrance.fromY); opacity.set(0); }
    translateY.set(reducedMotion ? 0 : withSequence(fadeTo(entrance.settleY, entrance.enter), fadeTo(0, entrance.settle)));
    opacity.set(fadeTo(1, entrance.fade));
    return () => { cancelAnimation(translateY); cancelAnimation(opacity); cancelAnimation(accent); };
  }, [lifted, pressed, accent, entranceKey, reducedMotion, entrance, opacity, translateY]);
  const pulse = useSharedValue(1);
  const pulsed = useRef<string | undefined>(undefined);
  useEffect(() => {
    const key = longitude + '/' + latitude;
    if ((!nearby && !pressed) || reducedMotion || pulsed.current === key) return;
    pulsed.current = key;
    pulse.set(0);
    pulse.set(fadeTo(1, mapPersonality.pulse));
    return () => { cancelAnimation(pulse); pulse.set(1); };
  }, [pressed, nearby, reducedMotion, longitude, latitude, pulse]);
  const expanding = useAnimatedStyle(() => ({
    opacity: 0.65 * (1 - pulse.get()), transform: [{ scale: 0.55 + pulse.get() * 0.45 }],
  }));
  const animated = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateY: translateY.get() }] }));
  const halo = useAnimatedStyle(() => locationRingFrame(accent.get(), !reducedMotion));
  return <MapMarker id={id} coordinate={place.coordinate} anchor={kind === 'origin' ? 'center' : 'bottom'}>
    <Animated.View accessible={false} style={[styles.footprint, kind === 'destination' && {justifyContent:'flex-end'}, animated]}>
      {pressed && !reducedMotion && <Animated.View pointerEvents="none" style={[styles.wave, {bottom:0}, expanding]} />}
      {nearby && <View testID="arrival-beacon" pointerEvents="none" style={[styles.beacon, {bottom:kind==='origin'?1:0}]}>
        <View style={styles.beaconCore} />
        {!reducedMotion && <Animated.View testID="arrival-pulse" style={[styles.wave, expanding]} />}
      </View>}
      <PinArt origin={kind === 'origin'} />
      <Animated.View pointerEvents="none" style={[styles.pinHalo, { borderColor: color, bottom:kind==='origin'?19:0 }, halo]} />
    </Animated.View>
  </MapMarker>;
}
const size = t.components.iconSizesPx[2]!;
const styles = StyleSheet.create({
  beacon: {position:'absolute', width:44, height:44, justifyContent:'center', alignItems:'center'},
  beaconCore: {width:32,height:32,borderRadius:16,backgroundColor:'rgba(0,159,108,0.22)',borderWidth:2,borderColor:'#008861'},
  wave: {position:'absolute', width:44,height:44,borderRadius:22,borderWidth:2,borderColor:'#00C98C'},
  pinHalo: { position: 'absolute', bottom: 0, width: size, height: size / 3, borderWidth: t.borders.standardWidthPx, borderRadius: t.radii.pillPx },
  footprint: { width: 46, height: 46, justifyContent: 'center', alignItems: 'center' },
});
