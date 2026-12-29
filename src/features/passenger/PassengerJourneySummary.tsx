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

export function JourneyStatus({ trip }: { trip: PassengerTrip }) {
  const theme = useVimaTheme(); const state = trip.requestState;
  const eta = trip.assignment?.etaMinutes;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (state !== 'IN_PROGRESS') return;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [state]);
  const sample = trip.assignment?.sample;
  const age = sample?.capturedAt ? Math.max(0, Math.floor((now-sample.capturedAt)/1000)) : undefined;
  const estimate = useArrivalEstimate(trip.quote.id, trip.quote.route,
    state === 'IN_PROGRESS' && age !== undefined && age < 20 ? sample?.coordinate : undefined,
    sample?.capturedAt, trip.quote.durationMinutes*60);
  const title = state === 'IN_PROGRESS' ? 'Viaje en curso' : state === 'PAYMENT_PENDING' ? 'Pago pendiente'
    : state === 'ARRIVED_PICKUP' ? 'Tu conductor llegó' : 'Tu conductor va en camino';
  return <View testID="passenger-journey-status" style={styles.heading} accessibilityLiveRegion="polite">
    <VimaText variant="h3" style={styles.center}>{title}</VimaText>
    {state === 'IN_PROGRESS' && age !== undefined && age >= 20 ?
      <VimaText variant="bodySmall" style={styles.center}>Última ubicación hace {age < 60 ? age + ' s' : Math.floor(age/60) + ' min'}</VimaText>
      : estimate && <VimaText variant="bodyMedium" style={{color: theme.roles.positiveStrong, textAlign: 'center'}}>
        {estimate.minutes === 0 ? 'Destino cerca' : [estimate.minutes ? '≈ ' + estimate.minutes + ' min' : '', estimate.meters < 1000 ? estimate.meters + ' m' : (estimate.meters/1000).toFixed(1) + ' km'].filter(Boolean).join(' · ')}
      </VimaText>}
    <VimaText variant="bodySmall" style={{ color: theme.roles.textSecondary, textAlign: 'center' }}>
      {state === 'IN_PROGRESS' ? `Hacia ${trip.quote.destination.name}` : state === 'PAYMENT_PENDING'
        ? 'El conductor confirmará el pago en efectivo.' : state === 'ARRIVED_PICKUP'
          ? 'Comparte tu código al encontrarte con el conductor.' : eta === undefined ? 'Esperando información del conductor.'
            : eta > 0 ? `Tiempo estimado de recogida: ${eta} min` : 'El conductor está cerca del punto de recogida.'}
    </VimaText>
  </View>;
}

export function JourneyClosure({ trip, onHome }: { trip: PassengerTrip; onHome: () => void }) {
  const theme = useVimaTheme(); const completed = trip.phase === 'completed'; const settlement = trip.lifecycle?.settlement;
  const total = settlement ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(settlement.price.totalMinor / 100) : undefined;
  const paymentProblem = trip.lifecycle?.paymentOutcome === 'cash_problem';
  const seconds = settlement?.metrics.durationSeconds ?? 0;
  const duration = seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60} s` : ''}`;
  return <View testID="passenger-journey-closure" style={styles.heading}>
    <View style={[styles.symbol, { backgroundColor: completed ? theme.roles.positiveWash : theme.roles.subtleSurface }]}>
      <VimaGlyph name={completed ? 'check' : 'info'} size={32} color={completed ? theme.roles.positiveStrong : theme.roles.control} />
    </View>
    <VimaText variant="h3" style={styles.center}>{completed ? 'Viaje finalizado' : trip.phase === 'cancelled' ? 'Viaje cancelado' : 'No encontramos un conductor'}</VimaText>
    <VimaText variant="bodySmall" style={[styles.center, { color: theme.roles.textSecondary }]}>
      {completed ? 'Gracias por viajar con Vima.' : 'Puedes regresar al inicio para preparar otro viaje.'}
    </VimaText>
    {completed && settlement ? <View testID="passenger-settlement-summary" style={[styles.receipt, { backgroundColor: theme.roles.subtleSurface, borderColor: theme.roles.border }]}>
      <VimaText variant="h3" style={styles.center}>{total} · Total en efectivo</VimaText>
      {settlement.kind === 'early' && <VimaText variant="bodySmall">Cierre anticipado · {trip.quote.price && settlement.price.totalMinor === Math.round(trip.quote.price.amount * 100) ? 'Tarifa acordada' : 'Tarifa por recorrido'}</VimaText>}
      <VimaText variant="bodySmall">{duration} · {(settlement.metrics.distanceMeters / 1000).toLocaleString('es-MX', { maximumFractionDigits: 2 })} km confirmados</VimaText>
      {paymentProblem ? <VimaText variant="bodySmall" style={{ color: theme.roles.danger }}>Pago con incidencia</VimaText> : null}
      {trip.lifecycle?.disputeId ? <VimaText variant="caption" selectable>Referencia de pago: {trip.lifecycle.disputeId}</VimaText> : null}
    </View> : null}
    <VimaButton label="Volver al inicio" onPress={onHome} />
  </View>;
}
const styles = StyleSheet.create({ fill: { flex: 1 }, center: { textAlign: 'center' },
  destination: { ...passengerSurfaces.card, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heading: { gap: 12 }, receipt: { ...passengerSurfaces.card, padding: 16, gap: 8 },
  symbol: { width: 72, height: 72, borderRadius: t.radii.pillPx, alignSelf: 'center', justifyContent: 'center', alignItems: 'center' },
});
