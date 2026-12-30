import { View, StyleSheet } from 'react-native';
import { useEffect } from 'react';
import { useMotionActive } from './useMotionActive';
import { useMotionPolicy } from './ReducedMotion';
import { motionTimings } from './timing';
import { moveTo } from './helpers';
import Animated, { useAnimatedStyle, withRepeat, useSharedValue, cancelAnimation } from 'react-native-reanimated';
import { useVimaTheme } from '../design/themes';
import { VimaText } from '../design/primitives';

/** Indeterminate return journey, never a completion percentage. */
export function JourneyLoading({ label, active = true, once = false }: { label: string; active?: boolean; once?: boolean }) {
  const policy = useMotionPolicy();
  const running = useMotionActive(active) && policy.allowDecorativeLoops;
  const phase = useSharedValue(0);
  useEffect(() => {
    phase.set(0);
    if (running) {
      const sweep = moveTo(1, false, { ...motionTimings.state, duration: 1080 });
      phase.set(once ? sweep : withRepeat(sweep, -1, true));
    }
    return () => cancelAnimation(phase);
  }, [running, phase, once]);
  const { roles } = useVimaTheme();
  const travel = useAnimatedStyle(() => ({
    transform: [{ translateX: running ? (phase.get() - 0.5) * 92 : 0 }],
  }));
  return <View accessible accessibilityState={{ busy: true }} accessibilityLabel={label}
    accessibilityLiveRegion="polite" style={styles.status}>
    <View style={[styles.road, { backgroundColor: roles.positiveWash }]}>
      <View style={[styles.line, { borderColor: roles.positiveStrong }]} />
      <Animated.View style={[styles.dot, { backgroundColor: roles.positiveStrong, borderColor: roles.passengerPanel }, travel]} />
    </View>
    <VimaText variant="bodySmall" style={[styles.caption, { color: roles.textSecondary }]}>{label}</VimaText>
  </View>;
}

export function LoadingLines({ active }: { active: boolean }) {
  const {roles} = useVimaTheme();
  const running = useMotionActive(active);
  const { reducedMotion } = useMotionPolicy();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (running && !reducedMotion) phase.set(moveTo(1, false, motionTimings.scene));
    else phase.set(1);
    return () => cancelAnimation(phase);
  }, [phase, running, reducedMotion]);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.55 + phase.get() * 0.45 }));
  return <Animated.View style={[styles.lines,pulse]}>
    <View style={{width:'62%',height:8,borderRadius:4,backgroundColor:roles.disabledSurface}} />
    <View style={{width:'40%',height:5,borderRadius:4,backgroundColor:roles.border}} />
  </Animated.View>;
}

const styles = StyleSheet.create({
  caption: { textAlign: "center" },
  status:{alignItems:'center',gap:6,paddingVertical:4},
  road:{width:112,height:14,alignItems:'center',justifyContent:'center',borderRadius:8},
  line:{position:'absolute',width:96,borderTopWidth:1,borderStyle:'dashed',opacity:0.55},
  dot:{width:12,height:12,borderRadius:6,borderWidth:2},
  lines:{gap:7},
});
