import { useApproach, useNavigationFix } from '../../map/useApproach';
import { driveView, roadAhead } from './travelDisplay';
import { useSharedPoints } from '../../services/storage/sharedPoints';
import { useArrivalEstimate } from './useArrivalEstimate';
import { type MotionReading } from './travelDisplay';
import { useNavigationRoute } from './useNavigationRoute';
import { useRemainingRoute } from '../../map/useRemainingRoute';
import { LocalLandmarks } from '../../map/LocalLandmarks';
import { VoiceGuide } from './VoiceGuide';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Camera, type RecenterIntent } from '../../map/Camera';
import { locationRecenterZoom, type CameraTarget } from '../../map/models';
import { useFreshVehicleLocation } from '../../map/useFreshVehicleLocation';
import { DriverVehicleMarker, drivingArtwork } from '../../map/DriverVehicleMarker';
import { RouteLayer } from '../../map/RouteLayer';
import { TrafficFlowLayer, TrafficOrder } from '../../map/TrafficFlowLayer';
import { IncidentLayer } from '../../map/IncidentLayer';
import { MapPlacePin } from '../../map/MapPlacePin';
import { MapControls } from '../passenger/MapControls';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { MapCompass } from '../passenger/MapCompass';
import { VimaThemeToggle } from '../../design/components/VimaThemeToggle';
import { mapLayerStorage } from '../../services/storage/mapLayers';
import { defaultTrafficLayers, mapLayerCapabilities } from '../../map/traffic';
import { advanceDriverCamera, initialDriverCameraIntent, driverMapContent } from './driverMapModel';
import type { DriverState } from '../../services/matching/contracts';
import type { VimaMapProps } from '../../map/VimaMap';

const followMotion = { duration: 520, easing: 'ease' } as const;

export function useDriverMap(state: DriverState | undefined, online: boolean, viewport?: { height: number; sheetHeight: number }, navigate?: import('../../services/geospatial/client').GeospatialClient['route'], motion?: MotionReading, localGPS = false) {
  const shared = useSharedPoints();
  const theme = useVimaTheme();
  const [controlledTarget, setControlledTarget] = useState<CameraTarget>();
  const [recenter, setRecenter] = useState<RecenterIntent>();
  const [camera, setCamera] = useState(() => ({ state, intent: advanceDriverCamera(initialDriverCameraIntent, state) }));
  // Reconcile authority before committing children; no effect-driven second camera render.
  let intent = camera.intent;
  if (camera.state !== state) {
    intent = advanceDriverCamera(camera.intent, state);
    setCamera({ state, intent });
  }
  const viewportSheetHeight = viewport?.sheetHeight;
  const offerFit = !!state?.offer?.legs && !!intent.target.coordinates;
  const [fitRevision, refit] = useState(0);
  const target = useMemo(() => ({ fitRevision, ...intent.target, pitch:0, bearing:0, padding: viewportSheetHeight !== undefined
    ? { top: 112, bottom: viewportSheetHeight + (offerFit ? 76 : 40), left: offerFit ? 44 : 32, right: intent.target.center ? 32 : 76 } : intent.target.padding }),
    [intent.target, viewportSheetHeight, offerFit, fitRevision]);
  if (recenter && (offerFit || state?.assignment)) setRecenter(undefined);
  const [layers, setLayers] = useState(defaultTrafficLayers);
  const [open, setOpen] = useState(false); const [bearing, setBearing] = useState(0);
  const [ready, setReady] = useState(false); const [failed, setFailed] = useState(false); const [north, setNorth] = useState<number>();
  const capabilities = mapLayerCapabilities(process.env.EXPO_PUBLIC_TOMTOM_DISPLAY_KEY);
  useEffect(() => { let active = true; void mapLayerStorage.read().then(value => { if (active) setLayers(value); }); return () => { active = false; }; }, []);
  const lastGesture = useRef(0);
  const map = useMemo<VimaMapProps>(() => ({ compass: false, onDidFinishLoadingMap: () => { setReady(true); setFailed(false); },
    onDidFailLoadingMap: () => setFailed(true),
    onRegionIsChanging: event => { if (event.nativeEvent.userInteraction) {
      lastGesture.current = Date.now();
      setControlledTarget(intent.target);
    } if (Number.isFinite(event.nativeEvent.bearing)) setBearing(event.nativeEvent.bearing); },
    onRegionDidChange: event => { if (Number.isFinite(event.nativeEvent.bearing)) setBearing(event.nativeEvent.bearing); },
  }), [intent.target]);
  const content = driverMapContent(state);
  const waiting = state?.assignment?.state === 'ARRIVED_PICKUP';
  const tracking = waiting || state?.assignment?.state === 'IN_PROGRESS' || state?.assignment?.state === 'ASSIGNED';
  useEffect(() => {
    if (!tracking || !controlledTarget) return;
    let resume: ReturnType<typeof setTimeout>;
    const resumeWhenIdle = () => {
      const remaining = lastGesture.current + 12000 - Date.now();
      if (remaining > 0) resume = setTimeout(resumeWhenIdle, remaining);
      else setControlledTarget(undefined);
    };
    resume = setTimeout(resumeWhenIdle, 12000);
    return () => clearTimeout(resume);
  }, [tracking, controlledTarget]);
  const guidance = useNavigationRoute(state, content.route, online, navigate);
  const remaining = useRemainingRoute(guidance.route, content.location?.coordinate,
    tracking ? state?.assignment?.value.id + ':' + state?.assignment?.state : undefined);
  const x = tracking ? content.location?.coordinate[0] : undefined;
  const y = tracking ? content.location?.coordinate[1] : undefined;
  const leg = state?.assignment?.value.id + ':' + state?.assignment?.state;
  const [northLock, lock] = useState<string>();
  const [voiceEnabled,setVoiceEnabled] = useState(true);
  const usable = online || localGPS;
  const live = tracking && usable && motion?.leg === leg ? motion : undefined;
  const road = useMemo(()=>x===undefined || y===undefined || guidance.status ? undefined :
    roadAhead(guidance.route,[x,y]),[guidance.route,guidance.status,x,y]);
  const course = northLock === leg ? 0 : live?.bearing ?? road;
  const estimate = useArrivalEstimate(leg, guidance.route,
    tracking && usable && !guidance.status ? content.location?.coordinate : undefined,
    content.location?.receivedAt, guidance.seconds);
  const approaching = useApproach(guidance.route, tracking && usable && !guidance.status ? content.location?.coordinate : undefined,
    content.location?.receivedAt, (content.destination ?? content.pickup)?.coordinate);
  const navigationFresh = useNavigationFix(tracking ? content.location?.receivedAt : undefined);
  const nearEnd = approaching !== undefined && approaching <= 30;
  const height=viewport?.height ?? 0;
  const northUp=northLock===leg;
  // Hold a wider view through small speed changes near the highway threshold.
  const [wideLeg, setWideLeg] = useState<string>();
  const fast = live?.speed !== undefined && live.speed > (wideLeg === leg ? 55 : 65);
  if (wideLeg !== (fast ? leg : undefined)) setWideLeg(fast ? leg : undefined);
  const room = height - (viewportSheetHeight ?? 0);
  const compactPin = waiting && room < 215;
  const follow = useMemo<CameraTarget | undefined>(() => x === undefined || y === undefined ? undefined : {
    center: [x, y], bearing: course, ...driveView(height,viewportSheetHeight ?? 0,northUp,fast),
    ...(compactPin ? {padding:{left:0,right:0,top:0,bottom:viewportSheetHeight ?? 0}} : {}),
  }, [x, y, height, viewportSheetHeight, course, northUp, fast, compactPin]);
  const fresh=useFreshVehicleLocation(tracking?content.location:undefined);
  const pinned=!!(follow && usable && navigationFresh && fresh && ready && !failed && height>0 && !northUp && controlledTarget!==intent.target);
  const carY=(height+(follow?.padding?.top??0)-(follow?.padding?.bottom??0))/2;
  return { map, mapContent: <>
    <Camera target={follow ?? target} motion={follow ? followMotion : undefined} initialTarget={intent.target} ready={ready && (!viewport || viewport.height > 0)}
      mode={controlledTarget === intent.target ? 'user-controlled' : 'automatic'}
      recenter={ready && !offerFit && !tracking ? recenter : undefined} recenterPadding={follow?.padding ?? target.padding} northRequest={ready ? north : undefined} />
    {ready && !state?.offer && !state?.assignment ? <LocalLandmarks personal={shared.points} center={content.location?.coordinate} /> : null}
    <DriverVehicleMarker pinned={pinned} color={state?.profile?.vehicle?.color} driving={tracking && !northUp && controlledTarget !== intent.target} key={state?.accountId} location={content.location} sequence={state?.revision ?? 0} online={online} />
    {(capabilities.traffic || capabilities.incidents) ? <TrafficOrder beforeId="driver-vehicle-acquisition" /> : null}
    {capabilities.traffic ? <TrafficFlowLayer enabled={layers.traffic} /> : null}
    {capabilities.incidents ? <IncidentLayer enabled={layers.incidents} /> : null}
    {content.offeredTrip && <RouteLayer beforeId="driver-vehicle-acquisition" id="driver-offer-trip" data={content.offeredTrip}
      state="active" activeTone="greenDark" appearance={{width: 5, opacity: 1, cap: 'round', join: 'round'}} />}
    {remaining ? <RouteLayer beforeId="driver-vehicle-acquisition" id={content.destination && !content.offeredTrip ? 'driver-trip-route' : 'driver-pickup-route'} data={remaining} state="active" activeTone="accentBlue"
      appearance={{ width: tracking ? 6 : 4, opacity: 1, cap: 'round', join: 'round' }} /> : null}
    {content.pickup ? <MapPlacePin place={content.pickup} kind="origin" nearby={nearEnd} id="driver-pickup" /> : null}
    {content.destination ? <MapPlacePin place={content.destination} kind="destination" nearby={nearEnd} id="driver-destination" /> : null}

  </>, mapOverlay: <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
    {pinned && nearEnd && !compactPin && <View pointerEvents="none" testID="vehicle-arrival-ring"
      style={{position:'absolute',top:carY-48,alignSelf:'center',width:96,height:96,borderRadius:48,
        borderWidth:3,borderColor:'#0BA578',backgroundColor:'rgba(18,194,135,0.16)'}} />}
    {pinned && <View pointerEvents="none" style={{position:'absolute',top:carY-(compactPin ? 27 : 40),left:0,right:0,alignItems:'center'}}>
      <Image testID="driver-camera-car" source={drivingArtwork(state?.profile?.vehicle?.color)} resizeMode="contain"
        fadeDuration={0} style={compactPin ? {width:44,height:54} : {width:65,height:80}} />
    </View>}
    {tracking && !waiting && state?.assignment ? <VoiceGuide enabled={voiceEnabled} setEnabled={setVoiceEnabled} key={leg} state={state} route={guidance.route} status={guidance.status} active={usable} approaching={approaching} speed={live?.speed} /> : null}
    {tracking && usable && navigationFresh && !open && (viewport?.height ?? 0) - (viewport?.sheetHeight ?? 0) > 290 &&
      ((estimate && approaching === undefined && fresh) || live?.speed !== undefined) ? <View pointerEvents="none" style={{position:'absolute', right:64,
        bottom:(viewport?.sheetHeight ?? 0)+42, left:64, alignItems:'center'}}>
        <VimaText variant="bodyMedium" style={{textAlign:'center',fontVariant:['tabular-nums'],backgroundColor:'#064C42', color:'#FFFFFF', fontWeight:'700', paddingHorizontal:8, paddingVertical:8, borderRadius:16, overflow:'hidden'}}>
          {[live?.speed !== undefined ? live?.speed + ' km/h' : '', approaching !== undefined ? "" : estimate ? estimate.meters < 1000 ? estimate.meters + ' m' :
            (estimate.meters/1000).toFixed(1) + ' km' : '', approaching === undefined && estimate?.minutes ? '≈ ' + estimate.minutes + ' min' : ''].filter(Boolean).join(' · ')}
        </VimaText>
      </View> : null}
    {!compactPin && <><View pointerEvents="box-none" style={styles.theme}>
      <VimaThemeToggle segmented touchSize={44} />
    </View>
    <View testID="driver-map-controls" pointerEvents="box-none" style={[styles.chrome, { bottom: (viewport?.sheetHeight ?? 0) + 12 }]}>
    <MapControls roundedSquare available={capabilities.traffic || capabilities.incidents} capabilities={capabilities} layers={layers} open={open}
      compass={<MapCompass roundedSquare bearing={bearing} ready={ready && !failed} onPress={() => { if (tracking) lock(leg); setNorth(value => (value ?? 0) + 1); }} />}
      recenter={{ label: offerFit ? 'Ver ambas rutas' : follow ? 'Seguir vehículo' : 'Centrar ubicación', disabled: !ready || failed || !content.location, onPress: () => {
        lock(undefined);
        if (offerFit) { setControlledTarget(undefined); refit(n=>n+1); return; }
        if (follow) { setControlledTarget(undefined); return; }
        const coordinate = content.location?.coordinate;
        if (coordinate) setRecenter(value => ({ coordinate, sequence: (value?.sequence ?? 0) + 1, zoom: locationRecenterZoom }));
      } }}
      onOpen={() => setOpen(value => !value)} onToggle={layer => {
        if (!capabilities[layer]) return;
        const next = { ...layers, [layer]: !layers[layer] }; setLayers(next); void mapLayerStorage.write(next).catch(() => {});
      }} />
    </View>
    </>}
    {failed ? <View pointerEvents="none" style={[styles.notice, { backgroundColor: theme.roles.surface }]}>
      <VimaText variant="bodySmall">No se pudo cargar el mapa. Revisa tu conexión.</VimaText>
    </View> : null}
  </View> };
}
const styles = StyleSheet.create({
  chrome: { position: 'absolute', right: 16 },
  theme: { position: 'absolute', right: 16, top: 10 },
  notice: { position: 'absolute', top: 112, left: 16, right: 76, padding: 8, borderRadius: 12 },
});
