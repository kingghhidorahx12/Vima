import { useEffect, useState } from 'react';
import { AppState, Image, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { visualTokens as t } from '../design/tokens';
import { useMotionPolicy } from './ReducedMotion';
import { motionEasings } from './timing';
import { motionTokens as m } from './tokens';
import { useVimaTheme } from '../design/themes';

export interface SearchCycle {
  readonly progress: SharedValue<number>;
  readonly running: boolean;
  readonly foreground: boolean;
}

/** The one decorative clock shared by input glow and matching rings. */
export function useSearchCycle(visible: boolean): SearchCycle {
  const policy = useMotionPolicy();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const cycle = useSharedValue(0);
  const running = visible && foreground && policy.allowDecorativeLoops;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    cancelAnimation(cycle);
    cycle.set(0);
    if (running) cycle.set(withRepeat(withTiming(1, {
      duration: m.durationsMs.searchCycle, easing: (value) => { 'worklet'; return value; }, reduceMotion: ReduceMotion.System,
    }), -1));
    return () => cancelAnimation(cycle);
  }, [cycle, running]);
  return { progress: cycle, running, foreground };
}

/** Two matching rings maximum, driven by the shared clock. */
export function SearchPulse({ visible, expanded, cycle }: { visible: boolean; expanded: boolean; cycle: SearchCycle }) {
  const policy = useMotionPolicy();
  const theme = useVimaTheme();
  const expansion = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(expansion);
    expansion.set(policy.reducedMotion || !visible || !cycle.foreground ? 0 : withTiming(expanded ? 1 : 0,
      // Linear clock only: ring() applies the approved state curve exactly once.
      { duration: m.durationsMs.map, easing: (value) => { 'worklet'; return value; }, reduceMotion: ReduceMotion.System }));
    return () => cancelAnimation(expansion);
  }, [expanded, expansion, cycle.foreground, policy.reducedMotion, visible]);
  const first = useAnimatedStyle(() => ring(expanded ? expansion.get() : cycle.progress.get(), cycle.running && visible));
  const second = useAnimatedStyle(() => ring((cycle.progress.get() + 1 / m.interactionRules.searchPulseMaxRings) % 1, cycle.running && visible));
  return <View accessible={false} pointerEvents="none" style={styles.area}>
    <View style={styles.rings}>
      <Animated.View style={[styles.ring, { backgroundColor: theme.roles.positiveWash, borderColor: theme.roles.positiveStrong }, first]} />
      <Animated.View style={[styles.ring, { backgroundColor: theme.roles.positiveWash, borderColor: theme.roles.positiveStrong }, second]} />
      <View style={[styles.vehicle, { backgroundColor: '#07483F', borderColor: theme.roles.passengerPanel }]}>
        <Image source={require('../../assets/driver/vehicle-approved.png')} accessible={false} fadeDuration={0}
          style={{width:27,height:42,transform:[{rotate:'25deg'}]}} resizeMode="contain" /></View>
    </View>
  </View>;
}

export function SearchInputGlow({ cycle }: { cycle: SearchCycle }) {
  const theme = useVimaTheme();
  const halo = useAnimatedStyle(() => {
    const breath = cycle.running ? 1 - Math.abs(cycle.progress.get() * 2 - 1) : 0;
    return { opacity: 0.18 + breath * 0.05 };
  });
  return <Animated.View testID="passenger-home-search-glow" pointerEvents="none" style={[styles.inputGlow,
    { backgroundColor: theme.roles.positiveWash,
      boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 6, spreadDistance: 0, color: theme.roles.positive }] },
    styles.homeGlow, halo]} />;
}
function ring(progress: number, animate: boolean) {
  'worklet';
  const eased = motionEasings.state(progress);
  return { opacity: animate ? m.interactionRules.searchPulseOpacityFrom * (1 - eased) : 0,
    transform: [{ scale: animate ? m.interactionRules.searchPulseScaleFrom +
      (m.interactionRules.searchPulseScaleTo - m.interactionRules.searchPulseScaleFrom) * eased : 1 }] };
}
const size = t.components.iconSizesPx[2]! * 4;
const styles = StyleSheet.create({
  inputGlow: { ...StyleSheet.absoluteFill, borderRadius: t.radii.pillPx },
  homeGlow: { borderRadius: 24 },
  area: { alignItems: 'center', justifyContent: 'center', padding: t.spacing.scalePx[2] },
  rings: { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
  ring: { ...StyleSheet.absoluteFill, borderRadius: t.radii.pillPx, borderWidth: t.borders.standardWidthPx },
  vehicle: { width: size / 2, height: size / 2, borderRadius: t.radii.pillPx,
    alignItems: 'center', justifyContent: 'center', borderWidth: t.borders.standardWidthPx },
});
