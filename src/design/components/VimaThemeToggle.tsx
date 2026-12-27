import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useVimaTheme, useVimaThemeControl } from '../themes';
import { elevationStyle } from '../themes/light';
import { visualTokens as t } from '../tokens';
import { VimaGlyph } from './VimaGlyph';
import { usePressFeedback } from '../../motion/usePressFeedback';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { fadeTo } from '../../motion/helpers';
import { motionTimings } from '../../motion/timing';

export function VimaThemeToggle({ touchSize = 40, segmented = false }: { touchSize?: 40 | 44; segmented?: boolean }) {
  const theme = useVimaTheme(); const control = useVimaThemeControl(); const feedback = usePressFeedback();
  const { reducedMotion } = useMotionPolicy(); const dark = control.name === 'dark';
  const progress = useSharedValue(Number(dark));
  useEffect(() => { progress.set(fadeTo(Number(dark), motionTimings.focus)); return () => cancelAnimation(progress); }, [dark, progress]);
  const sun = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ rotate: `${reducedMotion ? 0 : (1 - progress.get()) * -12}deg` }] }));
  const moon = useAnimatedStyle(() => ({ opacity: 1 - progress.get(), transform: [{ rotate: `${reducedMotion ? 0 : progress.get() * 12}deg` }] }));
  const selector = useAnimatedStyle(() => ({ transform: [{ translateX: reducedMotion ? (dark ? 0 : 40) : (1 - progress.get()) * 40 }] }));
  if (segmented) return <Animated.View style={feedback.style}>
    <Pressable accessibilityRole="button" accessibilityLabel={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      onPress={control.toggleTheme} onPressIn={feedback.onPressIn} onPressOut={feedback.onPressOut}
      style={({ pressed }) => [styles.segmented, { backgroundColor: pressed ? theme.roles.pressedSurface : theme.roles.elevatedSurface }]}>
      <Animated.View pointerEvents="none" style={[styles.selection, { backgroundColor: theme.roles.searchSurface }, selector]} />
      <VimaGlyph name="moon" size={20} color={dark ? theme.roles.searchInk : theme.roles.control} />
      <VimaGlyph name="sun" size={20} color={dark ? theme.roles.control : theme.roles.searchInk} />
    </Pressable>
  </Animated.View>;
  return <Animated.View style={feedback.style}><Pressable accessibilityRole="button"
    hitSlop={2}
    accessibilityLabel={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    onPress={control.toggleTheme} onPressIn={feedback.onPressIn} onPressOut={feedback.onPressOut}
    style={({ pressed }) => [touchSize === 44 ? styles.touchTarget : styles.button,
      { backgroundColor: touchSize === 44 ? 'transparent' : pressed ? theme.roles.pressedSurface : theme.roles.elevatedSurface }]}>
    {touchSize === 44 ? <View pointerEvents="none" style={[styles.button, styles.surface, { backgroundColor: theme.roles.elevatedSurface }]} /> : null}
    <Animated.View accessible={false} pointerEvents="none" style={[styles.icon, sun]}><VimaGlyph name="sun" color={theme.roles.control} /></Animated.View>
    <Animated.View accessible={false} pointerEvents="none" style={[styles.icon, moon]}><VimaGlyph name="moon" color={theme.roles.control} /></Animated.View>
  </Pressable></Animated.View>;
}
const styles = StyleSheet.create({
  segmented: { width: 88, height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
    justifyContent: 'space-between', borderRadius: 22, ...elevationStyle('level1', t.colors.carbon) },
  selection: { position: 'absolute', left: 4, top: 4, width: 40, height: 36, borderRadius: 18 },
  touchTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  surface: { position: 'absolute' },
  button: { width: 40, height: 40, borderRadius: t.radii.pillPx, alignItems: 'center', justifyContent: 'center', ...elevationStyle('level2', t.colors.carbon) },
  icon: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
