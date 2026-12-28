import { guidancePath } from './travelDisplay';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { DriverState } from '../../services/matching/contracts';
import { nextTurn, readTurns, routeBends } from '../../services/geospatial/guidance';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import type { RouteFeature } from '../../map/routeGeometry';

type Fix = NonNullable<DriverState['location']>;


export function VoiceGuide({ state, active, route, status, nearEnd, enabled, setEnabled }: { enabled: boolean; setEnabled: (enabled:boolean)=>void; nearEnd?: boolean; route?: RouteFeature; status?: string; state: DriverState; active: boolean }) {
  const theme = useVimaTheme();

  const path = useMemo(() => route && guidancePath(route.geometry), [route]);
  const raw = route?.properties?.vimaTurns;
  const circles = route?.properties?.vimaCircles;
  const steps = useMemo(() => [...readTurns(raw), ...readTurns(circles)].sort((a,b) => a.offset-b.offset), [raw, circles]);
  const bends = useMemo(() => !steps.length && path ? routeBends(path) : [], [steps, path]);
  const arrived = useRef(false);
  const [failed, setFailed] = useState(false);
  const [voice, setVoice] = useState<typeof import('expo-speech')>();
  useEffect(() => {
    if (!enabled || voice) return;
    let current = true;
    void import('expo-speech').then(module => { if (current) setVoice(module); })
      .catch(() => { if (current) { setFailed(true); setEnabled(false); } });
    return () => { current = false; };
  }, [enabled, voice, setEnabled]);
  const previous = useRef<Fix | undefined>(undefined);
  const announced = useRef(new Set<number>());
  const fix = state.location;
  const [cue, showCue] = useState<{time: number; turn: NonNullable<ReturnType<typeof nextTurn>>}>();
  useEffect(() => {
    if (!cue) return;
    const expire = setTimeout(() => showCue(undefined), Math.max(0, cue.time + 10000 - Date.now()));
    return () => clearTimeout(expire);
  }, [cue]);
  useEffect(() => {
    previous.current = undefined;
    announced.current.clear();
    if (enabled && active && voice) return () => { void voice.stop().catch(() => {}); };
  }, [enabled, active, raw, circles, voice]);
  useEffect(() => {
    if (status || !active || !fix || !route || Date.now() - fix.receivedAt > 10000) return;
    if (nearEnd) {
      if (!arrived.current && enabled && voice) {
        arrived.current = true;
        voice.speak(state.assignment?.state === 'ASSIGNED' ? 'Punto de recogida cercano' : 'Destino cercano', {language:'es-MX'});
      }
      return;
    }
    const before = previous.current;
    if (before && fix.receivedAt <= before.receivedAt) return;
    previous.current = fix;
    if (!before || fix.receivedAt - before.receivedAt > 12000) return;
    if (!path) return;
    const hint = nextTurn(path, steps.length ? steps : bends, before.coordinate, fix.coordinate);
    const direction = hint?.left ? 'izquierda' : 'derecha';
    const turn = hint && !steps.length ? {...hint, then: undefined, action: 'El trazo gira a la ' + direction,
      message: 'En ' + hint.meters + ' metros, el trazo gira a la ' + direction} : hint;
    if (!turn) return;
    showCue({time: fix.receivedAt, turn});
    if (!voice || !enabled || announced.current.has(turn.id)) return;
    announced.current.add(turn.id);
    voice.speak(turn.message, { language: 'es-MX', onError: () => { setFailed(true); setEnabled(false); } });
  }, [enabled, active, fix, route, path, steps, voice, status, bends, nearEnd, state.assignment?.state, setEnabled]);
  if (!active || !route) return null;
  const turn = cue && fix && cue.time === fix.receivedAt && !status && !nearEnd ? cue.turn : undefined;
  return <ElementEntrance style={{ position: 'absolute', left: 16, top: 10, right: 120, alignItems: 'flex-start', gap: 4 }}>
    {status || nearEnd || (!steps.length && !turn) ? <VimaText variant="bodySmall" style={{backgroundColor: theme.roles.elevatedSurface, borderRadius: 14, padding: 10}}>{status ?? (nearEnd ? 'Punto cercano' : 'Guía por trazado')}</VimaText> :
      turn ? <View accessibilityLiveRegion="polite" style={{backgroundColor:'#005546', borderRadius:18, padding:12, alignSelf:'stretch'}}>
        <VimaText variant="h3" style={{color:'#FFFFFF'}}>{turn.circle ? '⟳' : turn.left ? '↰' : '↱'} {turn.meters} m</VimaText>
        <VimaText variant="bodyMedium" style={{color:'#FFFFFF'}}>{turn.action}</VimaText>
        {turn.street && <VimaText variant="bodySmall" numberOfLines={2} style={{color:'#CCFFEA'}}>{turn.street}</VimaText>}
        {turn.then && <VimaText variant="caption" style={{color:'#CCFFEA'}}>Luego · {turn.then}</VimaText>}
      </View> : null}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: enabled }} accessibilityLabel="Avisos de navegación"
      onPress={() => { setFailed(false); setEnabled(!enabled); }}
      style={{ borderRadius: 22, minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, backgroundColor: theme.roles.elevatedSurface }}>
      <VimaText variant="bodySmall">{failed ? 'Voz no disponible' : enabled ? 'Silenciar voz' : 'Activar voz'}</VimaText>
    </Pressable>
    {turn && enabled && voice && <Pressable accessibilityRole="button" accessibilityLabel="Repetir indicación"
      onPress={() => { if (cue && Date.now()-cue.time < 10000) voice.speak(turn.message,{language:'es-MX'}); }}
      style={{minHeight:44,borderRadius:22,paddingHorizontal:12,justifyContent:'center',backgroundColor:theme.roles.elevatedSurface}}>
      <VimaText variant="bodySmall">Repetir</VimaText>
    </Pressable>}
    </View>
  </ElementEntrance>;
}
