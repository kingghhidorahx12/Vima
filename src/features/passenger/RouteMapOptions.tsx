import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import { MapMarker } from '../../map/MapMarker';
import { interpolateCoordinate } from '../../map/vehicleMotion';
import { indexRoute } from '../../map/routeGeometry';
import type { Coordinate } from '../../map/models';
import { distanceMeters } from '../../services/geospatial/placeIdentity';
import type { RideQuote } from './model';
import { routeNoticeText, routeOptionEstimate } from './RouteChoices';

// Choose labels on sampled portions of the real paths. Spread them apart when paths overlap.
function routeLabelAnchors(options: readonly RideQuote[]) {
  const samples = options.map(option => {
    const index = indexRoute(option.route);
    return [0.50, 0.30, 0.70, 0.22, 0.78, 0.40, 0.60].flatMap(fraction => {
      const offset = fraction * index.total;
      const segment = index.segments.find(item => item.to > offset && item.to > item.from);
      if (!segment) return [];
      const from = [segment.start[0]!, segment.start[1]!] as const;
      const to = [segment.end[0]!, segment.end[1]!] as const;
      return [interpolateCoordinate(from, to, (offset - segment.from) / (segment.to - segment.from))];
    });
  });
  const placed: Coordinate[] = [];
  return samples.map((points, index) => {
    const others = samples.flatMap((line, candidate) => candidate === index ? [] : line);
    const score = (point: Coordinate) => Math.min(300, ...others.map(other => distanceMeters(point, other))) +
      2 * Math.min(300, ...placed.map(other => distanceMeters(point, other)));
    const point = points.reduce<Coordinate | undefined>((best, next) => !best || score(next) > score(best) ? next : best, undefined);
    if (point) placed.push(point);
    return point;
  });
}

export interface RouteMapSelection {
  readonly options: readonly RideQuote[];
  readonly selected: string;
  readonly disabled: boolean;
  readonly choose: (id: string) => void;
}

export function RouteMapOptions({ options, selected, disabled, choose }: RouteMapSelection) {
  const { roles } = useVimaTheme();
  const anchors = useMemo(() => routeLabelAnchors(options), [options]);
  return <>{options.map((quote, i) => {
    const point = anchors[i];
    if (!point) return null;
    const picked = selected === quote.id;
    const data = routeOptionEstimate(quote);
    const notices = routeNoticeText(quote);
    const road = quote.pricing?.status === 'priced' ? quote.pricing.quote.route.conditions?.mainRoad : undefined;
    const name = i === 0 ? 'Ruta recomendada' : 'Alternativa ' + i;
    return <MapMarker key={quote.id} id={'passenger-route-option-' + quote.id} coordinate={point} anchor="bottom">
      <Pressable testID={'route-map-choice-' + quote.id} accessibilityRole="radio" accessibilityState={{ checked: picked, disabled }}
        accessibilityLabel={[name, road && 'Por ' + road, data.duration, data.distance, data.price, notices].filter(Boolean).join(', ')}
        disabled={disabled} onPress={() => choose(quote.id)} style={({ pressed }) => [styles.marker,
          { backgroundColor: pressed ? roles.pressedSurface : roles.elevatedSurface, borderColor: picked ? roles.positiveStrong : roles.border }]}>
        <View style={styles.row}>
          <VimaText variant="bodyMedium">{data.duration}</VimaText>
          {picked ? <VimaGlyph name="check" size={14} color={roles.positiveStrong} /> : null}
        </View>
        <View style={styles.row}>
          {data.price ? <VimaText variant="bodySmall">{data.price}</VimaText> : null}
          {notices ? <VimaGlyph name="info" size={14} color={roles.control} /> : null}
        </View>
      </Pressable>
    </MapMarker>;
  })}</>;
}

const styles = StyleSheet.create({
  marker: { minHeight: 48, minWidth: 76, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
