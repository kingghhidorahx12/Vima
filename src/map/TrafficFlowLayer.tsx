import { trafficColors, trafficOffset, trafficWidth } from './trafficWidth';
import { GeoJSONSource, Layer, VectorSource } from '@maplibre/maplibre-react-native';
import type { ExpressionSpecification } from '@maplibre/maplibre-gl-style-spec';
import { trafficTileUrls } from './traffic';
import { useLayerTransition } from './useLayerTransition';

/** Orbis v2 relative_speed is 0..1; closed roads override speed colors. */
const closure: ExpressionSpecification = ['==', ['get', 'road_closure'], true];
const speed: ExpressionSpecification = ['get', 'relative_speed'];
const severe: ExpressionSpecification = ['<', speed, 0.4];
const slow: ExpressionSpecification = ['<', speed, 0.7];

// Stable insertion points keep severity independent of source/toggle mount order.
export function TrafficOrder({ beforeId }: { beforeId?: string }) {
  return <GeoJSONSource id="traffic-order" data='{"type":"FeatureCollection","features":[]}'>
    {['clear', 'slow', 'severe', 'points'].map(level =>
      <Layer key={level} type="line" id={'traffic-top-' + level} beforeId={beforeId} />)}
  </GeoJSONSource>;
}

const filters: Record<string, ExpressionSpecification> = {
  clear: ['all', ['!', closure], ['>=', speed, 0.7]],
  slow: ['all', ['!', closure], ['>=', speed, 0.4], slow],
  severe: ['any', closure, severe],
};

export function TrafficFlowLayer({ enabled = true }: { enabled?: boolean }) {
  const { mounted, visible, duration } = useLayerTransition(enabled);
  if (!mounted) return null;
  return <VectorSource id="vima-traffic-flow" tiles={[trafficTileUrls.flow]} minzoom={0} maxzoom={15}>
    {(['clear', 'slow', 'severe'] as const).map(level =>
    <Layer key={level} beforeId={'traffic-top-' + level} filter={filters[level]!}
      id={level === 'clear' ? 'vima-traffic-flow-lines' : 'vima-traffic-' + level} type="line" source-layer="Traffic flow"
      layout={{ 'line-cap': 'round', 'line-join': 'round' }}
      paint={{ 'line-width': trafficWidth, 'line-offset': trafficOffset, 'line-opacity': visible ? 1 : 0,
        'line-opacity-transition': { duration },
        'line-color': trafficColors[level] }} />)}
  </VectorSource>;
}
