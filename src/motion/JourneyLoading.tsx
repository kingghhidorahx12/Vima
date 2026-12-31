import { View, StyleSheet } from 'react-native';
import { useEffect } from 'react';
import { useMotionActive } from './useMotionActive';
import { useMotionPolicy } from './ReducedMotion';
import { motionTimings } from './timing';
import { moveTo } from './helpers';
import Animated, { useAnimatedStyle, withRepeat, useSharedValue, cancelAnimation } from 'react-native-reanimated';
import { useVimaTheme } from '../design/themes';
import { VimaText } from '../design/primitives';

/** The three strokes of the mark stay visible with motion disabled. */
export function VimaBusy({ color, once = false }: {color:string; once?:boolean}) {
  const policy = useMotionPolicy();
  const running = useMotionActive() && policy.allowDecorativeLoops;
  const phase = useSharedValue(0);
  useEffect(() => {
    phase.set(0);
    if (running) {
      const wave = moveTo(1, false, {...motionTimings.state, duration:850});
      phase.set(once ? wave : withRepeat(wave,-1,true));
    }
    return () => cancelAnimation(phase);
  },[running,phase,once]);
  const left = useAnimatedStyle(()=>({opacity:running ? 1-phase.get()*0.68 : 1}));
  const center = useAnimatedStyle(()=>({opacity:running ? 1-Math.abs(phase.get()-0.5)*1.2 : 1}));
  const right = useAnimatedStyle(()=>({opacity:running ? 0.32+phase.get()*0.68 : 1}));
  return <View testID="vima-busy" accessible={false} style={styles.mark}>
    <Animated.View style={[styles.stroke,{backgroundColor:color,transform:[{rotate:'-36deg'}]},left]} />
    <Animated.View style={[styles.seed,{backgroundColor:color},center]} />
    <Animated.View style={[styles.stroke,{backgroundColor:color,transform:[{rotate:'36deg'}]},right]} />
  </View>;
}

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
    transform: [{ translateX: running ? (phase.get() - 0.5) * 110 : 0 }],
  }));
  return <View accessible accessibilityState={{ busy: true }} accessibilityLabel={label}
    accessibilityLiveRegion="polite" style={styles.status}>
    <View pointerEvents="none" style={styles.road}>
      <View style={[styles.line, { backgroundColor: roles.positiveStrong }]} />
      <View style={[styles.stop,{left:0,borderColor:roles.positiveStrong,backgroundColor:roles.passengerPanel}]} />
      <View style={[styles.stop,{right:0,borderColor:roles.mapPlaces,backgroundColor:roles.passengerPanel}]} />
      <Animated.View style={[styles.dot,{backgroundColor:roles.positiveStrong,borderColor:roles.passengerPanel}, travel]}>
        <View style={styles.headlight} />
      </Animated.View>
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
  mark:{width:24,height:22,flexDirection:'row',alignItems:'center',justifyContent:'center'},
  stroke:{width:5,height:17,borderRadius:3},
  seed:{width:6,height:6,borderRadius:3,marginBottom:10},
  road:{width:154,height:24,alignItems:'center',justifyContent:'center'},
  line:{position:'absolute',width:144,height:3,borderRadius:2,opacity:0.35},
  stop:{position:'absolute',height:11,width:11,borderRadius:6,borderWidth:3},
  dot:{width:26,height:17,borderRadius:7,borderWidth:2,alignItems:'center',justifyContent:'center'},
  headlight:{width:10,height:7,borderRadius:2,backgroundColor:'#FFFFFF'},
  lines:{gap:7},
});
