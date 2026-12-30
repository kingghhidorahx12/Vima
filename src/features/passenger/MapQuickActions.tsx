import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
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

export function MapQuickActions({ point, above, close, travel, add, save, slots, reverse }: {
  point: Coordinate; above: boolean; close: () => void; travel: () => void; add?: () => void;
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
      <VimaGlyph name={icon} size={23} color={color} />
      <VimaText variant="bodyMedium" style={s.label}>{label}</VimaText>
      {disclosure && <View style={{ transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}>
        <VimaGlyph name="chevron" size={18} color={roles.controlMuted} /></View>}
    </Pressable>;
  return <Modal transparent animationType="none" onRequestClose={close}>
    <View style={[s.overlay, {paddingTop:inset.top+12,paddingBottom:inset.bottom+14,justifyContent:above?'flex-start':'flex-end'}]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar opciones" onPress={close} style={StyleSheet.absoluteFill}/>
      <ElementEntrance distance={above ? -10 : 12} style={[s.card,{backgroundColor:roles.elevatedSurface}]}>
        <View style={s.title}>
          <VimaText variant="bodyMedium" style={s.center} accessibilityLiveRegion="polite">{message || 'Punto seleccionado'}</VimaText>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={close} style={s.close}>
            <VimaGlyph name="close" size={20} color={roles.controlMuted}/></Pressable>
        </View>
        {!busy && <ScrollView bounces={false}>
          <Pressable accessibilityRole="button" accessibilityLabel="Viajar aquí" onPress={travel}
            style={({pressed})=>[s.travel,{backgroundColor:roles.positiveStrong,opacity:pressed?0.8:1}]}>
            <VimaGlyph name="route" color={roles.onAction} size={22}/>
            <VimaText variant="bodyMedium" style={{color:roles.onAction}}>Viajar aquí</VimaText>
          </Pressable>
          {add && row('Agregar punto de interés','place','#E07947',add)}
          {row('Agregar a Favoritos','star','#D89A23','favorite')}
          {row('Accesos rápidos','layers',roles.control,()=>setExpanded(v=>!v),true)}
          {expanded && <ElementEntrance style={[s.group,{backgroundColor:roles.locationWash}]}>
            {row('Establecer como Casa','home',roles.positiveStrong,'home')}
            {row('Establecer como Trabajo','work','#6489DE','work')}
          </ElementEntrance>}
        </ScrollView>}
      </ElementEntrance>
    </View>
  </Modal>;
}
const s = StyleSheet.create({
  overlay:{flex:1,paddingHorizontal:14,alignItems:'center',backgroundColor:'rgba(8,27,36,0.16)'},
  card:{width:'100%',maxWidth:410,maxHeight:'74%',borderRadius:28,paddingHorizontal:14,paddingBottom:12,elevation:12,
    shadowColor:'#092523',shadowRadius:18,shadowOpacity:0.2,shadowOffset:{width:0,height:6}},
  title:{justifyContent:'center',minHeight:52,paddingHorizontal:36},
  center:{textAlign:'center'}, close:{width:44,height:44,alignItems:'center',justifyContent:'center',position:'absolute',right:0},
  travel:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,minHeight:50,borderRadius:18,marginBottom:5},
  row:{flexDirection:'row',minHeight:50,paddingHorizontal:12,gap:13,alignItems:'center',borderRadius:15},
  label:{flex:1},group:{paddingLeft:12,borderRadius:18},
});
