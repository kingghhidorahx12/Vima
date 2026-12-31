import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { moveTo } from '../../motion/helpers';
import { motionTimings } from '../../motion/timing';
import { HorizonBanner } from '../../motion/JourneyHorizon';
import { ElementEntrance } from '../../motion/ElementEntrance';
import { useEffect, useState } from 'react';
import { useArrivalEstimate } from '../driver/useArrivalEstimate';
import { StyleSheet, View } from 'react-native';
import { VimaText } from '../../design/primitives';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaButton } from '../../design/components/VimaButton';
import { useVimaTheme } from '../../design/themes';
import { passengerSurfaces } from '../../design/presentation';
import { visualTokens as t } from '../../design/tokens';
import { PlaceThumbnail } from './PlaceThumbnail';
import type { PassengerGateway, PassengerTrip, Place } from './model';

/** Read-only destination: no second selection or invented media. */
export function DestinationSummary({ place, resolveMedia }: { place: Place; resolveMedia?: PassengerGateway['resolvePlaceMedia'] }) {
  const theme = useVimaTheme();
  return <View testID="passenger-destination-summary" style={[styles.destination, { backgroundColor: theme.roles.elevatedSurface, borderColor: theme.roles.border }]}>
    <PlaceThumbnail place={place} resolveMedia={resolveMedia} size={56} />
    <View style={styles.fill}><VimaText variant="bodyMedium">{place.name}</VimaText>
      <VimaText variant="bodySmall" numberOfLines={2} style={{ color: theme.roles.textSecondary }}>{place.address}</VimaText></View>
  </View>;
}

function JourneyProgress({ fraction }: { fraction: number }) {
  const { roles } = useVimaTheme();
  const { reducedMotion } = useMotionPolicy();
  const position = useSharedValue(fraction);
  useEffect(() => {
    position.set(moveTo(fraction, reducedMotion, motionTimings.state));
    return () => cancelAnimation(position);
  }, [fraction, reducedMotion, position]);
  const fill = useAnimatedStyle(() => ({ width: (position.get() * 100 + '%') as `${number}%` }));
  return <View pointerEvents="none" accessible={false} style={{marginHorizontal:20,height:5,borderRadius:4,
    backgroundColor:roles.positiveWash,overflow:'hidden'}}>
    <Animated.View style={[{height:5,borderRadius:4,backgroundColor:roles.positiveStrong},fill]} />
  </View>;
}

export function JourneyStatus({ trip, approaching, online = true }: { trip: PassengerTrip; online?: boolean; approaching?: number }) {
  const theme = useVimaTheme(); const state = trip.requestState;
  const pickup = state === 'ASSIGNED';
  const eta = trip.assignment?.etaMinutes;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (state !== 'IN_PROGRESS' && state !== 'ASSIGNED') return;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [state]);
  const sample = trip.assignment?.sample;
  const age = sample?.capturedAt ? Math.max(0,Math.floor((now-sample.capturedAt)/1000)) : undefined;
  const estimate = useArrivalEstimate(trip.id + ':' + state, pickup ? trip.assignment?.routeToOrigin : trip.quote.route,
    (pickup || state === 'IN_PROGRESS') && online && age !== undefined && age >= 0 && age < 20 ? sample?.coordinate : undefined,
    sample?.capturedAt, pickup ? (eta || 0)*60 : trip.quote.durationMinutes*60);
  const settlement = trip.lifecycle?.settlement;
  const near = approaching !== undefined && approaching <= 30;
  const title = state === 'IN_PROGRESS' ? near ? 'Destino cerca' : approaching !== undefined ? 'Ya casi llegas' : 'Viaje en curso' : state === 'PAYMENT_PENDING' ? 'Pago pendiente'
    : state === 'ARRIVED_PICKUP' ? 'Tu conductor llegó' : 'Tu conductor va en camino';
  return <ElementEntrance testID="passenger-journey-status"><View style={styles.heading} accessibilityLiveRegion="polite">
    <ElementEntrance key={title} style={{alignItems:'center'}}>
      {near && <VimaGlyph name="place" size={26} color={theme.roles.positiveStrong} />}
      <VimaText variant="h3" style={styles.center}>{title}</VimaText>
    </ElementEntrance>
    {(pickup || state === 'IN_PROGRESS') && estimate?.fraction !== undefined && !near && <JourneyProgress fraction={estimate.fraction} />}
    {settlement && <View style={{paddingVertical:10,borderRadius:18,backgroundColor:theme.roles.positiveWash,alignItems:'center'}}>
      <VimaText variant="caption">{settlement.kind === 'early' ? 'Cierre anticipado · Efectivo' : 'Total en efectivo · MXN'}</VimaText>
      <VimaText variant="h2" style={{color:theme.roles.positiveStrong}}>
        {new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(settlement.price.totalMinor / 100)}
      </VimaText>
    </View>}
    {approaching !== undefined ? <VimaText variant="bodyMedium" style={[styles.center,{color:theme.roles.positiveStrong}]}>
      {approaching < 5 ? 'A unos pasos' : 'A ' + approaching + ' m'}
    </VimaText> : (pickup || state === 'IN_PROGRESS') && age !== undefined && age >= 20 ?
      <VimaText variant="bodySmall" style={styles.center}>Última ubicación hace {age < 60 ? age + ' s' : Math.floor(age/60) + ' min'}</VimaText>
      : estimate && <VimaText variant="h3" style={{fontVariant:["tabular-nums"],color: theme.roles.positiveStrong, textAlign: 'center'}}>
        {[estimate.minutes ? '≈ ' + estimate.minutes + ' min' : '', estimate.meters < 1000 ? estimate.meters + ' m' : (estimate.meters/1000).toFixed(1) + ' km'].filter(Boolean).join(' · ')}
      </VimaText>}
    <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary, textAlign: 'center' }}>
      {state === 'IN_PROGRESS' ? `Hacia ${trip.quote.destination.name}` : state === 'PAYMENT_PENDING'
        ? 'El conductor confirmará el pago en efectivo.' : state === 'ARRIVED_PICKUP'
          ? 'Comparte tu código al encontrarte con el conductor.' : !online ? 'Sin conexión'
            : estimate ? 'Hasta el punto de recogida' : sample?.capturedAt || !eta ? 'Actualizando ubicación del conductor…'
            : `Tiempo estimado de recogida: ${eta} min al asignar`}
    </VimaText>
  </View></ElementEntrance>;
}

export function JourneyClosure({ trip, onHome }: { trip: PassengerTrip; onHome: () => void }) {
  const theme = useVimaTheme(); const completed = trip.phase === 'completed'; const settlement = trip.lifecycle?.settlement;
  const total = settlement ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(settlement.price.totalMinor / 100) : undefined;
  const paymentProblem = trip.lifecycle?.paymentOutcome === 'cash_problem';
  const seconds = settlement?.metrics.durationSeconds ?? 0;
  const duration = seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60} s` : ''}`;
  return <ElementEntrance testID="passenger-journey-closure" style={styles.heading}>
    {completed && <HorizonBanner />}
    <ElementEntrance distance={6} style={[styles.symbol, completed && {marginTop:-38,borderWidth:4,borderColor:theme.roles.passengerPanel}, { backgroundColor: paymentProblem ? theme.roles.dangerWash : completed ? theme.roles.positiveWash : theme.roles.subtleSurface }]}>
      <VimaGlyph name={paymentProblem ? 'warning' : completed ? 'check' : 'info'} size={32} color={paymentProblem ? theme.roles.danger : completed ? theme.roles.positiveStrong : theme.roles.control} />
    </ElementEntrance>
    <VimaText variant="h3" style={styles.center}>{completed ? 'Viaje finalizado' : trip.phase === 'cancelled' ? 'Viaje cancelado' : 'No encontramos un conductor'}</VimaText>
    <VimaText variant="bodySmall" style={[styles.center, { color: theme.roles.textSecondary }]}>
      {completed ? 'Gracias por viajar con Vima.' : 'Puedes regresar al inicio para preparar otro viaje.'}
    </VimaText>
    {completed && settlement ? <View testID="passenger-settlement-summary" style={[styles.receipt, { backgroundColor: paymentProblem ? theme.roles.dangerWash : theme.roles.positiveWash, borderColor: theme.roles.border }]}>
      <VimaText variant="h3" style={styles.center}>{total} · Total en efectivo</VimaText>
      <View style={{alignSelf:'stretch',height:1,borderTopWidth:1,borderStyle:'dashed',borderColor:theme.roles.controlMuted}}/>
      {settlement.kind === 'early' && <VimaText variant="bodySmall" style={styles.center}>Cierre anticipado · {trip.quote.price && settlement.price.totalMinor === Math.round(trip.quote.price.amount * 100) ? 'Tarifa acordada' : 'Tarifa por recorrido'}</VimaText>}
      <VimaText variant="bodySmall" style={styles.center}>{duration} · {(settlement.metrics.distanceMeters / 1000).toLocaleString('es-MX', { maximumFractionDigits: 2 })} km confirmados</VimaText>
      {paymentProblem ? <VimaText variant="bodySmall" style={{ color: theme.roles.danger }}>Pago con incidencia</VimaText> : null}
      {trip.lifecycle?.disputeId ? <VimaText variant="caption" selectable>Referencia de pago: {trip.lifecycle.disputeId}</VimaText> : null}
    </View> : null}
    <VimaButton label="Volver al inicio" onPress={onHome} />
  </ElementEntrance>;
}
const styles = StyleSheet.create({ fill: { flex: 1 }, center: { textAlign: 'center' },
  destination: { ...passengerSurfaces.card, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heading: { gap: 12 }, receipt: { ...passengerSurfaces.card, alignItems:"center", padding: 16, gap: 8 },
  symbol: { width: 56, height: 56, borderRadius: t.radii.pillPx, alignSelf: 'center', justifyContent: 'center', alignItems: 'center' },
});
