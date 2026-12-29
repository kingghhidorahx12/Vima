import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import type { Coordinate } from './models';
import type { Place } from '../features/passenger/model';
import { approvedLocalPlaces } from '../services/geospatial/localPlaces';

const artwork = {
  'vima-terminal': require('../../assets/vima-mobility/poi-terminal.png'),
  'vima-cafe': require('../../assets/vima-mobility/poi-cafe.png'),
  'vima-bank': require('../../assets/vima-mobility/poi-bank.png'),
  'vima-gym': require('../../assets/vima-mobility/poi-gym.png'),
  'vima-theater': require('../../assets/vima-mobility/poi-theater.png'),
  'vima-museum': require('../../assets/vima-mobility/poi-museum.png'),
  'vima-cityHall': require('../../assets/vima-mobility/poi-cityHall.png'),
  'vima-hospital': require('../../assets/vima-mobility/poi-hospital.png'),
  'vima-pharmacy': require('../../assets/vima-mobility/poi-pharmacy.png'),
  'vima-market': require('../../assets/vima-mobility/poi-market.png'),
  'vima-park': require('../../assets/vima-mobility/poi-park.png'),
  'vima-restaurant': require('../../assets/vima-mobility/poi-restaurant.png'),
  'vima-hotel': require('../../assets/vima-mobility/poi-hotel.png'),
  'vima-other': require('../../assets/vima-mobility/poi-other.png'),
  'vima-fuel': require('../../assets/vima-mobility/fuel.png'),
  'vima-sanctuary': require('../../assets/vima-mobility/sanctuary.png'),
  'vima-school': require('../../assets/vima-mobility/school.png'),
  'vima-mall': require('../../assets/vima-mobility/mall.png'),
};

export function LocalLandmarks({ categories, onSelect, personal = [] }: { categories?:readonly string[]; center?: Coordinate; onSelect?:(place:Place)=>void; personal?: readonly Place[] }) {
  const places = [...personal,...approvedLocalPlaces];
  const features = places.flatMap(place => {
    if(categories && !categories.includes(place.category ?? 'other')) return [];
    const icon = place.category === 'fuel' ? 'vima-fuel' : place.category === 'place_of_worship' ? 'vima-sanctuary' :
      place.category === 'university' ? 'vima-school' : place.category === 'mall' ? 'vima-mall' :
      Object.hasOwn(artwork,'vima-'+place.category) ? 'vima-'+place.category : null;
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
