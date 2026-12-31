import { semanticHaptics } from '../../motion/haptics';
import { useJourneyPanel } from '../../design/components/useJourneyPanel';
import { observePreview, previewFix } from './localPreview';
import { motionReading, type MotionReading } from './travelDisplay';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Pressable, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useDriverLifecycle } from '../../dev/driver/useDriverLifecycle';
import { DriverLifecycleControls } from '../../features/driver/DriverLifecycleControls';
import type { MatchingClient } from '../../services/matching/client';
import type { DriverState } from '../../services/matching/contracts';
import { createDriverActions } from '../../services/matching/driverActions';
import { DriverRideShell } from '../../features/driver/DriverRideShell';
import { DriverAccountPanel } from '../../features/driver/DriverAccountPanel';
import { driverSafetySummary, showTripSafety } from '../safety/tripActions';
import { VimaButton } from '../../design/components/VimaButton';
import { DriverMapPanel } from '../../features/driver/DriverMapPanel';
import { driverSheetInteraction, driverViewportPhase } from '../../features/driver/driverViewport';
import { DriverOffer } from '../../features/driver/DriverOffer';
import { type DriverConnection } from '../../features/driver/driverPresentation';
import { useVimaTheme } from '../../design/themes';
import { useDriverMap } from '../../features/driver/useDriverMap';
import { createDriverLocationSession, type DriverLocationStopReason } from '../../dev/driver/locationSession';
import { driverOperationId } from '../../services/matching/operationId';

export function DriverSurface({ navigate, client, accountId, available, product, restricted, profileApi, onLeave, onSession }: { navigate?: import('../../services/geospatial/client').GeospatialClient['route']; client: MatchingClient; accountId: string;
  available: boolean; product?: boolean; restricted?: boolean; profileApi?: import('../../services/api/client').ApiClient; onLeave?: () => void; onSession?: () => void }) {
  const theme = useVimaTheme();
  const queryClient = useQueryClient(); const key = ['driver', accountId];
  const state = useQuery({ queryKey: key, queryFn: ({ signal }) => client.driver(signal), enabled: available, retry: false,
    structuralSharing: (old, next) => old && (old as DriverState).revision >= (next as DriverState).revision ? old : next });
  const tripLifecycle = useDriverLifecycle(client, accountId, snapshot => queryClient.setQueryData<DriverState>(['driver', accountId],
    old => old && old.revision >= snapshot.revision ? old : snapshot), product ? 'product' : undefined);
  const latest = useRef(state.data);
  const tripOps = useRef(tripLifecycle);
  useLayoutEffect(() => { latest.current = state.data; tripOps.current = tripLifecycle; }, [state.data, tripLifecycle]);
  const syncTrip = tripLifecycle.sync;
  const connection = useSyncExternalStore(client.subscribeConnection, client.getConnection, client.getConnection);
  const [focused, setFocused] = useState(false); const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [permissionPromptActive, setPermissionPromptActive] = useState(false);
  const [error, setError] = useState(''); const [, refreshActions] = useState(0); const [now, setNow] = useState(() => Date.now());
  const [actions] = useState(() => createDriverActions(client, {
    changed: () => refreshActions(value => value + 1), error: setError,
    received: snapshot => queryClient.setQueryData<DriverState>(['driver', accountId], old => old && old.revision >= snapshot.revision ? old : snapshot),
    settled: () => { void queryClient.invalidateQueries({ queryKey: ['driver', accountId] }); },
  }));
  const { pending } = actions; const busy = actions.inFlight.current;
  useEffect(() => { actions.resume(); return () => actions.dispose(); }, [actions]);
  useLayoutEffect(() => { if (state.data) actions.receive(state.data); }, [actions, state.data]);
  const locationSession = useRef<ReturnType<typeof createDriverLocationSession> | undefined>(undefined);
  const actualForeground = useRef(AppState.currentState === 'active');
  const permissionPrompt = useRef(false);
  const lifecycle = useRef({ accountId, client, available, focused, foreground, permissionPromptActive, tracksLocation: false });
  const reportPermissionPrompt = useCallback((active: boolean) => {
    permissionPrompt.current = active; setPermissionPromptActive(active);
  }, []);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => { const listener = AppState.addEventListener('change', value => {
    const active = value === 'active'; actualForeground.current = active; locationSession.current?.setForeground(active);
    if (active || !permissionPrompt.current) setForeground(active);
  }); return () => listener.remove(); }, []);
  const realtimeAllowed = available && focused && (foreground || permissionPromptActive);
  useEffect(() => {
    if (!realtimeAllowed) return;
    void queryClient.invalidateQueries({ queryKey: ['driver', accountId] });
    const stop = client.subscribeDriver(() => { void queryClient.invalidateQueries({ queryKey: ['driver', accountId] }); });
    return () => {
      const current = lifecycle.current;
      const reason = !current.focused ? 'unsubscribe_unfocus'
        : !current.available ? 'unsubscribe_availability'
          : !current.foreground && !current.permissionPromptActive ? 'unsubscribe_background'
            : current.accountId !== accountId || current.client !== client ? 'unsubscribe_account' : 'abort';
      stop(reason);
    };
  }, [client, accountId, queryClient, realtimeAllowed]);
  const availability = state.data?.availability;
  const [motion, setMotion] = useState<MotionReading>();
  useEffect(() => {
    if (!motion) return;
    const timer = setTimeout(() => setMotion(undefined), Math.max(0, motion.captured + 10000 - Date.now()));
    return () => clearTimeout(timer);
  }, [motion]);
  const [preview, setPreview] = useState<{owner:string; fix: NonNullable<DriverState['location']>}>();
  const observe = useCallback((sample: Parameters<typeof previewFix>[0]) => {
    const fix = previewFix(sample);
    if (fix) setPreview(old => old?.owner === accountId && old.fix.receivedAt >= fix.receivedAt ? old : {owner:accountId,fix});
  },[accountId]);
  const visible = foreground && focused && available && !restricted;
  useEffect(() => {
    if (!visible) return;
    if (availability !== 'OFFLINE' && availability !== 'PAUSED') return;
    return observePreview(async () => (await Location.getForegroundPermissionsAsync()).granted,
      (emit,fail) => Location.watchPositionAsync({accuracy:Location.Accuracy.High,timeInterval:5000,distanceInterval:0},emit,fail), observe);
  },[availability,visible,observe]);
  useEffect(() => {
    if (!preview) return;
    const timer = setTimeout(() => setPreview(old => old === preview ? undefined : old),
      visible ? Math.max(0,preview.fix.receivedAt + 30000 - Date.now()) : 0);
    return () => clearTimeout(timer);
  },[preview,visible]);
  const assigned = availability === 'ASSIGNED';
  const tracksLocation = availability === 'LOCATING' || availability === 'AVAILABLE' || availability === 'ASSIGNED';
  useEffect(() => { if (realtimeAllowed && connection === 'online') void syncTrip(); }, [realtimeAllowed, connection, syncTrip]);
  const awaitingReceipt = tripLifecycle.pendingCommands.some(c =>
    c.name === 'finish' || c.name === 'cash_received' || c.name === 'cash_problem');
  // A request can time out while the event stream remains online.
  useEffect(() => {
    if (!realtimeAllowed || connection !== 'online' || !awaitingReceipt || tripLifecycle.busy) return;
    let cancelled = false;
    let delay = 4000;
    const retry = async () => {
      await syncTrip();
      if (cancelled) return;
      delay = Math.min(30000, delay * 2);
      timer = setTimeout(retry, delay);
    };
    let timer = setTimeout(retry, delay);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [realtimeAllowed, connection, awaitingReceipt, tripLifecycle.busy, syncTrip]);
  useLayoutEffect(() => {
    lifecycle.current = { accountId, client, available, focused, foreground, permissionPromptActive, tracksLocation };
  }, [accountId, client, available, focused, foreground, permissionPromptActive, tracksLocation]);
  useEffect(() => {
    if (!tracksLocation || !focused) return;
    const session = createDriverLocationSession({
      foreground: actualForeground.current, onPermissionPromptChange: reportPermissionPrompt,
      location: { getForegroundPermissionsAsync: Location.getForegroundPermissionsAsync,
        requestForegroundPermissionsAsync: Location.requestForegroundPermissionsAsync,
        getProviderStatusAsync: Location.getProviderStatusAsync, getLastKnownPositionAsync: () => Location.getLastKnownPositionAsync(),
        watchPositionAsync: Location.watchPositionAsync,
        balancedAccuracy: assigned ? Location.Accuracy.High : Location.Accuracy.Balanced }, operationId: () => driverOperationId('location'),
      onSample: observe,
      send: async (coordinate, heading, id, signal, capturedAt, speed) => {
        const a = latest.current?.assignment;
        if (a && !signal.aborted && capturedAt && Math.abs(Date.now() - capturedAt) <= 10000) {
          const reading = motionReading(a.value.id + ':' + a.state, capturedAt, speed, heading);
          setMotion(old => old && old.captured >= capturedAt ? old : reading);
        }
        if (latest.current?.assignment?.state === 'IN_PROGRESS') {
          if (!tripOps.current.pendingCommands.some(c => c.name === 'finish')) await tripOps.current.telemetry(latest.current, coordinate, capturedAt ?? Date.now(), heading);
          return { availability: latest.current.availability, revision: latest.current.revision };
        }
        const snapshot = await client.location(coordinate, heading, id, signal);
        if (!signal.aborted) { setError(''); queryClient.setQueryData<DriverState>(['driver', accountId], old => old && old.revision >= snapshot.revision ? old : snapshot); }
        return { availability: snapshot.availability, revision: snapshot.revision };
      }, onError: setError,
    });
    locationSession.current = session;
    return () => {
      if (locationSession.current === session) locationSession.current = undefined;
      const current = lifecycle.current;
      const reason: DriverLocationStopReason = current.accountId !== accountId || current.client !== client ? 'account_changed'
        : !current.focused ? 'unfocused' : !current.tracksLocation ? 'availability_changed' : 'unmount';
      session.stop(reason);
    };
  }, [client, accountId, queryClient, assigned, tracksLocation, focused, reportPermissionPrompt, observe]);
  const expiresAt = state.data?.offer?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const initial = setTimeout(() => setNow(Date.now()), 0);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearTimeout(initial); clearInterval(timer); };
  }, [expiresAt]);
  const data = state.data; const offer = data?.offer;
  const unavailable = !!offer && actions.unavailableOffer.current === offer.id;
  const notified = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!offer || !visible || connection !== 'online' || unavailable || offer.expiresAt <= Date.now() || notified.current === offer.id) return;
    notified.current = offer.id;
    void semanticHaptics('offerReceived');
  }, [offer, visible, connection, unavailable]);
  const [accountFrame, setAccountFrame] = useState({ phase: '', open: false });
  const closeAccount = useCallback(() => setAccountFrame(current => ({ ...current, open: false })), []);
  const [frameHeight, setFrameHeight] = useState(0);
  const [minimum, setMinimum] = useState({ phase: '', height: 0 });
  const [visibleHeight, setVisibleHeight] = useState<{ phase: string; height: number }>();
  const phase = driverViewportPhase(data);
  // An incoming offer or an operational transition must never remain behind account settings.
  const accountOpen = accountFrame.phase === phase && accountFrame.open;
  if (accountFrame.phase !== phase) setAccountFrame({ phase, open: false });
  const reportMinimum = useCallback((height: number) => setMinimum({ phase, height: height + 34 }), [phase]);
  const baseInteraction = useMemo(() => driverSheetInteraction(frameHeight, phase,
    minimum.phase === phase ? minimum.height : 0), [frameHeight, phase, minimum]);
  const panel = useJourneyPanel(baseInteraction,
    phase === 'IN_PROGRESS' && connection === 'online' && !error && !state.error && !tripLifecycle.error &&
    !busy && !tripLifecycle.busy && !tripLifecycle.pendingCommands.length ? data?.assignment?.value.id : undefined);
  const { interaction } = panel;
  const sheetHeight = visibleHeight?.phase === phase ? visibleHeight.height
    : interaction ? frameHeight - interaction.targetOffset : 0;
  const localMode = availability === 'OFFLINE' || availability === 'PAUSED' || availability === 'LOCATING';
  const local = visible && preview?.owner === accountId ? preview.fix : undefined;
  const mapState = useMemo(() => data && (localMode || (assigned && local && local.receivedAt >= (data.location?.receivedAt ?? 0)))
    ? {...data, location:local} : data,[data,localMode,local,assigned]);
  const driverMap = useDriverMap(mapState, foreground && focused && connection === 'online', { height: frameHeight, sheetHeight }, navigate, motion, visible && !!local);
  const reportVisibleHeight = useCallback((height: number) => setVisibleHeight({ phase, height }), [phase]);
  const safety = product && data ? driverSafetySummary(data) : undefined;
  const onSafety = safety ? () => showTripSafety(safety, true) : undefined;
  const renderLifecycle = (section: 'primary' | 'secondary') => data?.assignment ? <DriverLifecycleControls key={data.assignment.value.id + data.assignment.state + section} section={section}
    assignment={data.assignment} busy={tripLifecycle.busy || busy} queued={tripLifecycle.queued} pendingCommands={tripLifecycle.pendingCommands}
    onSync={() => { void tripLifecycle.sync(); }} onCommand={command => { void tripLifecycle.command(data, command); }} /> : null;
  return <SafeAreaView style={[styles.fill, { backgroundColor: theme.roles.background }]}>
    <KeyboardAvoidingView style={styles.fill} behavior="height" enabled={data?.assignment?.state === 'ARRIVED_PICKUP'}>
    <View testID="driver-useful-frame" style={styles.fill} onLayout={event => setFrameHeight(event.nativeEvent.layout.height)}>
    <DriverRideShell {...driverMap} sheet={{ interaction, floating: true, waitForGeometry: true, adjustableHeaderLabel: panel.enabled ? undefined : 'Panel del viaje',
      folded: phase === "IN_PROGRESS" ? panel.folded : undefined, openHeight: panel.openHeight, onSnap: panel.enabled ? panel.onSnap : undefined,
      onVisibleHeightChange: reportVisibleHeight,
      header: panel.enabled ? <Pressable testID="driver-sheet-handle" style={styles.dragArea}
        accessibilityRole="button" accessibilityLabel={panel.folded ? 'Mostrar viaje' : 'Ocultar viaje'}
        accessibilityState={{ expanded: !panel.folded }} onPress={panel.toggle} hitSlop={10}>
        <View style={[styles.handle, { backgroundColor: theme.roles.handle }]} />
      </Pressable> : <View testID="driver-sheet-handle" style={styles.dragArea}><View style={[styles.handle, { backgroundColor: theme.roles.positiveStrong }]} /></View> }}
      renderPhase={() => offer ? <View onLayout={event => reportMinimum(event.nativeEvent.layout.height)}>
    <DriverOffer key={offer.id} offer={offer} revision={data!.revision} now={now} disabled={busy || !!pending.current || unavailable}
      error={unavailable ? 'Esta oferta ya no está disponible.' : error} retryAvailable={!!pending.current} retryDisabled={busy} submitting={busy}
      onAccept={() => { void actions.startDriverAction({ kind: 'offer_accept', offerId: offer.id, requestId: offer.requestId }); }}
      onReject={() => { void actions.startDriverAction({ kind: 'offer_reject', offerId: offer.id, requestId: offer.requestId }); }}
      onRetry={() => { void actions.retryPendingDriverAction(); }} /></View>
    : <DriverMapPanel onSafety={onSafety} restricted={restricted} state={mapState} onMinimumHeight={reportMinimum} connection={connection as DriverConnection} configured={available}
    onAccount={() => setAccountFrame({ phase, open: true })}
    busy={busy || tripLifecycle.busy} error={tripLifecycle.error || error || (state.error ? 'No se pudo leer el estado.' : '')} retryAvailable={!!pending.current}
    lifecycleControls={renderLifecycle('primary')} lifecycleSecondary={renderLifecycle('secondary')}
    onAvailable={() => { void actions.startDriverAction({ kind: 'availability_available' }); }}
    onOffline={() => { void actions.startDriverAction({ kind: 'availability_offline' }); }}
    onCancelAssignment={(requestId) => { void actions.startDriverAction({ kind: 'assignment_cancel', requestId, assignmentId: data!.assignment!.value.id }); }}
    onRetry={() => { void actions.retryPendingDriverAction(); }} />} />
    {panel.folded && onSafety && <View style={{position:'absolute',left:16,bottom:94}}>
      <VimaButton secondary compact icon="shield" label="Seguridad" onPress={onSafety} />
    </View>}
    {accountOpen && data ? <View testID="driver-account-overlay" style={styles.account} accessibilityViewIsModal>
      <DriverAccountPanel key={accountId} accountId={accountId} cashClient={product && !restricted ? client : undefined} state={data} profileApi={restricted ? undefined : profileApi} onClose={closeAccount} onLeave={onLeave} onSession={onSession} /></View> : null}
    </View></KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({ account: { ...StyleSheet.absoluteFill, zIndex: 30 }, fill: { flex: 1 }, dragArea: { height: 24, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 32, height: 4, borderRadius: 2 } });
