import { useEffect, useRef, type PropsWithChildren, type ReactNode } from 'react';
import { RideBackdrop } from './RideBackdrop';
import { StyleSheet, type AccessibilityActionEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { moveTo, type ApprovedTiming } from '../../motion/helpers';
import { motionTimings } from '../../motion/timing';
import { useVimaTheme } from '../themes';
import { allowedSheetGeometry, nearestSheetSnap } from './rideSheetGeometry';

/** Low-level contract retained for screens with approved custom gesture arbitration. */
export interface RideSheetInteraction {
  readonly height?: number;
  readonly minOffset: number;
  readonly maxOffset: number;
  readonly targetOffset: number;
  readonly allowedOffsets: readonly number[];
  readonly activeOffsetY?: [number, number];
  readonly failOffsetX?: [number, number];
  /** Must be a worklet. No invented velocity thresholds or spring physics. */
  readonly settle: (offset: number, velocity: number) => number;
  readonly timing?: ApprovedTiming;
}

export function createRideSheetInteraction(height: number, targetOffset: number,
  allowedOffsets: readonly number[]): RideSheetInteraction {
  const geometry = allowedSheetGeometry(height, targetOffset, allowedOffsets);
  return { ...geometry, timing: motionTimings.sheetSnap, settle: (offset) => {
    'worklet';
    return nearestSheetSnap(offset, geometry.allowedOffsets);
  } };
}

export interface VimaRideSheetProps extends PropsWithChildren {
  readonly style?: StyleProp<ViewStyle>;
  readonly interaction?: RideSheetInteraction;
  readonly enabled?: boolean;
  readonly open?: boolean;
  /** Optional dedicated drag area so scrollable content does not compete with the pan. */
  readonly header?: ReactNode;
  /** Sized by the animated viewport so detached cards keep a real bottom edge. */
  readonly floating?: boolean | 'passenger';
  readonly backdrop?: ReactNode;
  readonly onSnap?: (offset: number) => void;
  /** Disable the header pan when a compact surface delegates movement to its ScrollView. */
  readonly headerPanEnabled?: boolean;
  /** An adjustable header contains only a visual grab handle. */
  readonly adjustableHeaderLabel?: string;
  readonly onVisibleHeightChange?: (height: number) => void;
  /** `content-only` lets transparent structural regions pass touches to the map. */
  readonly hitTestPolicy?: 'sheet' | 'content-only';
  /** Keep the persistent sheet out of layout until its host has measured the frame. */
  readonly waitForGeometry?: boolean;
  /** A fixed, non-draggable viewport uses measured native layout instead of a shared translation. */
  readonly openHeight?: number;
  readonly folded?: boolean;
  readonly fixedViewport?: boolean;
}

export function VimaRideSheet({ children, style, floating = false, interaction, enabled = true, open = true, header, backdrop, onSnap, headerPanEnabled = true, adjustableHeaderLabel, onVisibleHeightChange,
  openHeight, folded, hitTestPolicy = 'sheet', waitForGeometry = false, fixedViewport = false }: VimaRideSheetProps) {
  const theme = useVimaTheme();
  const policy = useMotionPolicy();
  const offset = useSharedValue(interaction?.height ?? interaction?.targetOffset ?? 0);
  const start = useSharedValue(0);
  const dragging = useSharedValue(false);
  const wasOpen = useRef(false);
  const measured = useRef(!!interaction?.height);
  const reportedHeight = useSharedValue(-1);
  const sheetHeight = interaction?.height ?? 0;
  const restHeight = sheetHeight - (interaction?.targetOffset ?? 0);
  useEffect(() => {
    if (fixedViewport && sheetHeight) onVisibleHeightChange?.(open ? restHeight : 0);
  }, [fixedViewport, onVisibleHeightChange, open, restHeight, sheetHeight]);
  useAnimatedReaction(() => Math.max(0, sheetHeight - offset.get()), visible => {
    if (!fixedViewport && onVisibleHeightChange && (Math.abs(visible - reportedHeight.get()) >= 8 || visible === restHeight && visible !== reportedHeight.get())) {
      reportedHeight.set(visible); scheduleOnRN(onVisibleHeightChange, visible);
    }
  }, [sheetHeight, restHeight, onVisibleHeightChange, fixedViewport]);
  useEffect(() => {
    cancelAnimation(offset);
    dragging.set(false);
    const target = open ? interaction?.targetOffset ?? 0 : interaction?.height ?? 0;
    const timing = !open ? motionTimings.sheetClose : !wasOpen.current
      ? motionTimings.sheetEnter : interaction?.timing ?? motionTimings.sheetSnap;
    wasOpen.current = open;
    // A zero/unmeasured frame is not a real snap. Bootstrap directly at the first
    // measured target; later transitions retain the approved sheet motion.
    const firstGeometry = waitForGeometry && !measured.current && !!interaction?.height;
    if (interaction?.height) measured.current = true;
    offset.set(firstGeometry || fixedViewport ? target : moveTo(target, policy.reducedMotion, timing));
    return () => cancelAnimation(offset);
  }, [dragging, interaction, offset, open, policy.reducedMotion, waitForGeometry, fixedViewport]);

  const pan = Gesture.Pan().enabled(enabled && headerPanEnabled && open && !!interaction && !fixedViewport)
    .onStart(() => { dragging.set(true); cancelAnimation(offset); start.set(offset.get()); })
    .onUpdate((event) => {
      if (!interaction) return;
      offset.set(Math.min(interaction.maxOffset, Math.max(interaction.minOffset, start.get() + event.translationY)));
    })
    .onFinalize((event, success) => {
      if (!interaction || !dragging.get()) return;
      dragging.set(false);
      const requested = interaction.settle(offset.get(), success ? event.velocityY : 0);
      const target = Math.min(interaction.maxOffset, Math.max(interaction.minOffset, requested));
      offset.set(moveTo(target, policy.reducedMotion, interaction.timing ?? motionTimings.sheetSnap));
      if (onSnap) scheduleOnRN(onSnap, target);
    });
  if (interaction?.activeOffsetY) pan.activeOffsetY(interaction.activeOffsetY);
  if (interaction?.failOffsetX) pan.failOffsetX(interaction.failOffsetX);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ translateY: fixedViewport ? 0 : offset.get() }] }));
  // Reveal the content with the finger even before JS receives the release.
  const contentMotion = useAnimatedStyle(() => {
    if (!openHeight || !interaction) return { opacity: 1 };
    return { opacity: Math.min(1, Math.max(0, (interaction.maxOffset - offset.get()) / 44)) };
  });
  const viewportStyle = useAnimatedStyle(() => interaction?.height
    ? { height: Math.max(0, Math.max(openHeight ?? 0, fixedViewport ? restHeight : interaction.height - offset.get()) - (floating === true ? 10 : 0)) } : {});
  const contentOnly = hitTestPolicy === 'content-only';
  const canAdjust = !!adjustableHeaderLabel && enabled && open && headerPanEnabled && !fixedViewport && (interaction?.allowedOffsets.length ?? 0) > 1;
  const adjust = ({ nativeEvent }: AccessibilityActionEvent) => {
    if (!canAdjust || !interaction || !['increment', 'decrement'].includes(nativeEvent.actionName)) return;
    const snaps = [...interaction.allowedOffsets].sort((a, b) => b - a);
    const current = nearestSheetSnap(offset.get(), snaps);
    const next = snaps[snaps.indexOf(current) + (nativeEvent.actionName === 'increment' ? 1 : -1)];
    if (next === undefined) return;
    cancelAnimation(offset); dragging.set(false);
    offset.set(moveTo(next, policy.reducedMotion, interaction.timing ?? motionTimings.sheetSnap));
    onSnap?.(next);
  };
  const surface = <Animated.View testID="vima-ride-sheet-surface" pointerEvents={open ? contentOnly ? 'box-none' : 'auto' : 'none'} accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        style={[theme.surfaces.sheet, interaction?.height ? [styles.overlay, { height: fixedViewport ? restHeight : interaction.height }] : null,
          style, floating && styles.frame, (!interaction?.height && (!open || waitForGeometry) || fixedViewport && !open) ? { display: 'none' } : null, animatedStyle]}>
        <Animated.View testID="vima-ride-sheet-viewport" pointerEvents={contentOnly ? 'box-none' : 'auto'}
          style={floating === 'passenger' ? [styles.passenger, viewportStyle] : floating ? [styles.card, viewportStyle] : viewportStyle}>
          {backdrop ?? (floating ? <RideBackdrop /> : null)}
          {header ? <GestureDetector gesture={pan}><Animated.View testID="vima-ride-sheet-header-slot"
            pointerEvents={contentOnly ? 'box-none' : 'auto'} accessible={canAdjust || undefined}
            accessibilityRole={canAdjust ? 'adjustable' : undefined} accessibilityLabel={canAdjust ? adjustableHeaderLabel : undefined}
            accessibilityActions={canAdjust ? [{ name: 'increment', label: 'Expandir' }, { name: 'decrement', label: 'Contraer' }] : undefined}
            onAccessibilityAction={canAdjust ? adjust : undefined}>{header}</Animated.View></GestureDetector> : null}
          {folded !== undefined ? <Animated.View style={[{ flex: 1 }, contentMotion]} pointerEvents={folded ? 'none' : 'auto'}
            accessibilityElementsHidden={folded} importantForAccessibility={folded ? 'no-hide-descendants' : 'auto'}>
            {children}
          </Animated.View> : children}
        </Animated.View>
      </Animated.View>;
  return header ? surface : <GestureDetector gesture={pan}>{surface}</GestureDetector>;
}

const styles = StyleSheet.create({
  passenger: { marginHorizontal: 10 },
  frame: { overflow: 'visible', backgroundColor: 'transparent', borderWidth: 0, boxShadow: [], elevation: 0 },
  card: { marginHorizontal: 10, borderRadius: 26, overflow: 'visible' },
  overlay: { position: 'absolute', bottom: 0, left: 0, right: 0 } });
