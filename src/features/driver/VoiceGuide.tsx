import { useNavigationFix } from '../../map/useApproach';
import { routeProgress } from '../../map/remainingRoute';
import { distanceMeters } from '../../services/geospatial/placeIdentity';
import { turnAnnouncements } from './navigation';
import { guidancePath } from './travelDisplay';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { DriverState } from '../../services/matching/contracts';
import { nextTurn, upcomingTurn, readTurns, routeBends } from '../../services/geospatial/guidance';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import type { RouteFeature } from '../../map/routeGeometry';

function spoken(turn: NonNullable<ReturnType<typeof nextTurn>>) {
  return turn.message + (turn.then ? '. Después, ' + turn.then.toLowerCase() : '');
}

// Fixed-size strokes avoid font-dependent navigation glyphs on Android.
function Maneuver({ turn, straight }: { turn: NonNullable<ReturnType<typeof nextTurn>>; straight: boolean }) {
  const ink = '#CCFFEA';
  if (!straight && turn.circle) return <View accessible={false} style={{width:40,height:40,borderRadius:20,
    borderWidth:4,borderColor:ink,alignItems:'center',justifyContent:'center'}}>
    <VimaText variant="h3" style={{color:ink}}>{turn.exit}</VimaText>
  </View>;
  return <View accessible={false} style={{width:38,height:42,transform:[{scaleX:!straight && turn.left ? -1 : 1}]}}>
    <View style={straight ? {position:'absolute',top:6,left:16,width:6,height:34,borderRadius:3,backgroundColor:ink} :
      {position:'absolute',top:10,left:3,width:29,height:30,borderColor:ink,borderTopWidth:6,borderLeftWidth:6,borderTopLeftRadius:13}} />
    <View style={{position:'absolute',width:19,height:19,top:straight?5:4,left:straight?10:15,
      borderTopWidth:6,borderRightWidth:6,borderColor:ink,transform:[{rotate:straight?'-45deg':'45deg'}]}} />
  </View>;
}

// Only describe a straight stretch if the next 150 m of the actual line support it.
function routeBendsAhead(route?: RouteFeature) {
  const line = route && guidancePath(route.geometry);
  const start = line?.[0];
  if (!start || !line) return true;
  const scale = Math.cos(start[1]! * Math.PI / 180);
  let heading: number | undefined;
  for (const p of line) {
    const x = (p[0]! - start[0]!) * scale, y = p[1]! - start[1]!;
    const distance = Math.hypot(x,y)*111195;
    if (distance < 5) continue;
    const angle = Math.atan2(y,x);
    heading ??= angle;
    if (Math.cos(angle-heading) < 0.985) return true;
    if (distance >= 150) return false;
  }
  return true;
}

type Fix = NonNullable<DriverState['location']>;


export function VoiceGuide({ state, active, route, status, approaching, speed, enabled, setEnabled }: { enabled: boolean; setEnabled: (enabled:boolean)=>void; approaching?: number; speed?: number; route?: RouteFeature; status?: string; state: DriverState; active: boolean }) {
  const theme = useVimaTheme();

  const path = useMemo(() => route && guidancePath(route.geometry), [route]);
  const raw = route?.properties?.vimaTurns;
  const circles = route?.properties?.vimaCircles;
  // Equivalent snapshots can recreate the arrays while speech is playing.
  const instructionKey = useMemo(() => JSON.stringify([raw,circles]),[raw,circles]);
  const steps = useMemo(() => [...readTurns(raw), ...readTurns(circles)].sort((a,b) => a.offset-b.offset), [raw, circles]);
  const bends = useMemo(() => !steps.length && path ? routeBends(path) : [], [steps, path]);
  const arrived = useRef(false);
  const warned = useRef(false);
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
  const announced = useRef(turnAnnouncements());
  const fix = state.location;
  const pickup=state.assignment?.state==='ASSIGNED';
  const title=pickup?'Hacia la recogida':'Hacia el destino';
  const goal=pickup ? state.assignment?.pickup.address || 'Punto de recogida' : state.assignment?.journey?.destination.name;
  const stale = !useNavigationFix(fix?.receivedAt);
  const progress=useMemo(()=>route && fix && !status && !stale ? routeProgress(route,fix.coordinate) : undefined,[route,fix,status,stale]);
  const preview=fix && progress ? upcomingTurn(steps,progress.meters,fix.coordinate) : undefined;
  // A final turn still takes precedence over a proximity cue.
  const approach = active && !status && progress && !preview && approaching !== undefined;
  const nearEnd = approach && approaching <= 30;
  const stoppedNearGoal = nearEnd && approaching <= 15 && speed === 0;
  const arrivalTitle = stoppedNearGoal ? (pickup ? '¿Ya estás en la recogida?' : '¿Llegaste al destino?') : pickup ? 'Recogida cerca' : 'Destino cerca';
  const straight = !!preview && preview.meters > 300 && !routeBendsAhead(progress?.feature);
  const waiting = !active || stale || !!status || !route || !progress;
  const opened=useRef(false);
  useEffect(() => {
    if (waiting && voice && enabled) void voice.stop().catch(() => {});
    if (waiting) previous.current = undefined;
  }, [waiting, voice, enabled]);
  const [cue, showCue] = useState<{time: number; fix: Fix; source: typeof raw; circles: typeof circles; turn: NonNullable<ReturnType<typeof nextTurn>>}>();
  useEffect(() => {
    if (!cue) return;
    const expire = setTimeout(() => showCue(undefined), Math.max(0, cue.time + 10000 - Date.now()));
    return () => clearTimeout(expire);
  }, [cue]);
  useEffect(() => {
    previous.current = undefined;
    announced.current = turnAnnouncements();
    if (enabled && active && voice) return () => { void voice.stop().catch(() => {}); };
  }, [enabled, active, instructionKey, voice]);
  useEffect(() => {
    if (waiting || !fix || !route || !progress) {
      previous.current = undefined;
      return;
    }
    if (nearEnd) {
      if (!arrived.current && enabled && voice) {
        arrived.current = true;
        voice.speak(pickup ? 'Punto de recogida cercano' : 'Destino cercano', {language:'es-MX'});
      }
      return;
    }
    if (approach) {
      if (!warned.current && !arrived.current && voice && enabled) {
        warned.current = true;
        voice.speak((pickup ? 'Recogida' : 'Destino') + ' a unos ' + approaching + ' metros', {language:'es-MX'});
      }
      return;
    }
    if(!opened.current && voice && enabled && progress) {
      opened.current=true;
      const intro=pickup?'Vamos a recoger al pasajero.':'Viaje iniciado.';
      const instruction=preview ? (straight ? 'Continúa derecho. ' : '') + spoken(preview) : (goal?'Sigue la ruta hacia '+goal:'Sigue la ruta marcada');
      if (preview && preview.meters <= 180) announced.current(preview, fix.receivedAt, speed);
      voice.speak(preview && preview.meters <= 180 ? instruction : intro+' '+instruction,{language:'es-MX',onError:()=>{setFailed(true);setEnabled(false);}});
    }
    const before = previous.current;
    if (before && fix.receivedAt <= before.receivedAt) return;
    if (!before || fix.receivedAt - before.receivedAt > 12000) { previous.current=fix; return; }
    if (distanceMeters(before.coordinate,fix.coordinate)<5) return;
    previous.current = fix;
    if (!path) return;
    const hint = nextTurn(path, steps.length ? steps : bends, before.coordinate, fix.coordinate, speed);
    const direction = hint?.left ? 'izquierda' : 'derecha';
    if (preview && hint && preview.id !== hint.id) return;
    const turn = hint && !steps.length ? {...hint, then: undefined, action: 'El trazo gira a la ' + direction,
      message: 'En ' + hint.meters + ' metros, el trazo gira a la ' + direction} : hint;
    if (!turn) return;
    showCue({time: fix.receivedAt, fix, source:raw, circles, turn});
    if (!voice || !enabled || !announced.current(turn, fix.receivedAt, speed, !!steps.length)) return;
    voice.speak(spoken(turn), { language: 'es-MX', onError: () => { setFailed(true); setEnabled(false); } });
  }, [enabled, active, fix, raw, circles, route, preview, progress, pickup, goal, path, steps, voice, status, bends, nearEnd, approach, approaching, waiting, straight, speed, setEnabled]);
  const notice = !active || stale ? 'Esperando GPS…' : status ?? (!route ? 'Preparando ruta…' :
    approach ? nearEnd ? arrivalTitle : 'Últimos metros' : undefined);
  const turn = notice || !progress ? undefined : cue && fix && cue.source===raw && cue.circles===circles &&
    fix.receivedAt>=cue.time && distanceMeters(cue.fix.coordinate,fix.coordinate)<5 ? cue.turn : preview;
  return <ElementEntrance style={{ position: 'absolute', left: 16, top: 10, right: 104, alignItems: 'center', gap: 4 }}>
    {!notice && turn ? <ElementEntrance key={turn.id} style={{alignSelf:'stretch'}}><View accessibilityLiveRegion="polite">
        <View style={{flexDirection:'row',alignItems:'center',backgroundColor:'#07483F',borderRadius:18,padding:12,gap:10}}>
          <Maneuver turn={turn} straight={straight} />
          <View style={{flex:1}}>
            <VimaText variant="caption" style={{textAlign:'center',color:'#C7FFEC'}}>{title}</VimaText>
            <VimaText variant="bodyMedium" style={{textAlign:'center',color:'#D1FFEE',fontWeight:'700',fontVariant:['tabular-nums']}}>{turn.meters>=1000?(turn.meters/1000).toFixed(1)+' km':turn.meters+' m'}</VimaText>
            <VimaText variant="h3" numberOfLines={2} style={{textAlign:'center',color:'#FFFFFF'}}>{straight ? 'Continúa derecho' : turn.street || turn.action}</VimaText>
            {(straight || turn.street) && <VimaText variant="caption" style={{textAlign:'center',color:'#D1FFEE'}}>{turn.action}{straight && turn.street ? ' · ' + turn.street : ''}</VimaText>}
          </View>
        </View>
        {!straight && turn.then && <VimaText variant="bodySmall" style={{textAlign:'center',color:'#FFFFFF',backgroundColor:'#073D36',alignSelf:'center',padding:8,borderBottomLeftRadius:12,borderBottomRightRadius:12}}>Luego · {turn.then}</VimaText>}
      </View></ElementEntrance> : approach ? <ElementEntrance key={nearEnd ? 'near' : 'approach'}
        testID="driver-arrival" style={{alignSelf:'stretch',padding:14,borderRadius:20,backgroundColor:'#064C42',borderWidth:1,borderColor:'#75E9BA'}}>
        <View style={{flexDirection:'row',gap:6,alignItems:'center',justifyContent:'center'}}>
          <VimaGlyph name="place" size={19} color="#75E9BA"/>
          <VimaText variant="caption" style={{textAlign:'center',flexShrink:1,color:'#BFFFE4'}}>{notice}</VimaText>
        </View>
        <VimaText variant="h2" style={{textAlign:'center',color:'#FFFFFF'}}>{approaching < 5 ? 'Aquí cerca' : 'A ' + approaching + ' m'}</VimaText>
        {goal && <VimaText variant="bodySmall" numberOfLines={2} style={{textAlign:'center',color:'#E0FFF5'}}>{goal}</VimaText>}
      </ElementEntrance> : <View style={{alignSelf:'stretch',padding:14,borderRadius:18,backgroundColor:'#07483F'}}>
        <VimaText variant="bodyMedium" style={{textAlign:'center',color:'#BAFFE7'}}>{title}</VimaText>
        <VimaText variant="h3" numberOfLines={2} style={{textAlign:'center',color:'#FFFFFF'}}>{notice ?? goal ?? 'Sigue la ruta marcada'}</VimaText>
        {!notice && <VimaText variant="caption" style={{textAlign:'center',color:'#D1FFEE'}}>{progress?'Sigue la ruta marcada':'Ubicando sobre la ruta…'}</VimaText>}
      </View>}
    <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:6}}>
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: enabled }} accessibilityLabel="Avisos de navegación"
      onPress={() => { setFailed(false); setEnabled(!enabled); }}
      style={({pressed})=>({ flexDirection:'row',gap:8,alignItems:'center',borderRadius: 16, minHeight: 44,
        justifyContent: 'center', paddingHorizontal: 12, backgroundColor: theme.roles.elevatedSurface,opacity:pressed?0.8:1 })}>
      <View accessible={false} style={{height:20,flexDirection:'row',alignItems:'center',gap:2}}>
        {[6,12,20,14,8].map((height,i)=><View key={i} style={{width:3,borderRadius:2,height:enabled && !failed ? height : 4,
          backgroundColor:failed ? theme.roles.danger : enabled ? theme.roles.positiveStrong : theme.roles.controlMuted}}/>)}
      </View>
      <VimaText variant="bodySmall" style={{flexShrink:1,textAlign:'center'}}>{failed ? 'Voz no disponible' : enabled ? 'Silenciar voz' : 'Activar voz'}</VimaText>
    </Pressable>
    {turn && enabled && voice && <Pressable accessibilityRole="button" accessibilityLabel="Repetir indicación"
      onPress={() => { if (fix && Date.now()-fix.receivedAt < 10000) voice.speak(spoken(turn),{language:'es-MX'}); }}
      style={({pressed})=>({minHeight:44,width:44,borderRadius:16,alignItems:'center',justifyContent:'center',
        backgroundColor:pressed?theme.roles.pressedSurface:theme.roles.elevatedSurface})}>
      <VimaGlyph name="refresh" color={theme.roles.positiveStrong} size={24}/>
    </Pressable>}
    </View>
  </ElementEntrance>;
}
