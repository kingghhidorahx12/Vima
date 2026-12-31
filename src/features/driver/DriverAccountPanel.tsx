import { RideAlerts } from '../auth/RideAlerts';
import { HorizonBanner } from '../../motion/JourneyHorizon';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { MatchingClient } from '../../services/matching/client';
import { vehicleIllustration } from '../../design/components/vehicleIllustration';
import { driverPresentation } from './driverPresentation';
import { cashActivity, fuelCostMinor, type CashFilter } from './cashActivity';
import { JourneyLoading } from '../../motion/JourneyLoading';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, Image, Pressable, TextInput, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { VimaText } from '../../design/primitives';
import { VimaButton } from '../../design/components/VimaButton';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { useVimaTheme, useVimaThemeControl } from '../../design/themes';
import { passengerSurfaces } from '../../design/presentation';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { motionTimings } from '../../motion/timing';
import type { DriverState } from '../../services/matching/contracts';

/** Presentation of an already-authorized Driver snapshot. Never grants a role or edits its profile. */
export function DriverAccountPanel({ accountId, cashClient, state, onClose, onLeave, onSession }: { accountId?: string; cashClient?: MatchingClient; state: DriverState; onClose: () => void; onLeave?: () => void; onSession?: () => void }) {
  const theme = useVimaTheme(); const control = useVimaThemeControl(); const policy = useMotionPolicy();
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => subscription.remove();
  }, [onClose]));
  const scroll = useRef<ScrollView>(null);
  const cashOffset = useRef(0);
  const profile = state.profile; const initials = profile.driver.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const modelImage = vehicleIllustration(profile.vehicle);
  const card = { backgroundColor: theme.roles.elevatedSurface, borderColor: theme.roles.border };
  return <ElementEntrance testID="driver-account-panel" timing={motionTimings.state}
    style={[styles.page, { backgroundColor: theme.roles.background }]}>
    <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <VimaText variant="h2" style={{textAlign:"center"}}>Mi cuenta de conductor</VimaText>
      <View style={[styles.card, card]}>
        <HorizonBanner /><View style={{alignItems:"center",gap:8}}><View style={[styles.avatar, { backgroundColor: theme.roles.positiveWash }]}>
          <VimaText variant="h3" style={{ color: theme.roles.positiveStrong }}>{initials}</VimaText></View>
          <View style={{alignItems:"center"}}><VimaText variant="h3" style={{textAlign:"center"}}>{profile.driver.name}</VimaText>
            <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>{profile.driver.rating == null ? 'Nuevo conductor · Sin valoraciones' : `Calificación ${profile.driver.rating}`}</VimaText></View></View>
      </View>
      {cashClient && accountId ? <VimaButton secondary compact icon="payment" label="Ver mis cobros"
        onPress={() => scroll.current?.scrollTo({ y: cashOffset.current, animated: !policy.reducedMotion })} /> : null}
      <View style={[styles.card, card]}><View style={styles.identity}><VimaGlyph name="car" color={theme.roles.control} />
        <VimaText variant="bodyMedium">Mi vehículo</VimaText></View>
        {modelImage && <View style={styles.vehicleArt}>
          <Image source={modelImage} resizeMode="contain" accessibilityLabel="Ilustración del modelo del vehículo" style={styles.model} />
          <VimaText variant="caption" style={{ color: theme.roles.textSecondary }}>Ilustración del modelo</VimaText>
        </View>}
        {cashClient && accountId && <VimaText variant="bodySmall" style={{ color: theme.roles.positiveStrong }}>Cuenta habilitada para conducir</VimaText>}
        <VimaText variant="caption" style={{color:theme.roles.textSecondary}}>Disponibilidad · {driverPresentation(state).title}</VimaText>
        <VimaText variant="bodySmall">{profile.vehicle.name} · {profile.vehicle.color}</VimaText>
        <VimaText variant="bodyMedium" selectable>{profile.vehicle.plate}</VimaText></View>
      {cashClient && accountId ? <RideAlerts owner={accountId} /> : null}
      {cashClient && accountId ? <View onLayout={event => { cashOffset.current = event.nativeEvent.layout.y; }}
        style={[styles.card, card]}><CashHistory key={accountId} accountId={accountId} client={cashClient} /></View> : null}
      <View style={[styles.card, card]}><VimaText variant="bodyMedium">Ajustes</VimaText>
        <VimaButton secondary icon={control.name === 'dark' ? 'sun' : 'moon'} label={control.name === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro'} onPress={control.toggleTheme} />
        <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary }}>
          {policy.reducedMotion ? 'Animaciones reducidas activas' : 'Movimiento según los ajustes del dispositivo'}
        </VimaText></View>
    </ScrollView>
    {onLeave ? <VimaButton secondary label="Cambiar a modo pasajero" onPress={onLeave} /> : null}
    {onSession ? <VimaButton secondary label="Cuenta y sesión" onPress={onSession} /> : null}
    <VimaButton secondary label="Volver a la operación" onPress={onClose} />
  </ElementEntrance>;
}
const styles = StyleSheet.create({ page: { flex: 1, padding: 16, gap: 12 }, content: { gap: 16, paddingVertical: 8 },
  fill: { flex: 1 }, card: { ...passengerSurfaces.card, padding: 16, gap: 12 }, identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vehicleArt: { alignItems: 'center', gap: 4 },
  model: { width: '86%', height: 130 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});

function CashHistory({client, accountId}: {client: MatchingClient; accountId: string}) {
  const { roles } = useVimaTheme();
  const history = useInfiniteQuery({
    queryKey: ['driver-cash', accountId],
    queryFn: ({pageParam, signal}) => client.driverCash(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: page => page.nextCursor ?? undefined,
    retry: false, gcTime: 0,
  });
  const [filter, setFilter] = useState<CashFilter>('all');
  const [fuel, setFuel] = useState(false);
  const [price, setPrice] = useState('23.99');
  const [efficiency, setEfficiency] = useState('');
  const items = history.data?.pages.flatMap(page => page.items) ?? [];
  const summary = cashActivity(items, filter);
  const cost = fuelCostMinor(summary.meters, price, efficiency);
  const amount = (minor: number) => '$' + (minor / 100).toFixed(2) + ' MXN';
  const labels = { all: 'Todos', cash_received: 'Recibidos', pending: 'Pendientes', cash_problem: 'Incidencias' };
  const field = { flex: 1, minWidth: 112, gap: 4 };
  const input = { color: roles.textPrimary, borderRadius: 14, borderWidth: 1, borderColor: roles.border, padding: 12, minHeight: 46 };
  return <>
    <VimaText variant="h3" style={{textAlign:'center'}}>Cobros en efectivo</VimaText>
    {history.isPending && <JourneyLoading label="Cargando cobros…" />}
    {history.isSuccess && !items.length && <VimaText variant="bodySmall">Aún no hay cobros.</VimaText>}
    {!!items.length && <>
      <View style={{borderRadius:20, backgroundColor:roles.positiveWash, alignItems:'center', gap:6, padding:14}}>
        <VimaText variant="caption">Efectivo recibido</VimaText>
        <VimaText variant="h2" style={{color:roles.positiveStrong,textAlign:'center'}}>{amount(summary.totals.cash_received)}</VimaText>
        <VimaText variant="bodySmall">{(summary.meters / 1000).toFixed(1)} km · {Math.round(summary.seconds / 60)} min</VimaText>
        <VimaText variant="caption" style={{textAlign:'center'}}>Distancia y tiempo de todos los viajes cargados</VimaText>
      </View>
      {(['pending','cash_problem'] as const).map(key => summary.counts[key] > 0 &&
        <VimaText key={key} variant="bodySmall">{labels[key]} · {amount(summary.totals[key])}</VimaText>)}
      {summary.meters > 0 && <VimaButton compact secondary label={fuel ? 'Ocultar estimación' : 'Estimar combustible'} onPress={()=>setFuel(!fuel)} />}
      {fuel && summary.meters > 0 && <>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          <View style={field}><VimaText variant="caption">MXN por litro</VimaText>
            <TextInput accessibilityLabel="Precio por litro" value={price} onChangeText={setPrice} style={input} keyboardType="decimal-pad" maxLength={6} /></View>
          <View style={field}><VimaText variant="caption">Km por litro</VimaText>
            <TextInput accessibilityLabel="Rendimiento en kilómetros por litro" value={efficiency} onChangeText={setEfficiency} style={input} keyboardType="decimal-pad" maxLength={6} /></View>
        </View>
        <VimaText variant="bodySmall">{cost === undefined ? 'Ingresa precio y rendimiento válidos.' : 'Combustible estimado · ' + amount(cost)}</VimaText>
        <VimaText variant="caption">Precio de referencia editable. Solo considera los kilómetros registrados en los viajes cargados.</VimaText>
      </>}
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
        {(Object.keys(labels) as CashFilter[]).map(key => <Pressable key={key} accessibilityRole="button"
          accessibilityState={{selected:filter===key}} onPress={()=>setFilter(key)}
          style={{minHeight:44,justifyContent:'center',paddingHorizontal:11,borderRadius:16,backgroundColor:filter===key?roles.positiveWash:roles.background}}>
          <VimaText variant="bodySmall">{labels[key]}{key==='all'?'':' · '+summary.counts[key]}</VimaText>
        </Pressable>)}
      </View>
      {!summary.rows.length && <VimaText variant="bodySmall">Sin coincidencias en los viajes cargados.</VimaText>}
    </>}
    {summary.rows.map(r => r.cash ? <View key={r.id} style={{gap:4,borderTopWidth:1,borderColor:roles.border,paddingTop:10}}>
      <VimaText variant="caption">{new Date(r.createdAt).toLocaleString('es-MX')}</VimaText>
      <VimaText variant="bodySmall">{r.origin} → {r.destination}</VimaText>
      <VimaText variant="bodyMedium">{r.cash.outcome === 'pending' ? 'Pendiente' : r.cash.outcome === 'cash_problem' ? 'Con incidencia' : 'Recibido'} · {amount(r.cash.totalMinor)}</VimaText>
      <VimaText variant="caption">{(r.cash.distanceMeters/1000).toFixed(1)} km · {Math.round(r.cash.durationSeconds/60)} min</VimaText>
      {r.cash.disputeId && <VimaText selectable variant="caption">Folio · {r.cash.disputeId}</VimaText>}
    </View> : null)}
    {history.isError ? <VimaButton secondary label="Reintentar cobros" onPress={() => void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())} /> :
      history.hasNextPage ? <VimaButton secondary disabled={history.isFetching} label="Ver más cobros" onPress={() => void history.fetchNextPage()} /> : null}
  </>;
}
