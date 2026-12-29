import { trafficColors, trafficOffset, trafficWidth } from './trafficWidth';
import { Layer, VectorSource } from '@maplibre/maplibre-react-native';
import { visualTokens as t } from '../design/tokens';
import { trafficTileUrls } from './traffic';
import { incidentDetails, type IncidentDetails } from './incidentDetails';
import { useLayerTransition } from './useLayerTransition';
import { useMotionPolicy } from '../motion/ReducedMotion';
import { mapPersonality } from '../motion/mapPersonality';

/** One functional incidents layer: closures/accidents/works share the same toggle. */
export function IncidentLayer({ onSelect, enabled = true }: { onSelect?: (details: IncidentDetails) => void; enabled?: boolean }) {
  const { mounted, visible, duration } = useLayerTransition(enabled, true);
  const { reducedMotion } = useMotionPolicy();
  if (!mounted) return null;
  return <VectorSource id="vima-traffic-incidents" tiles={[trafficTileUrls.incidents]} minzoom={0} maxzoom={15}
    onPress={onSelect && enabled ? event => {
      const point = event.nativeEvent.features.find(feature => feature.geometry.type === 'Point');
      if (!point) return;
      event.stopPropagation();
      onSelect(incidentDetails(point.properties));
    } : undefined}>
    {(['slow', 'severe'] as const).map(level =>
    <Layer key={level} beforeId={'traffic-top-' + level}
      filter={['==', ['in', ['get', 'icon_category_0'], ['literal', ['accident', 'roadClosed', 'laneClosed']]], level === 'severe']}
      id={level === 'slow' ? 'vima-incident-lines' : 'vima-incident-severe'} type="line" source-layer="Traffic incident flow"
      layout={{ 'line-cap': 'round', 'line-join': 'round' }}
      paint={{ 'line-width': trafficWidth, 'line-offset': trafficOffset, 'line-opacity': visible ? 1 : 0, 'line-opacity-transition': { duration },
        'line-color': trafficColors[level] }} />)}
    <Layer id="vima-incident-entrance" beforeId="traffic-top-points" type="circle" source-layer="Traffic incident points"
      filter={['==', ['get', 'point_type'], 'start_point']}
      paint={{ 'circle-radius': visible ? 10 : 6, 'circle-radius-transition': { duration },
        'circle-color': trafficColors.slow, 'circle-opacity': !reducedMotion && enabled && !visible ? mapPersonality.pulseOpacity : 0,
        'circle-opacity-transition': { duration } }} />
    <Layer id="vima-incident-points" beforeId="traffic-top-points" type="circle" source-layer="Traffic incident points"
      filter={['==', ['get', 'point_type'], 'start_point']}
      paint={{ 'circle-radius': visible ? 6 : 5, 'circle-radius-transition': { duration },
        'circle-opacity': visible ? 1 : 0, 'circle-opacity-transition': { duration },
        'circle-stroke-opacity': visible ? 1 : 0, 'circle-stroke-opacity-transition': { duration },
        'circle-stroke-width': 2, 'circle-stroke-color': t.colors.white,
        'circle-color': ['case', ['in', ['get', 'icon_category_0'], ['literal', ['accident', 'roadClosed', 'laneClosed']]],
          trafficColors.severe, trafficColors.slow] }} />
  </VectorSource>;
}
