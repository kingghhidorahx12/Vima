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
import type { MapControlRail } from './mapCameraFootprint';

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
    return { index, x, candidates };
  }).sort((a, b) => a.x - b.x || a.index - b.index);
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
  readonly mapInsetX?: number;
  readonly controlsRail?: MapControlRail;
}

export function RouteMapOptions({ options, selected, disabled, choose, map, cameraRevision, origin, destination,
  top, right, bottom, width, mapInsetX = 0, controlsRail }: RouteMapOptionsProps) {
  const { roles } = useVimaTheme();
  const { fontScale } = useWindowDimensions();
  const scale = Math.max(1, fontScale);
  const labelWidth = Math.ceil(minimumLabelWidth * scale);
  const labelHeight = Math.ceil(minimumLabelHeight * scale);
  const samples = useMemo(() => options.map(sampleRoute), [options]);
  const [projection, setProjection] = useState<{ samples: typeof samples; revision: number;
    paths: (Coordinate | undefined)[][]; pins: (Coordinate | undefined)[] }>();
  const [expiredAnchors, setExpiredAnchors] = useState<typeof projection>();
  useEffect(() => {
    const view = map.current;
    if (cameraRevision === undefined || !view) return;
    let active = true;
    const project = async (coordinate: Coordinate): Promise<Coordinate | undefined> => {
      try {
        const [x, y] = await view.project([...coordinate]);
        if (Number.isFinite(x) && Number.isFinite(y)) return [x + mapInsetX, y];
      } catch { /* The centered selector is independent of native projection. */ }
      return undefined;
    };
    void Promise.all([Promise.all(samples.map(points => Promise.all(points.map(project)))),
      Promise.all([project(origin), project(destination)])]).then(([paths, pins]) => {
      if (active && paths.every(path => path.some(Boolean))) setProjection({ samples, revision: cameraRevision, paths, pins });
    });
    return () => { active = false; };
  }, [map, samples, cameraRevision, origin, destination, mapInsetX]);

  useEffect(() => {
    if (!projection || projection.revision === cameraRevision) return;
    // One short camera adjustment should not send all prices to the top and back.
    // A prolonged pan or a stalled native projection needs the independent selector.
    const timer = setTimeout(() => setExpiredAnchors(projection), 400);
    return () => clearTimeout(timer);
  }, [cameraRevision, projection]);

  // Only use map anchors when the current projection has room for every option.
  const ordered = useMemo(() => projection?.samples === samples ? routePositions(projection.paths)
    : options.map((_, index) => ({ index, x: Infinity, candidates: [] })), [options, projection, samples]);
  const positions = useMemo(() => {
    // Keep the last visual order in the top selector even when its map anchors expire.
    if (!projection || projection.samples !== samples || expiredAnchors === projection) return [];
    const used: Coordinate[] = [];
    return ordered.map(({ candidates, x: preferredX }, index) => {
      const point = candidates.find(candidate => {
        const [x, y] = candidate;
        const left = x - labelWidth / 2;
        const bottomEdge = y - labelGap;
        if (left < labelGap || left + labelWidth > right || bottomEdge - labelHeight < top || y > bottom) return false;
        if (controlsRail && left + labelWidth > controlsRail.left &&
          bottomEdge > controlsRail.top && bottomEdge - labelHeight < controlsRail.bottom) return false;
        // An anchored card may move along its own line to avoid a collision, but must not swap sides.
        if (index > 0 && preferredX - ordered[index - 1]!.x > labelGap && x < (used.at(-1)?.[0] ?? 0)) return false;
        if (projection.pins.some(pin => pin && pin[0] + 24 > left && pin[0] - 24 < left + labelWidth &&
          pin[1] + 8 > bottomEdge - labelHeight && pin[1] - 44 < bottomEdge)) return false;
        return used.every(([otherX, otherY]) => Math.abs(x - otherX) >= labelWidth + labelGap ||
          Math.abs(y - otherY) >= labelHeight + labelGap);
      });
      if (point) used.push(point);
      return point;
    });
  }, [projection, samples, expiredAnchors, ordered, top, bottom, right, labelWidth, labelHeight, controlsRail]);
  const anchored = positions.length === options.length && positions.every(point => point !== undefined);
  const selectorWidth = Math.max(0, width - labelGap * 2);
  const rowWidth = (selectorWidth - labelGap * (options.length - 1)) / options.length;
  const compactWidth = Math.min(selectorWidth, labelWidth, Math.max(88 * scale, rowWidth));
  return <View pointerEvents="box-none" accessibilityRole="radiogroup" style={StyleSheet.absoluteFill}>
    <View pointerEvents="box-none" testID={anchored ? 'route-map-anchors' : 'route-map-selector'}
      style={anchored ? StyleSheet.absoluteFill : [styles.selector, { top }]}>
    {ordered.map(({ index: i }, layoutIndex) => {
    const quote = options[i]!;
    const point = anchored ? positions[layoutIndex] : undefined;
    const picked = selected === quote.id;
    const principal = i === 0;
    const data = routeOptionEstimate(quote);
    const notices = routeNoticeText(quote);
    const road = quote.pricing?.status === 'priced' ? quote.pricing.quote.route.conditions?.mainRoad : undefined;
    const name = principal ? 'Ruta recomendada' : 'Alternativa ' + i;
    return <View key={quote.id} pointerEvents="box-none" style={point ? [styles.position, {
      top: point[1] - labelHeight - labelGap, left: point[0] - labelWidth / 2, width: labelWidth,
    }] : { width: compactWidth }}>
      <Pressable testID={'route-map-choice-' + quote.id} accessibilityRole="radio" accessibilityState={{ checked: picked, disabled }}
        accessibilityLabel={[name, road && 'Por ' + road, data.duration, data.distance, data.price, notices].filter(Boolean).join(', ')}
        disabled={disabled} onPress={() => { if (!disabled) choose(quote.id); }} style={({ pressed }) => [styles.marker,
          { minHeight: labelHeight, backgroundColor: picked ? roles.searchSurface : pressed ? roles.pressedSurface : roles.elevatedSurface,
            borderColor: picked ? roles.searchSurface : principal ? roles.positiveStrong : roles.border },
          (picked || principal) && styles.emphasis]}>
        <View style={styles.row}>
          <VimaText variant="bodyMedium" numberOfLines={1} style={[styles.numeric, (picked || principal) && styles.bold,
            picked && { color: roles.searchInk }]}>{data.duration}</VimaText>
          {picked ? <VimaGlyph name="check" size={14} color={roles.searchInk} /> : null}
        </View>
        <View style={styles.row}>
          {data.price ? <VimaText variant="bodySmall" numberOfLines={1} style={[styles.numeric, (picked || principal) && styles.bold,
            picked && { color: roles.searchInk }]}>{data.price}</VimaText> : null}
          {notices ? <VimaGlyph name="info" size={14} color={picked ? roles.searchInk : roles.control} /> : null}
        </View>
        {!point ? <VimaText variant="caption" style={[styles.numeric,
          { color: picked ? roles.searchInk : principal ? roles.positiveStrong : roles.textSecondary }]}>{principal ? 'Principal' : `Ruta ${i + 1}`}</VimaText> : null}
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
  numeric: { fontVariant: ['tabular-nums'], flexShrink: 1, textAlign: 'center' },
  bold: { fontFamily: interFamilies[700] },
  emphasis: { borderWidth: 2, ...passengerControlShadow },
  marker: { justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
});
