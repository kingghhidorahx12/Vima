import { trafficColors, trafficOffset, trafficWidth } from './trafficWidth';
import { Layer, VectorSource } from '@maplibre/maplibre-react-native';
import type { ExpressionSpecification } from '@maplibre/maplibre-gl-style-spec';
import { trafficTileUrls } from './traffic';
import { useLayerTransition } from './useLayerTransition';

/** Orbis v2 relative_speed is 0..1; closed roads override speed colors. */
const closure: ExpressionSpecification = ['==', ['get', 'road_closure'], true];
const speed: ExpressionSpecification = ['coalesce', ['get', 'relative_speed'], 1];
const severe: ExpressionSpecification = ['<', speed, 0.4];
const slow: ExpressionSpecification = ['<', speed, 0.7];

export function TrafficFlowLayer({ enabled = true, beforeId }: { enabled?: boolean; beforeId?: string }) {
  const { mounted, visible, duration } = useLayerTransition(enabled);
  if (!mounted) return null;
  return <VectorSource id="vima-traffic-flow" tiles={[trafficTileUrls.flow]} minzoom={0} maxzoom={22}>
    <Layer beforeId={beforeId} id="vima-traffic-flow-lines" type="line" source-layer="Traffic flow"
      layout={{ 'line-cap': 'round', 'line-join': 'round' }}
      paint={{ 'line-width': trafficWidth, 'line-offset': trafficOffset, 'line-opacity': visible ? 1 : 0,
        'line-opacity-transition': { duration },
        'line-color': ['case', closure, trafficColors.severe, severe, trafficColors.severe, slow, trafficColors.slow, trafficColors.clear] }} />
  </VectorSource>;
}
