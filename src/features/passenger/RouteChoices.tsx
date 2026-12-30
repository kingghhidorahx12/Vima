import { ElementEntrance } from '../../motion/ElementEntrance';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { VimaButton } from '../../design/components/VimaButton';
import { useMotionPolicy } from '../../motion/ReducedMotion';
import { visualTokens as t } from '../../design/tokens';
import { passengerSurfaces } from '../../design/presentation';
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
    <VimaText variant="bodySmall" style={[styles.body, { color: roles.textPrimary }]}>{text}</VimaText>
  </View>;
}

export function RouteNotices({ quote }: { quote: RideQuote }) {
  const { roles } = useVimaTheme();
  const text = routeNoticeText(quote);
  const mainRoad = snapshot(quote)?.route.conditions?.mainRoad;
  return text || mainRoad ? <View style={styles.list}>
    {mainRoad ? <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>Por {mainRoad}</VimaText> : null}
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

export function RouteSelectionSummary({ quote, options, disabled, onChoose }: {
  quote: RideQuote; options: readonly RideQuote[]; disabled: boolean; onChoose(id: string): void;
}) {
  const { roles } = useVimaTheme();
  const [dialog, setDialog] = useState<'routes' | 'notices' | null>(null);
  const { reducedMotion } = useMotionPolicy();
  const estimate = routeOptionEstimate(quote);
  const conditions = snapshot(quote)?.route.conditions;
  const road = conditions?.mainRoad;
  const notices = routeNoticeText(quote);
  const index = options.findIndex(option => option.id === quote.id);
  const close = () => setDialog(null);
  return <View testID="passenger-compact-route-summary" style={styles.list}>
    <ElementEntrance style={styles.summaryRow}>
      <View style={styles.side}>
      {notices ? <Pressable accessibilityRole="button" accessibilityLabel="Avisos de la ruta"
        onPress={() => setDialog('notices')} style={({ pressed }) => [styles.action,
          { backgroundColor: pressed ? roles.pressedSurface : roles.warningWash }]}>
        <VimaGlyph name="info" size={16} />
        <VimaText variant="caption">Avisos</VimaText>
      </Pressable> : null}
      </View>
      <View style={[styles.body,{alignItems:"center"}]}>
        <VimaText variant="caption" style={{ textAlign:"center",color: roles.textSecondary }}>Tarifa estimada</VimaText>
        <VimaText variant="h2" style={[styles.numeric,{textAlign:"center"}]}>{estimate.price ?? 'Tarifa no disponible'}</VimaText>
        <VimaText variant="bodySmall" style={{ textAlign:"center",color: roles.textSecondary }}>{estimate.duration} · {estimate.distance}</VimaText>
      </View>
      <View style={styles.side}>
      {options.length > 1 ? <Pressable accessibilityRole="button" accessibilityLabel={'Cambiar ruta, ' + (index + 1) + ' de ' + options.length}
        accessibilityState={{ disabled }} disabled={disabled} onPress={() => setDialog('routes')}
        style={({ pressed }) => [styles.action, { backgroundColor: pressed ? roles.pressedSurface : roles.positiveWash }]}>
        <View style={styles.actionSymbol}><VimaGlyph name="route" size={16} />
          <VimaText variant="caption" style={styles.numeric}>{index + 1}/{options.length}</VimaText></View>
        <VimaText variant="caption">Cambiar</VimaText>
      </Pressable> : null}
      </View>
    </ElementEntrance>
    {road || quote.paymentMethod ? <VimaText variant="bodySmall" style={{ textAlign:"center", color: roles.textSecondary }}>
      {[road && 'Por ' + road, quote.paymentMethod].filter(Boolean).join(' · ')}
    </VimaText> : null}
    {dialog ? <Modal transparent animationType={reducedMotion ? 'none' : 'fade'} visible onRequestClose={close}>
      <View style={styles.dialogFrame} accessibilityViewIsModal>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: roles.scrim, opacity: 0.44 }]} />
        <View style={[styles.dialog, { backgroundColor: roles.passengerPanel, borderColor: roles.border }]}>
          <VimaText variant="h3" accessibilityRole="header">{dialog === 'routes' ? 'Elige tu ruta' : 'Avisos de la ruta'}</VimaText>
          {dialog === 'routes' ? <ScrollView style={styles.optionList} contentContainerStyle={styles.options} keyboardShouldPersistTaps="handled">
            <View accessibilityRole="radiogroup" style={styles.options}>
              {options.map((option, i) => {
                const picked = option.id === quote.id;
                const data = routeOptionEstimate(option);
                const title = i === 0 ? 'Ruta recomendada' : 'Alternativa';
                const via = snapshot(option)?.route.conditions?.mainRoad;
                const notice = routeNoticeText(option);
                return <Pressable key={option.id} testID={'passenger-route-picker-' + option.id} accessibilityRole="radio"
                  accessibilityLabel={[title, data.price, data.duration, data.distance, via, notice].filter(Boolean).join(', ')}
                  accessibilityState={{ checked: picked, disabled }} disabled={disabled}
                  onPress={() => { if (!disabled) { onChoose(option.id); close(); } }}
                  style={({ pressed }) => [styles.option, { borderColor: picked ? roles.positiveStrong : roles.border,
                    backgroundColor: pressed ? roles.pressedSurface : picked ? roles.positiveWash : roles.surface }]}>
                  <VimaGlyph name={picked ? 'check' : 'route'} size={18} color={picked ? roles.positiveStrong : roles.controlMuted} />
                  <View style={styles.body}>
                    <View style={styles.optionHeading}>
                      <VimaText variant="bodyMedium" style={styles.optionTitle}>{title}</VimaText>
                      {data.price ? <VimaText variant="bodyMedium" style={styles.numeric}>{data.price}</VimaText> : null}
                    </View>
                    <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>{data.duration} · {data.distance}</VimaText>
                    {via ? <VimaText variant="caption" style={{ color: roles.textSecondary }}>Por {via}</VimaText> : null}
                    {notice ? <VimaText variant="caption" style={{ color: roles.textPrimary }}>{notice}</VimaText> : null}
                  </View>
                </Pressable>;
              })}
            </View>
          </ScrollView> : notices ? <Notice text={notices} /> : null}
          <VimaButton secondary label="Volver al mapa" onPress={close} />
        </View>
      </View>
    </Modal> : null}
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  side: { width: 62 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  action: { minWidth: 48, minHeight: 48, borderRadius: t.radii.fieldPx, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', gap: 4 },
  actionSymbol: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  numeric: { fontVariant: ['tabular-nums'] },
  optionList: { flexGrow: 0, flexShrink: 1 },
  options: { gap: t.spacing.scalePx[1] },
  option: { minHeight: 56, padding: t.spacing.scalePx[2], borderWidth: t.borders.standardWidthPx, borderRadius: t.radii.fieldPx,
    flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.scalePx[1] },
  optionHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8 },
  optionTitle: { flexShrink: 1 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 8, borderRadius: 8 },
  dialogFrame: { flex: 1, justifyContent: 'center', padding: 20 },
  dialog: { ...passengerSurfaces.panel, gap: 12, padding: 20, borderWidth: t.borders.standardWidthPx, maxHeight: '88%' },
});
