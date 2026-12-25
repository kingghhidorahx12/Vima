import { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { VimaButton } from '../../design/components/VimaButton';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import type { RouteNoticeKind } from '../../services/geospatial/contracts';
import type { RideQuote } from './model';

const labels: Record<RouteNoticeKind, string> = { traffic: 'Congestión', accident: 'Accidente reportado', works: 'Obras viales',
  laneClosed: 'Carril cerrado', roadClosed: 'Cierre vial reportado', hazard: 'Condición de riesgo', incident: 'Incidencia reportada' };
const fare = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function snapshot(quote: RideQuote) {
  const pricing = quote.pricing;
  return pricing?.status === 'priced' ? pricing.quote : pricing?.routePreview;
}

export function routeNoticeText(quote: RideQuote): string | undefined {
  const route = snapshot(quote)?.route;
  if (!route) return;
  const delay = (route.trafficDurationSeconds ?? route.durationSeconds) - route.durationSeconds;
  const notices = (route.conditions?.notices ?? []).filter(kind => kind !== 'traffic' || delay <= 0).map(kind => labels[kind]);
  if (delay > 0) notices.unshift('Tráfico +' + Math.ceil(delay / 60) + ' min');
  if (route.conditions?.tollRoad) notices.push('Con peaje');
  return notices.length ? notices.join(' · ') : undefined;
}

function Notice({ text }: { text: string }) {
  const { roles } = useVimaTheme();
  return <View style={[styles.notice, { backgroundColor: roles.warningWash }]}>
    <VimaGlyph name="info" size={16} color={roles.control} />
    <VimaText variant="bodySmall" style={[styles.body, styles.center, { color: roles.textPrimary }]}>{text}</VimaText>
    <View pointerEvents="none" style={styles.noticeIconSpace} />
  </View>;
}

export function RouteNotices({ quote }: { quote: RideQuote }) {
  const { roles } = useVimaTheme();
  const text = routeNoticeText(quote);
  const mainRoad = snapshot(quote)?.route.conditions?.mainRoad;
  return text || mainRoad ? <View style={styles.list}>
    {mainRoad ? <VimaText variant="bodySmall" style={[styles.center, { color: roles.textSecondary }]}>Por {mainRoad}</VimaText> : null}
    {text ? <Notice text={text} /> : null}
  </View> : null;
}

function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours ? hours + ' h ' + minutes % 60 + ' min' : minutes + ' min';
}

export function routeOptionEstimate(option: RideQuote) {
  const quote = option.pricing?.status === 'priced' ? option.pricing.quote : undefined;
  const distance = quote?.distanceMeters ?? Math.round(option.distanceKm * 1000);
  return { duration: durationLabel(option.durationMinutes), distance: distance < 1000 ? distance + ' m' : option.distanceKm + ' km',
    price: quote ? fare.format(quote.price.totalMinor / 100) : undefined };
}

export function RouteSelectionSummary({ quote, index, count, disabled, onNext }: {
  quote: RideQuote; index: number; count: number; disabled: boolean; onNext(): void;
}) {
  const { roles } = useVimaTheme();
  const [showNotices, setShowNotices] = useState(false);
  const { reducedMotion } = useMotionPolicy();
  const { duration, distance, price } = routeOptionEstimate(quote);
  const conditions = snapshot(quote)?.route.conditions;
  const road = conditions?.mainRoad;
  const osm = conditions?.roadSource === 'openstreetmap';
  const notices = routeNoticeText(quote);
  const hasActions = count > 1 || !!notices;
  return <View testID="passenger-compact-route-summary" style={styles.list}>
    <View style={styles.summaryRow}>
      {hasActions ? <View style={styles.actionSlot}>
        {count > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={'Cambiar ruta, ' + (index + 1) + ' de ' + count}
          accessibilityState={{ disabled }} disabled={disabled} onPress={onNext} style={({ pressed }) => [styles.action, { backgroundColor: pressed ? roles.pressedSurface : roles.subtleSurface }]}>
          <VimaGlyph name="route" size={16} />
          <VimaText variant="bodySmall">{index + 1}/{count}</VimaText>
        </Pressable> : null}
      </View> : null}
      <View style={styles.body}>
        <VimaText variant="bodyMedium" style={styles.center}>{duration} · {distance}{price ? ' · ' + price + ' estimados' : ' · Tarifa no disponible'}</VimaText>
        <VimaText variant="bodySmall" style={[styles.center, { color: roles.textSecondary }]}>
          {[road && 'Por ' + road, count === 1 && 'Una ruta disponible', quote.paymentMethod].filter(Boolean).join(' · ')}
        </VimaText>
      </View>
      {hasActions ? <View style={styles.actionSlot}>
        {notices ? <Pressable accessibilityRole="button" accessibilityLabel="Avisos de la ruta" disabled={disabled}
          onPress={() => setShowNotices(true)} style={({ pressed }) => [styles.action, { backgroundColor: pressed ? roles.pressedSurface : roles.warningWash }]}>
          <VimaGlyph name="info" size={16} />
        </Pressable> : null}
      </View> : null}
    </View>
    {osm ? <VimaText variant="caption" accessibilityRole="link" style={[styles.center, { color: roles.textSecondary }]}
      onPress={() => { void Linking.openURL('https://www.openstreetmap.org/copyright').catch(() => {}); }}>
      Jerarquía vial © OpenStreetMap
    </VimaText> : null}
    {showNotices && notices ? <Modal transparent animationType={reducedMotion ? 'none' : 'fade'} visible onRequestClose={() => setShowNotices(false)}>
      <View style={styles.dialogFrame} accessibilityViewIsModal>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: roles.scrim, opacity: 0.44 }]} />
        <View style={[styles.dialog, { backgroundColor: roles.elevatedSurface, borderColor: roles.border }]}>
          <VimaText variant="h3" accessibilityRole="header" style={styles.center}>Avisos de la ruta</VimaText>
          <Notice text={notices} />
          <VimaButton label="Volver al mapa" onPress={() => setShowNotices(false)} />
        </View>
      </View>
    </Modal> : null}
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  center: { textAlign: 'center' },
  actionSlot: { width: 48 },
  noticeIconSpace: { width: 16 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  action: { minWidth: 48, minHeight: 48, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', gap: 4 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 8, borderRadius: 8 },
  dialogFrame: { flex: 1, justifyContent: 'center', padding: 20 },
  dialog: { gap: 12, padding: 20, borderRadius: 20, borderWidth: 1 },
});
