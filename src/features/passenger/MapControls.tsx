import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Animated, { cancelAnimation, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { fadeTo } from '../../motion/helpers';
import { mapPersonality } from '../../motion/mapPersonality';
import { motionDistances, motionTimings } from '../../motion/timing';
import { usePressFeedback } from '../../motion/usePressFeedback';
import { VimaBusy } from '../../motion/JourneyLoading';
import { Pressable, StyleSheet, View } from 'react-native';
import { elevationStyle } from '../../design/themes/light';
import { passengerControlShadow, passengerSurfaces as surfaces, usePassengerPresentation } from '../../design/presentation';
import { useVimaTheme } from '../../design/themes';
import { VimaGlyph, type VimaGlyphName } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { visualTokens as t } from '../../design/tokens';
import { semanticHaptics } from '../../motion/haptics';
import type { TrafficLayerPreferences, MapLayerCapabilities } from '../../map/traffic';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { mapControlGap, mapControlSize, mapLayersMenuWidth } from './mapCameraFootprint';

export function MapControls({ available, capabilities, layers, open: requestedOpen, onOpen, onToggle, places, compass, themeControl, recenter,
  roundedSquare = false }: {
  available: boolean; layers: TrafficLayerPreferences; open: boolean;
  capabilities?: MapLayerCapabilities;
  places?:{open:()=>void;filtered:boolean};
  compass?: ReactNode;
  themeControl?: ReactNode;
  roundedSquare?: boolean;
  recenter?: { label: string; onPress: () => void; busy?: boolean; active?: boolean; disabled?: boolean; centered?: boolean };
  onOpen: () => void; onToggle: (layer: keyof TrafficLayerPreferences) => void;
}) {
  const supported = capabilities ?? { traffic: available, incidents: available };
  const anyAvailable = supported.traffic || supported.incidents;
  const open = requestedOpen && anyAvailable;
  const tap = (action: () => void) => { void semanticHaptics('toggle'); action(); };
  const { reducedMotion } = useMotionPolicy();
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  const [menuHeight, setMenuHeight] = useState(0);
  const [closed, setClosed] = useState(!open);
  const revision = useRef(0);
  const progress = useSharedValue(open ? 1 : 0);
  const travel = useSharedValue(open || reducedMotion ? 0 : motionDistances.shortEnterY);
  const finishClose = useCallback((closingRevision: number) => {
    if (closingRevision !== revision.current) return;
    setClosed(true);
    travel.set(reducedMotion ? 0 : motionDistances.shortEnterY);
  }, [reducedMotion, travel]);
  useEffect(() => {
    const currentRevision = ++revision.current;
    cancelAnimation(progress);
    cancelAnimation(travel);
    if (open) {
      progress.set(withTiming(1, { ...motionTimings.sheetSnap, reduceMotion: ReduceMotion.Never }));
      travel.set(withTiming(0, motionTimings.sheetSnap));
    } else {
      progress.set(withTiming(0, { duration: motionTimings.state.duration,
        easing: motionTimings.sheetClose.easing, reduceMotion: ReduceMotion.Never },
        (finished) => {
          if (finished) runOnJS(finishClose)(currentRevision);
        }));
      travel.set(withTiming(reducedMotion ? 0 : -motionDistances.shortEnterY,
        { duration: motionTimings.state.duration, easing: motionTimings.sheetClose.easing }));
    }
    return () => { cancelAnimation(progress); cancelAnimation(travel); };
  }, [finishClose, open, progress, reducedMotion, travel]);
  const slotMotion = useAnimatedStyle(() => ({ height: progress.get() * (menuHeight + mapControlGap) }));
  const menuMotion = useAnimatedStyle(() => ({ opacity: progress.get(),
    transform: [{ translateY: reducedMotion ? 0 : travel.get() }] }));
  return <ElementEntrance testID="map-controls-hit-area" pointerEvents="box-none" style={styles.stack}>
    {themeControl ? <View testID="passenger-theme-control" pointerEvents="box-none" style={styles.controlSpacing}>{themeControl}</View> : null}
    {compass}
    {recenter ? <View testID="map-recenter-slot" pointerEvents="box-none" style={styles.controlSpacing}>
      <MapControl label={recenter.label} icon="recenter" disabled={recenter.disabled || recenter.busy}
        active={recenter.active} busy={recenter.busy} confirmed={recenter.centered} roundedSquare={roundedSquare}
        onPress={() => tap(recenter.onPress)} />
      {recenter.centered ? <CenteredToast /> : null}
    </View> : null}
    {places && <View style={styles.controlSpacing}><MapControl label="Filtrar lugares" icon="place" roundedSquare={roundedSquare}
      active={places.filtered} onPress={()=>tap(places.open)} /></View>}
    <Animated.View testID="passenger-layers-slot" pointerEvents="box-none" style={[styles.menuSlot, slotMotion]}>
      <Animated.View testID="passenger-layers-menu" pointerEvents={open ? 'auto' : 'none'}
        accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        onLayout={(event) => setMenuHeight(event.nativeEvent.layout.height)} style={[styles.menu, presentation.floating, menuMotion]}>
        {!anyAvailable ? <VimaText variant="caption" style={{ color: theme.roles.disabledText }}>Capas no disponibles</VimaText> : null}
        {(['traffic', 'incidents'] as const).map((layer) => <LayerMenuRow key={layer} layer={layer}
          available={supported[layer]} checked={layers[layer]} onPress={() => tap(() => onToggle(layer))} />)}
      </Animated.View>
    </Animated.View>
    <MapControl label="Capas del mapa" icon="layers" disabled={!anyAvailable} active={open || !closed || supported.traffic && layers.traffic || supported.incidents && layers.incidents}
      expanded={open || !closed} roundedSquare={roundedSquare}
      onPress={() => { revision.current += 1; setClosed(false); tap(onOpen); }} />
  </ElementEntrance>;
}

function LayerMenuRow({ layer, available, checked, onPress }: {
  layer: keyof TrafficLayerPreferences; available: boolean; checked: boolean; onPress: () => void;
}) {
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  const ink = layer === 'traffic' ? theme.roles.positiveStrong : theme.roles.mapPlaces;
  return <Animated.View style={feedback.style}><Pressable accessibilityRole="switch"
    accessibilityLabel={layer === 'traffic' ? 'Tráfico' : 'Incidentes'}
    accessibilityState={{ checked: available && checked, disabled: !available }} disabled={!available}
    onPressIn={available ? feedback.onPressIn : undefined} onPressOut={available ? feedback.onPressOut : undefined} onPress={onPress}
    style={({ pressed }) => [styles.menuRow, {opacity:available ? 1 : 0.5},
      pressed && presentation.pressed]}>
    <View style={[styles.layerBadge,{backgroundColor:layer === 'traffic' ? theme.roles.positiveWash : theme.roles.subtleSurface}]}>
      {layer === 'traffic' ? <View style={{gap:3,transform:[{rotate:'-32deg'}]}}>
        <View style={{width:21,height:4,borderRadius:3,backgroundColor:ink}}/>
        <View style={{flexDirection:'row'}}>
          <View style={{width:12,height:4,borderRadius:2,backgroundColor:'#EF9333'}}/>
          <View style={{width:9,height:4,borderRadius:2,backgroundColor:'#DF5145'}}/>
        </View>
      </View> : <VimaGlyph name="warning" size={20} color={ink}/>}
    </View>
    <VimaText variant="bodySmall" numberOfLines={1} style={styles.menuLabel}>{layer === 'traffic' ? 'Tráfico' : 'Incidentes'}</VimaText>
    <LayerSwitch checked={checked && available} ink={ink} />
  </Pressable></Animated.View>;
}

function CenteredToast() {
  const { reducedMotion } = useMotionPolicy();
  const opacity = useSharedValue(1);
  const theme = useVimaTheme();
  useEffect(() => {
    opacity.set(withDelay(reducedMotion ? 900 : 800, fadeTo(0, { ...mapPersonality.control, duration: reducedMotion ? 100 : 200 })));
    return () => cancelAnimation(opacity);
  }, [opacity, reducedMotion]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View pointerEvents="none" style={[styles.toast, { backgroundColor: theme.roles.locationWash,
    borderColor: theme.roles.surface }, style]}>
    <VimaGlyph name="check" color={theme.roles.location} />
    <VimaText variant="caption" accessibilityLiveRegion="polite">Ubicación centrada</VimaText>
  </Animated.View>;
}

function LayerSwitch({ checked, ink }: { checked: boolean; ink:string }) {
  const { reducedMotion } = useMotionPolicy(); const progress = useSharedValue(checked ? 1 : 0);
  const theme = useVimaTheme();
  useEffect(() => { progress.set(reducedMotion ? Number(checked) : fadeTo(Number(checked), mapPersonality.layer));
    return () => cancelAnimation(progress); }, [checked, progress, reducedMotion]);
  const knob = useAnimatedStyle(() => ({ opacity:progress.get(),
    transform: [{ scale: reducedMotion ? 1 : 0.65 + progress.get() * 0.35 }] }));
  return <View style={[styles.switch, {borderColor:checked ? ink : theme.roles.controlMuted,
    backgroundColor:checked ? ink : 'transparent'}]}>
    <Animated.View style={knob}><VimaGlyph name="check" size={16} color={theme.roles.elevatedSurface}/></Animated.View>
  </View>;
}
function MapControl({ label, icon, onPress, disabled = false, active = false, expanded = false, busy = false, confirmed = false,
  roundedSquare = false }: {
  label: string; icon: VimaGlyphName; onPress: () => void; disabled?: boolean; active?: boolean; expanded?: boolean; busy?: boolean; confirmed?: boolean;
  roundedSquare?: boolean;
}) {
  const { reducedMotion } = useMotionPolicy();
  const feedback = usePressFeedback();
  const theme = useVimaTheme();
  const presentation = usePassengerPresentation();
  const accent = icon === 'place' ? theme.roles.mapPlaces : icon === 'layers' ? theme.roles.mapLayers
    : icon === 'recenter' ? theme.roles.mapRecenter : theme.roles.locationStrong;
  return <Animated.View style={feedback.style}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      accessibilityState={{ disabled, busy, expanded: icon === 'layers' ? expanded : undefined }}
      onPressIn={disabled ? undefined : feedback.onPressIn} onPressOut={disabled ? undefined : feedback.onPressOut} onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [styles.button, presentation.floating, roundedSquare && styles.roundedSquare,
        active && (!roundedSquare || expanded || icon === 'recenter' || icon==='place') && { borderColor: accent },
        pressed && { backgroundColor: theme.roles.pressedSurface, boxShadow: [] }, disabled && styles.buttonDisabled]}>
      {busy && !reducedMotion ? <VimaBusy color={accent} />
        : icon === 'recenter' && !confirmed ? <MapLocator color={accent} monochrome={roundedSquare} />
        : <VimaGlyph name={confirmed ? 'check' : icon === 'layers' && expanded ? 'close' : icon}
          color={confirmed || roundedSquare ? accent : active ? theme.roles.positive : theme.roles.control} />}
    </Pressable>
  </Animated.View>;
}
/** A centered point and four map edges form the Vima locator at small sizes. */
function MapLocator({ color, monochrome }: { color: string; monochrome: boolean }) {
  return <View testID="map-locator-glyph" pointerEvents="none">
    <VimaGlyph name="recenter" color={color} size={monochrome ? 25 : 23} />
  </View>;
}

const styles = StyleSheet.create({

  controlSpacing: { marginBottom: mapControlGap },
  buttonDisabled: { opacity: 0.5 },
  stack: { alignItems: 'flex-end' },
  menuSlot: { width: mapLayersMenuWidth, overflow: 'hidden' },
  button: { width: mapControlSize, height: mapControlSize, borderRadius: t.radii.pillPx,
    alignItems: 'center', justifyContent: 'center', borderWidth: t.borders.standardWidthPx,
    ...elevationStyle('level2', t.colors.carbon) },
  roundedSquare: { ...surfaces.control, ...passengerControlShadow },
  toast: { position: 'absolute', right: mapControlSize + mapControlGap, top: 4, minWidth: 170, paddingHorizontal: t.spacing.scalePx[2], paddingVertical: t.spacing.scalePx[1],
    borderRadius: t.radii.pillPx, borderWidth: t.borders.standardWidthPx,
    ...elevationStyle('level1', t.colors.carbon), flexDirection: 'row', gap: t.spacing.scalePx[1], alignItems: 'center' },
  menu: { ...surfaces.floating, position: 'absolute', right: 0, bottom: mapControlGap,
    minWidth: mapLayersMenuWidth, padding: t.spacing.scalePx[2] },
  menuRow: { minHeight: 48, flexDirection:'row', alignItems:'center',gap:8,borderRadius:12,paddingHorizontal:4 },
  layerBadge:{width:32,height:32,borderRadius:11,alignItems:'center',justifyContent:'center'},
  menuLabel: { flex: 1 },
  switch: { width:22,height:22,borderWidth:1.5,borderRadius:8,alignItems:'center',justifyContent:'center' },
});
