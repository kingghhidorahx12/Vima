import { useEffect, useMemo, useState, type RefObject } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { useVimaTheme } from '../../design/themes';
import type { VimaMapRef } from '../../map/VimaMap';
import { interpolateCoordinate } from '../../map/vehicleMotion';
import { indexRoute } from '../../map/routeGeometry';
import type { Coordinate } from '../../map/models';
import type { RideQuote } from './model';
import { routeNoticeText, routeOptionEstimate } from './RouteChoices';

const minimumLabelWidth = 110;
const minimumLabelHeight = 52;
const labelGap = 8;

function sampleRoute(quote: RideQuote) {
  const index = indexRoute(quote.route);
  return [0.50, 0.30, 0.70, 0.22, 0.78, 0.40, 0.60].flatMap(fraction => {
    const offset = fraction * index.total;
    const segment = index.segments.find(item => item.to > offset && item.to > item.from);
    if (!segment) return [];
    return [interpolateCoordinate([segment.start[0]!, segment.start[1]!], [segment.end[0]!, segment.end[1]!],
      (offset - segment.from) / (segment.to - segment.from))];
  });
}

interface RouteMapOptionsProps {
  readonly options: readonly RideQuote[];
  readonly selected: string;
  readonly disabled: boolean;
  readonly choose: (id: string) => void;
  readonly map: RefObject<VimaMapRef | null>;
  readonly cameraRevision: number | undefined;
  readonly origin: Coordinate;
  readonly destination: Coordinate;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
}

export function RouteMapOptions({ options, selected, disabled, choose, map, cameraRevision, origin, destination,
  top, right, bottom, width }: RouteMapOptionsProps) {
  const { roles } = useVimaTheme();
  const { fontScale } = useWindowDimensions();
  const scale = Math.max(1, fontScale);
  const labelWidth = Math.ceil(minimumLabelWidth * scale);
  const labelHeight = Math.ceil(minimumLabelHeight * scale);
  const samples = useMemo(() => options.map(sampleRoute), [options]);
  const [projection, setProjection] = useState<{ samples: typeof samples; revision: number;
    paths: (Coordinate | undefined)[][]; pins: (Coordinate | undefined)[] }>();
  useEffect(() => {
    const view = map.current;
    if (cameraRevision === undefined || !view) return;
    let active = true;
    const project = async (coordinate: Coordinate): Promise<Coordinate | undefined> => {
      try {
        const [x, y] = await view.project([...coordinate]);
        if (Number.isFinite(x) && Number.isFinite(y)) return [x, y];
      } catch { /* The centered selector is independent of native projection. */ }
      return undefined;
    };
    void Promise.all([Promise.all(samples.map(points => Promise.all(points.map(project)))),
      Promise.all([project(origin), project(destination)])]).then(([paths, pins]) => {
      if (active) setProjection({ samples, revision: cameraRevision, paths, pins });
    });
    return () => { active = false; };
  }, [map, samples, cameraRevision, origin, destination]);

  useEffect(() => {
    if (!projection || projection.revision === cameraRevision) return;
    // One short camera adjustment should not send all prices to the top and back.
    // A prolonged pan or a stalled native projection needs the independent selector.
    const timer = setTimeout(() => setProjection(last => last === projection ? undefined : last), 400);
    return () => clearTimeout(timer);
  }, [cameraRevision, projection]);

  // Only use map anchors when the current projection has room for every option.
  const positions = useMemo(() => {
    // Keep the last complete layout during camera transitions. Never reuse it across quote sets.
    if (!projection || projection.samples !== samples) return [];
    const used: Coordinate[] = [];
    return projection.paths.map(path => {
      const point = path.find(candidate => {
        if (!candidate) return false;
        const [x, y] = candidate;
        const left = x - labelWidth / 2;
        const bottomEdge = y - labelGap;
        if (left < labelGap || left + labelWidth > right || bottomEdge - labelHeight < top || y > bottom) return false;
        if (projection.pins.some(pin => pin && pin[0] + 24 > left && pin[0] - 24 < left + labelWidth &&
          pin[1] + 8 > bottomEdge - labelHeight && pin[1] - 44 < bottomEdge)) return false;
        return used.every(([otherX, otherY]) => Math.abs(x - otherX) >= labelWidth + labelGap ||
          Math.abs(y - otherY) >= labelHeight + labelGap);
      });
      if (point) used.push(point);
      return point;
    });
  }, [projection, samples, top, bottom, right, labelWidth, labelHeight]);
  const anchored = positions.length === options.length && positions.every(point => point !== undefined);
  const selectorWidth = Math.max(0, width - labelGap * 2);
  const rowWidth = (selectorWidth - labelGap * (options.length - 1)) / options.length;
  const compactWidth = Math.min(selectorWidth, labelWidth, Math.max(88 * scale, rowWidth));
  return <View pointerEvents="box-none" accessibilityRole="radiogroup" style={StyleSheet.absoluteFill}>
    <View pointerEvents="box-none" testID={anchored ? 'route-map-anchors' : 'route-map-selector'}
      style={anchored ? StyleSheet.absoluteFill : [styles.selector, { top }]}>
    {options.map((quote, i) => {
    const point = anchored ? positions[i] : undefined;
    const picked = selected === quote.id;
    const data = routeOptionEstimate(quote);
    const notices = routeNoticeText(quote);
    const road = quote.pricing?.status === 'priced' ? quote.pricing.quote.route.conditions?.mainRoad : undefined;
    const name = i === 0 ? 'Ruta recomendada' : 'Alternativa ' + i;
    return <View key={quote.id} pointerEvents="box-none" style={point ? [styles.position, {
      top: point[1] - labelHeight - labelGap, left: point[0] - labelWidth / 2, width: labelWidth,
    }] : { width: compactWidth }}>
      <Pressable testID={'route-map-choice-' + quote.id} accessibilityRole="radio" accessibilityState={{ checked: picked, disabled }}
        accessibilityLabel={[name, road && 'Por ' + road, data.duration, data.distance, data.price, notices].filter(Boolean).join(', ')}
        disabled={disabled} onPress={() => { if (!disabled) choose(quote.id); }} style={({ pressed }) => [styles.marker,
          { minHeight: labelHeight, backgroundColor: picked ? roles.searchSurface : pressed ? roles.pressedSurface : roles.elevatedSurface,
            borderColor: picked ? roles.searchSurface : roles.border }, picked && styles.selected]}>
        <View style={styles.row}>
          <VimaText variant="bodyMedium" numberOfLines={1} style={[styles.numeric, picked && { color: roles.searchInk }]}>{data.duration}</VimaText>
          {picked ? <VimaGlyph name="check" size={14} color={roles.searchInk} /> : null}
        </View>
        <View style={styles.row}>
          {data.price ? <VimaText variant="bodySmall" numberOfLines={1} style={[styles.numeric, picked && { color: roles.searchInk }]}>{data.price}</VimaText> : null}
          {notices ? <VimaGlyph name="info" size={14} color={picked ? roles.searchInk : roles.control} /> : null}
        </View>
        {!point ? <VimaText variant="caption" style={{ color: picked ? roles.searchInk : roles.textSecondary }}>{i === 0 ? 'Principal' : `Ruta ${i + 1}`}</VimaText> : null}
      </Pressable>
    </View>;
    })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  position: { position: 'absolute' },
  selector: { position: 'absolute', left: labelGap, right: labelGap, flexDirection: 'row', flexWrap: 'wrap',
    justifyContent: 'center', gap: labelGap },
  numeric: { fontVariant: ['tabular-nums'], flexShrink: 1 },
  selected: { borderWidth: 2 },
  marker: { justifyContent: 'center', borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
