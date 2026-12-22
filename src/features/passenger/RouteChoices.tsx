import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { usePressFeedback } from '../../motion/usePressFeedback';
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
  const text = routeNoticeText(quote);
  return text ? <Notice text={text} /> : null;
}

function RouteOption({ quote, name, advantage, selected, disabled, onChoose }: {
  quote: RideQuote; name: string; advantage: string; selected: boolean; disabled: boolean; onChoose(): void;
}) {
  const { roles } = useVimaTheme();
  const feedback = usePressFeedback();
  const authoritative = quote.pricing?.status === 'priced' ? quote.pricing.quote : undefined;
  if (!authoritative) return null;
  const minutes = quote.durationMinutes;
  const hours = Math.floor(minutes / 60);
  const duration = hours ? hours + ' h ' + minutes % 60 + ' min' : minutes + ' min';
  const meters = authoritative.distanceMeters;
  const distance = meters < 1000 ? meters + ' m' : quote.distanceKm + ' km';
  const price = fare.format(authoritative.price.totalMinor / 100);
  const notices = routeNoticeText(quote);
  return <Animated.View style={feedback.style}>
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={[name, advantage, duration, distance, price + ' estimados', notices].filter(Boolean).join(', ')}
      disabled={disabled} onPress={onChoose} onPressIn={disabled ? undefined : feedback.onPressIn} onPressOut={disabled ? undefined : feedback.onPressOut}
      style={[styles.option, { borderColor: selected ? roles.positiveStrong : roles.border,
        backgroundColor: selected ? roles.positiveWash : roles.elevatedSurface }]}>
      <View style={[styles.selection, { borderColor: selected ? roles.positiveStrong : roles.controlMuted }]}>
        {selected ? <VimaGlyph name="check" size={14} color={roles.positiveStrong} /> : null}
      </View>
      <View style={styles.body}>
        <View style={styles.row}>
          <VimaText variant="bodyMedium" style={styles.title}>{name}</VimaText>
          <VimaText variant="h3" style={styles.price}>{price}</VimaText>
        </View>
        <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>{duration} · {distance}</VimaText>
        {advantage ? <VimaText variant="bodySmall">{advantage}</VimaText> : null}
        {notices ? <Notice text={notices} /> : null}
      </View>
    </Pressable>
  </Animated.View>;
}

function uniqueMinimum(values: readonly number[]) {
  const min = Math.min(...values);
  return values.indexOf(min) === values.lastIndexOf(min) ? values.indexOf(min) : -1;
}

export function RouteChoices({ options, selected, onChoose, disabled }: { options: readonly RideQuote[]; selected: string; onChoose(id: string): void; disabled: boolean }) {
  const { roles } = useVimaTheme();
  const fastest = uniqueMinimum(options.map(quote => quote.durationMinutes));
  const cheapest = uniqueMinimum(options.map(quote => quote.pricing?.status === 'priced' ? quote.pricing.quote.price.totalMinor : Infinity));
  return <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="Opciones de ruta">
    <View style={styles.heading}>
      <VimaText variant="h3" accessibilityRole="header">Elige tu ruta</VimaText>
      <VimaText variant="bodySmall" style={{ color: roles.textSecondary }}>Tarifas estimadas en MXN · Tiempo con tráfico</VimaText>
    </View>
    {options.map((quote, index) => <RouteOption key={quote.id} quote={quote} name={index === 0 ? 'Ruta recomendada' : 'Alternativa ' + index}
      advantage={[index === fastest ? 'Menor tiempo' : '', index === cheapest ? 'Menor tarifa' : ''].filter(Boolean).join(' · ')}
      selected={selected === quote.id} disabled={disabled} onChoose={() => onChoose(quote.id)} />)}
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  heading: { gap: 4 },
  option: { minHeight: 56, flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12 },
  selection: { width: 20, height: 20, borderWidth: 1.5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  body: { flex: 1, minWidth: 0, gap: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8 },
  title: { flexShrink: 1 },
  price: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 8, borderRadius: 8 },
});
