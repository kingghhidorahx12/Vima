import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import type { Coordinate } from './models';
import type { Place } from '../features/passenger/model';
import { approvedLocalPlaces } from '../services/geospatial/localPlaces';

import {landmarkIcon,artwork} from './landmarkArtwork';
export function LocalLandmarks({ categories, onSelect, personal = [] }: { categories?:readonly string[]; center?: Coordinate; onSelect?:(place:Place)=>void; personal?: readonly Place[] }) {
  const places = [...personal,...approvedLocalPlaces];
  const features = places.flatMap(place => {
    if(categories && !categories.includes(place.category ?? 'other')) return [];
    const icon = landmarkIcon(place.category);
    if (!icon) return [];
    return [{ type: 'Feature', properties: { icon, placeId:place.id }, geometry: { type: 'Point', coordinates: place.coordinate } }];
  });
  if (!features.length) return null;
  return <><Images images={artwork} />
    <GeoJSONSource id="vima-landmarks" onPress={onSelect ? event=>{
      const id=event.nativeEvent.features[0]?.properties?.placeId;
      const place=places.find(p=>p.id===id);
      if(place){event.stopPropagation();onSelect(place);}
    }:undefined} data={JSON.stringify({ type: 'FeatureCollection', features })}>
      <Layer id="vima-landmark-symbols" type="symbol" minzoom={10} layout={{
        'icon-image': ['get', 'icon'], 'icon-size': 1, 'icon-anchor': 'bottom',
        'icon-rotation-alignment': 'viewport', 'icon-pitch-alignment': 'viewport',
        // Android reads iconPadding as a native array even though the style spec permits a scalar.
        // Keep native collision padding so the layer is safe on the installed runtime.
        'icon-allow-overlap': false, 'icon-ignore-placement': false,
      }} />
    </GeoJSONSource></>;
}
