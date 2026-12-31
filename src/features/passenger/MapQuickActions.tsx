import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VimaGlyph, type VimaGlyphName } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { semanticHaptics } from '../../motion/haptics';
import type { Coordinate } from '../../map/models';
import type { Place } from './model';

type Shortcut = 'favorite' | 'home' | 'work';
const names = { favorite: 'Favoritos', home: 'Casa', work: 'Trabajo' };

export function MapQuickActions({ point, x, y, width, height, close, travel, add, save, slots, reverse }: {
  point: Coordinate; x: number; y: number; width: number; height: number; close: () => void; travel: () => void; add?: () => void;
  slots: { home: Place | null; work: Place | null };
  save: (where: Shortcut, place: Place) => Promise<void>;
  reverse?: (coordinate: Coordinate, signal: AbortSignal) => Promise<Place | null>;
}) {
  const { roles } = useVimaTheme();
  const inset = useSafeAreaInsets();
  const [expanded, setExpanded] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const lock = useRef(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    active.current = controller;
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(close, 1300);
    return () => clearTimeout(timer);
  }, [done, close]);
  const store = async (where: Shortcut) => {
    const signal = active.current?.signal;
    if (!signal || signal.aborted || lock.current) return;
    lock.current = true; setBusy(true); setMessage('Guardando ubicación…');
    try {
      const address = await reverse?.(point, signal).catch(() => null);
      if (signal.aborted) return;
      await save(where, { id: 'manual:' + point.join(','), coordinate: point,
        name: address?.name || 'Punto en el mapa',
        address: address?.address || point.slice().reverse().map(n=>n.toFixed(5)).join(', ') });
      if (!signal.aborted) { setDone(true); setMessage('Guardado en ' + names[where]); }
    } catch {
      if (!signal.aborted) { setMessage('No se pudo guardar. Intenta de nuevo.'); setBusy(false); lock.current = false; }
    }
  };
  const shortcut = (where: 'home'|'work') => {
    if (!slots[where]) return void store(where);
    Alert.alert('¿Cambiar ' + names[where] + '?', 'Se reemplazará la ubicación anterior.', [
      { text: 'Cancelar', style: 'cancel' }, { text: 'Cambiar', onPress: () => void store(where) }]);
  };
  const row = (label: string, icon: VimaGlyphName, color: string, action: Shortcut | (() => void), disclosure = false) =>
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy}
      accessibilityState={{ disabled: busy, ...(disclosure ? {expanded} : {}) }}
      onPress={() => { void semanticHaptics('buttonChip');
        if (typeof action === 'function') action();
        else if (action === 'favorite') void store(action);
        else shortcut(action); }}
      style={({pressed}) => [s.row,{backgroundColor:pressed ? roles.locationWash : 'transparent'}]}>
      <VimaGlyph name={icon} size={19} color={color} />
      <VimaText variant="bodyMedium" style={s.label}>{label}</VimaText>
      {disclosure && <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}>
        <VimaGlyph name="chevron" size={18} color={roles.controlMuted} /></View>}
    </Pressable>;
  const menuWidth = Math.min(250, Math.max(0,width-inset.left-inset.right-16));
  const left = Math.max(inset.left+8, Math.min(x-22,width-inset.right-menuWidth-8));
  const below = height-inset.bottom-y-18;
  const above = y-inset.top-54;
  const up = below < 210 && above > below;
  return <View style={s.overlay} accessibilityViewIsModal onAccessibilityEscape={close}>
    <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={close} style={StyleSheet.absoluteFill}/>
    <ElementEntrance distance={up ? 5 : -5} style={[s.menu,{
      left,width:menuWidth,backgroundColor:roles.elevatedSurface,
      maxHeight:Math.max(96,up ? above : below),
      ...(up ? {bottom:height-y+46} : {top:y+10}),
    }]}>
      <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
        {!!message && <VimaText variant="bodyMedium" style={s.message} accessibilityLiveRegion="polite">{message}</VimaText>}
        {!busy && <>
          {row('Viajar aquí','route',roles.positiveStrong,travel)}
          {add && row('Agregar punto de interés','place','#E07947',add)}
          {row('Agregar a Favoritos','star','#D89A23','favorite')}
          <View style={{height:StyleSheet.hairlineWidth,backgroundColor:roles.controlMuted,opacity:0.3}}/>
          {row('Accesos rápidos','layers',roles.control,()=>setExpanded(v=>!v),true)}
          {expanded && <ElementEntrance style={[s.group,{backgroundColor:roles.locationWash}]}>
            {row('Establecer como Casa','home',roles.positiveStrong,'home')}
            {row('Establecer como Trabajo','work','#6489DE','work')}
          </ElementEntrance>}
        </>}
      </ScrollView>
    </ElementEntrance>
  </View>;
}
const s = StyleSheet.create({
  overlay:{position:'absolute',left:0,right:0,top:0,bottom:0,zIndex:100,elevation:24},
  menu:{position:'absolute',borderRadius:15,padding:4,elevation:10,
    shadowColor:'#092523',shadowRadius:12,shadowOpacity:0.22,shadowOffset:{width:0,height:4}},
  message:{padding:12},
  row:{flexDirection:'row',minHeight:46,paddingHorizontal:10,gap:9,alignItems:'center',borderRadius:10},
  label:{flex:1,fontSize:14},group:{paddingLeft:8,borderRadius:10},
});
