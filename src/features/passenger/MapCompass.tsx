import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { elevationStyle } from '../../design/themes/light';
import { visualTokens as t } from '../../design/tokens';
import { fadeTo } from '../../motion/helpers';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { mapControlGap } from './mapCameraFootprint';
import { motionTimings } from '../../motion/timing';
import { usePressFeedback } from '../../motion/usePressFeedback';
import { useVimaTheme } from '../../design/themes';
import { passengerControlShadow, passengerSurfaces } from '../../design/presentation';

/** Mirrors map bearing; only visibility is animated. Fade is permitted by Reduced Motion. */
export function MapCompass({ bearing, ready, onPress, size = 40, touchSize = 44, roundedSquare = false }: {
  bearing: number; ready: boolean; onPress: () => void; size?: 40 | 44;
  touchSize?: 40 | 44;
  roundedSquare?: boolean;
}) {
  const angle = Number.isFinite(bearing) ? ((bearing % 360) + 540) % 360 - 180 : 0;
  const visible = ready && angle !== 0;
  const { reducedMotion } = useMotionPolicy();
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.set(fadeTo(Number(visible), motionTimings.focus));
    return () => cancelAnimation(opacity);
  }, [opacity, visible]);
  const fade = useAnimatedStyle(() => {
    const progress = opacity.get();
    const footprint = touchSize * (reducedMotion ? Number(visible) : progress);
    return { opacity: progress, height: footprint, marginBottom: footprint / touchSize * mapControlGap };
  });
  return <Animated.View testID="passenger-compass" pointerEvents={visible ? 'auto' : 'none'}
    accessibilityElementsHidden={!visible} importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    style={[styles.position, { width: touchSize }, fade]}>
    <Animated.View style={[styles.target, feedback.style]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Orientar mapa al norte" disabled={!visible}
      hitSlop={touchSize === 40 ? 2 : 0}
      onPressIn={visible ? feedback.onPressIn : undefined} onPressOut={visible ? feedback.onPressOut : undefined}
      onPress={onPress} style={({ pressed }) => [touchSize !== size ? styles.touchTarget : styles.button,
        touchSize === size && roundedSquare && styles.roundedSquare,
        { width: touchSize, height: touchSize, backgroundColor: touchSize !== size ? 'transparent' : theme.roles.elevatedSurface },
        pressed && { backgroundColor: theme.roles.pressedSurface, boxShadow: [] }]}>
      {touchSize !== size ? <View pointerEvents="none" style={[styles.button, roundedSquare && styles.roundedSquare,
        { position: 'absolute', width: size, height: size, backgroundColor: theme.roles.elevatedSurface }]} /> : null}
      <View pointerEvents="none" style={{position: 'absolute', width: 28, height: 28, borderRadius: 14, borderColor: theme.roles.border, borderWidth: 1.5}} />
      <View testID="passenger-compass-needle" style={[styles.needle, { transform: [{ rotate: `${-angle}deg` }] }]}>
        <View testID="passenger-compass-north-outline" style={[styles.northOutline, { borderBottomColor: theme.roles.control }]} />
        <View testID="passenger-compass-north" style={[styles.north, { borderBottomColor: theme.roles.danger }]} />
        <View testID="passenger-compass-south" style={[styles.south, { borderTopColor: theme.roles.control }]} />
        <View style={{ position: 'absolute', top: 10, left: 10, width: 4, height: 4, borderRadius: 2, backgroundColor: theme.roles.surface }} />
      </View>
    </Pressable>
    </Animated.View>
  </Animated.View>;
}
const styles = StyleSheet.create({
  touchTarget: { alignItems: 'center', justifyContent: 'center' },
  position: { width: 44 },
  target: { position: 'absolute', bottom: 0, right: 0 },
  button: { width: 44, height: 44, borderRadius: t.radii.pillPx,
    alignItems: 'center', justifyContent: 'center', ...elevationStyle('level1', t.colors.carbon) },
  roundedSquare: { ...passengerSurfaces.control, ...passengerControlShadow },
  needle: { width: 24, height: 24 },
  northOutline: { position: 'absolute', top: 0, left: 6, width: 0, height: 0,
    borderLeftWidth: 6, borderRightWidth: 6, borderBottomWidth: 13,
    borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  north: { position: 'absolute', top: 3, left: 8, width: 0, height: 0,
    borderLeftWidth: 4, borderRightWidth: 4, borderBottomWidth: 9,
    borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  south: { position: 'absolute', top: 11, left: 6, width: 0, height: 0,
    borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 13,
    borderLeftColor: 'transparent', borderRightColor: 'transparent' },
});
