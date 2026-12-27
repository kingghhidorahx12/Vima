import { useEffect, useMemo, useState, type RefObject } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { VimaGlyph } from '../../design/components/VimaGlyph';
import { VimaText } from '../../design/primitives';
import { passengerControlShadow } from '../../design/presentation';
import { interFamilies } from '../../design/typography';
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
  return [0.15, 0.22, 0.30, 0.40, 0.50, 0.60, 0.70, 0.78, 0.85].flatMap(fraction => {
    const offset = fraction * index.total;
    const segment = index.segments.find(item => item.to > offset && item.to > item.from);
    if (!segment) return [];
    return [interpolateCoordinate([segment.start[0]!, segment.start[1]!], [segment.end[0]!, segment.end[1]!],
      (offset - segment.from) / (segment.to - segment.from))];
  });
}

type ProjectedPath = readonly (Coordinate | undefined)[];

function distanceFromPath(point: Coordinate, path: ProjectedPath) {
  let closest = Infinity;
  for (let i = 0; i < path.length; i++) {
    const a = path[i];
    if (!a) continue;
    const b = path[i + 1] ?? a;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1,
      ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared)) : 0;
    closest = Math.min(closest, (point[0] - a[0] - dx * t) ** 2 + (point[1] - a[1] - dy * t) ** 2);
  }
  return closest;
}

function routePositions(paths: readonly ProjectedPath[]) {
  return paths.map((path, index) => {
    const others = paths.filter((other, i) => i !== index && other.some(Boolean));
    const candidates = path.flatMap((point, i) => point ? [{ point,
      separation: others.length ? Math.min(...others.map(other => distanceFromPath(point, other))) : 0,
      middle: Math.abs(i - (path.length - 1) / 2),
    }] : []).sort((a, b) => b.separation - a.separation || a.middle - b.middle).map(candidate => candidate.point);
    // Shared pickup/destination segments should not decide the visual order.
    const x = candidates.length ? candidates.slice(0, 3).reduce((sum, point) => sum + point[0], 0) /
      Math.min(3, candidates.length) : Infinity;
    return { index, x };
  }).sort((a, b) => a.x - b.x || a.index - b.index);
}

interface RouteMapOptionsProps {
  readonly options: readonly RideQuote[];
  readonly selected: string;
  readonly disabled: boolean;
  readonly choose: (id: string) => void;
  readonly map: RefObject<VimaMapRef | null>;
  readonly cameraRevision: number | undefined;
  readonly top: number;
  readonly width: number;
  readonly onHeightChange: (height: number) => void;
}

export function RouteMapOptions({ options, selected, disabled, choose, map, cameraRevision,
  top, width, onHeightChange }: RouteMapOptionsProps) {
  const { roles } = useVimaTheme();
  const { fontScale } = useWindowDimensions();
  const scale = Math.max(1, fontScale);
  const labelWidth = Math.ceil(minimumLabelWidth * scale);
  const labelHeight = Math.ceil(minimumLabelHeight * scale);
  const samples = useMemo(() => options.map(sampleRoute), [options]);
  const [projection, setProjection] = useState<{ samples: typeof samples; paths: ProjectedPath[] }>();
  useEffect(() => {
    const view = map.current;
    if (cameraRevision === undefined || !view) return;
    let active = true;
    const project = async (coordinate: Coordinate): Promise<Coordinate | undefined> => {
      try {
        const [x, y] = await view.project([...coordinate]);
        if (Number.isFinite(x) && Number.isFinite(y)) return [x, y];
      } catch { /* Keep the previous order if native projection is unavailable. */ }
      return undefined;
    };
    void Promise.all(samples.map(points => Promise.all(points.map(project)))).then(paths => {
      if (active && paths.every(path => path.some(Boolean))) setProjection({ samples, paths });
    });
    return () => { active = false; };
  }, [map, samples, cameraRevision]);

  const ordered = useMemo(() => projection?.samples === samples ? routePositions(projection.paths)
    : options.map((_, index) => ({ index })), [options, projection, samples]);
  const selectorWidth = Math.max(0, width - labelGap * 2);
  const rowWidth = (selectorWidth - labelGap * (options.length - 1)) / options.length;
  const compactWidth = Math.max(0, Math.min(labelWidth, rowWidth));
  return <View pointerEvents="box-none" accessibilityRole="radiogroup" style={StyleSheet.absoluteFill}>
    <View pointerEvents="box-none" testID="route-map-selector" style={[styles.selector, { top }]}
      onLayout={event => onHeightChange(Math.ceil(event.nativeEvent.layout.height))}>
    {ordered.map(({ index: i }) => {
    const quote = options[i]!;
    const picked = selected === quote.id;
    const principal = i === 0;
    const data = routeOptionEstimate(quote);
    const notices = routeNoticeText(quote);
    const road = quote.pricing?.status === 'priced' ? quote.pricing.quote.route.conditions?.mainRoad : undefined;
    const name = principal ? 'Recomendada' : 'Alternativa';
    return <View key={quote.id} pointerEvents="box-none" style={{ width: compactWidth }}>
      <Pressable testID={'route-map-choice-' + quote.id} accessibilityRole="radio" accessibilityState={{ checked: picked, disabled }}
        accessibilityLabel={[name, road && 'Por ' + road, data.duration, data.distance, data.price, notices].filter(Boolean).join(', ')}
        disabled={disabled} onPress={() => { if (!disabled) choose(quote.id); }} style={({ pressed }) => [styles.marker,
          { minHeight: labelHeight, backgroundColor: picked ? roles.searchSurface : pressed ? roles.pressedSurface : roles.elevatedSurface,
            borderColor: picked ? roles.searchSurface : principal ? roles.positiveStrong : roles.border },
          (picked || principal) && styles.emphasis]}>
        <View style={styles.row}>
          <VimaText variant="bodyMedium" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
            style={[styles.numeric, (picked || principal) && styles.bold,
            picked && { color: roles.searchInk }]}>{data.duration}</VimaText>
          {picked ? <VimaGlyph name="check" size={14} color={roles.searchInk} /> : null}
        </View>
        <View style={styles.row}>
          {data.price ? <VimaText variant="bodySmall" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
            style={[styles.numeric, (picked || principal) && styles.bold,
            picked && { color: roles.searchInk }]}>{data.price}</VimaText> : null}
          {notices ? <VimaGlyph name="info" size={14} color={picked ? roles.searchInk : roles.control} /> : null}
        </View>
        <VimaText variant="caption" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
          style={[styles.numeric, principal && styles.bold,
          { color: picked ? roles.searchInk : principal ? roles.positiveStrong : roles.textSecondary }]}>{name}</VimaText>
      </Pressable>
    </View>;
    })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  selector: { position: 'absolute', left: labelGap, right: labelGap, flexDirection: 'row',
    justifyContent: 'center', gap: labelGap },
  numeric: { fontVariant: ['tabular-nums'], flexShrink: 1, textAlign: 'center' },
  bold: { fontFamily: interFamilies[700] },
  emphasis: { borderWidth: 2, ...passengerControlShadow },
  marker: { justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
});
