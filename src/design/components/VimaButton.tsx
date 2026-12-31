import { useEffect } from 'react';
import { VimaBusy } from '../../motion/JourneyLoading';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { semanticHaptics } from '../../motion/haptics';
import type { HapticEvent } from '../../motion/hapticEvents';
import { usePressFeedback } from '../../motion/usePressFeedback';
import { fadeTo } from '../../motion/helpers';
import { motionTimings } from '../../motion/timing';
import { VimaText } from '../primitives';
import { primaryGradient, visualTokens as t } from '../tokens';
import { VimaGlyph, type VimaGlyphName } from './VimaGlyph';
import { elevationStyle } from '../themes/light';
import { useVimaTheme } from '../themes';
import { ElementEntrance } from '../../motion/ElementEntrance';

export function VimaButton({ label, onPress, disabled = false, loading = false, secondary = false, communication = false, gradient = false, compact = false, danger = false, haptic = 'buttonChip', style, icon }: {
  label: string; onPress: () => void; disabled?: boolean; loading?: boolean; secondary?: boolean;
  haptic?: HapticEvent; style?: StyleProp<ViewStyle>; communication?: boolean; gradient?: boolean; compact?: boolean; danger?: boolean;
  icon?: VimaGlyphName;
}) {
  const theme = useVimaTheme();
  const unavailable = disabled || loading;
  const feedback = usePressFeedback();
  const enabledProgress = useSharedValue(disabled ? 0 : 1);
  const loadingProgress = useSharedValue(loading ? 1 : 0);
  useEffect(() => {
    enabledProgress.set(fadeTo(disabled ? 0 : 1, motionTimings.feedback));
    return () => cancelAnimation(enabledProgress);
  }, [disabled, enabledProgress]);
  useEffect(() => {
    loadingProgress.set(fadeTo(loading ? 1 : 0, motionTimings.feedback));
    return () => cancelAnimation(loadingProgress);
  }, [loading, loadingProgress]);
  const disabledWash = useAnimatedStyle(() => ({ opacity: 1 - enabledProgress.get() }));
  const contentFade = useAnimatedStyle(() => ({ opacity: (1 - loadingProgress.get()) *
    (0.65 + enabledProgress.get() * 0.35) }));
  const spinnerFade = useAnimatedStyle(() => ({ opacity: loadingProgress.get() }));
  const labelColor = disabled ? theme.roles.disabledText : danger ? theme.roles.danger : communication ? theme.roles.communication
    : secondary ? theme.roles.textPrimary : gradient ? theme.roles.onAction : t.colors.carbon;
  const surface = secondary ? theme.roles.elevatedSurface : theme.roles.positive;
  const wash = danger ? theme.roles.dangerWash : communication ? theme.roles.communicationWash : surface;
  return <ElementEntrance style={style}><Animated.View style={feedback.style}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: unavailable, busy: loading }}
      disabled={unavailable}
      onPressIn={unavailable ? undefined : feedback.onPressIn} onPressOut={unavailable ? undefined : feedback.onPressOut}
      onPress={unavailable ? undefined : () => { void semanticHaptics(haptic); onPress(); }}
      style={({ pressed }) => [styles.button, { backgroundColor: theme.roles.positive,
        ...elevationStyle('level1', theme.roles.shadow) }, compact && styles.compact,
        gradient && !secondary && !disabled && styles.gradient,
        secondary && styles.secondary, secondary && { backgroundColor: surface, borderColor: theme.roles.border },
        communication && styles.communication, communication && { backgroundColor: wash, borderColor: theme.roles.location },
        danger && styles.danger, danger && { backgroundColor: wash, borderColor: theme.roles.border },
        pressed && !disabled && styles.pressed, disabled && [styles.disabled, { borderColor: theme.roles.border }]]}>
      <Animated.View pointerEvents="none" style={[styles.disabledWash, { backgroundColor: theme.roles.disabledSurface }, disabledWash]} />
      <View style={styles.loadingFrame}>
        <Animated.View style={[styles.content, contentFade]}>
          {icon ? <VimaGlyph name={icon} color={labelColor} /> : null}
          <VimaText variant={compact ? 'caption' : 'bodyMedium'} style={[styles.label, { color: labelColor }]}>{label}</VimaText>
        </Animated.View>
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          testID="button-progress" style={[styles.spinnerFrame, spinnerFade]}>
          {loading && <VimaBusy color={labelColor} />}
        </Animated.View>
      </View>
    </Pressable>
  </Animated.View></ElementEntrance>;
}
const styles = StyleSheet.create({
  pressed: { opacity: 0.9, boxShadow: [] },
  compact: { minHeight:44, paddingVertical:6, borderRadius:16, paddingHorizontal: t.spacing.scalePx[1] },
  button: { minHeight: t.components.buttonPrimary.heightPx, borderRadius: t.components.buttonPrimary.radiusPx,
    ...elevationStyle('level1', t.colors.carbon), justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: t.spacing.mobileHorizontalMarginPx, paddingVertical: t.spacing.scalePx[2] },
  gradient: { experimental_backgroundImage: `linear-gradient(90deg, ${primaryGradient.stops.map((stop) => `${stop.color} ${stop.position * 100}%`).join(', ')})` },
  secondary: { borderWidth: t.borders.standardWidthPx, boxShadow: [] },
  communication: {},
  danger: {},
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.spacing.scalePx[1] },
  disabled: { borderWidth: t.borders.standardWidthPx, boxShadow: [] },
  disabledWash: { ...StyleSheet.absoluteFill, borderRadius: t.components.buttonPrimary.radiusPx },
  loadingFrame: { position: 'relative' },
  spinnerFrame: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight:'600', textAlign: 'center', flexShrink: 1 },
});
