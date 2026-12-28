import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import type { Coordinate } from './models';
import { distanceMeters } from '../services/geospatial/placeIdentity';
import { approvedLocalPlaces } from '../services/geospatial/localPlaces';

const artwork = {
  'vima-fuel': require('../../assets/vima-mobility/fuel.png'),
  'vima-sanctuary': require('../../assets/vima-mobility/sanctuary.png'),
  'vima-school': require('../../assets/vima-mobility/school.png'),
  'vima-mall': require('../../assets/vima-mobility/mall.png'),
};

export function LocalLandmarks({ center, personal = [] }: { center?: Coordinate; personal?: readonly {coordinate: Coordinate; category?: string}[] }) {
  const features = [...personal,...approvedLocalPlaces].flatMap((place,index) => {
    const icon = place.category === 'fuel' ? 'vima-fuel' : place.category === 'place_of_worship' ? 'vima-sanctuary' :
      place.category === 'university' ? 'vima-school' : place.category === 'mall' ? 'vima-mall' : null;
    const meters = center ? distanceMeters(center, place.coordinate) : Infinity;
    if (!icon || index >= personal.length && (meters <= 35 || meters >= 5000)) return [];
    return [{ type: 'Feature', properties: { icon }, geometry: { type: 'Point', coordinates: place.coordinate } }];
  });
  if (!features.length) return null;
  return <><Images images={artwork} />
    <GeoJSONSource id="vima-landmarks" data={JSON.stringify({ type: 'FeatureCollection', features })}>
      <Layer id="vima-landmark-symbols" type="symbol" minzoom={14.5} layout={{
        'icon-image': ['get', 'icon'], 'icon-size': 1, 'icon-anchor': 'bottom',
        'icon-rotation-alignment': 'viewport', 'icon-pitch-alignment': 'viewport',
        // Android reads iconPadding as a native array even though the style spec permits a scalar.
        // Keep native collision padding so the layer is safe on the installed runtime.
        'icon-allow-overlap': false, 'icon-ignore-placement': false,
      }} />
    </GeoJSONSource></>;
}
