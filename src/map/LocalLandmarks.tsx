import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import type { Coordinate } from './models';
import type { Place } from '../features/passenger/model';
import { approvedLocalPlaces } from '../services/geospatial/localPlaces';

import {landmarkIcon,artwork} from './landmarkArtwork';
import type { PointCategory } from '../services/geospatial/pointCatalog';

// Lower ranks win collisions. Draw city references last, above neighborhood services.
const rank: Record<PointCategory,number> = {
  hospital:0, terminal:1, cityHall:2, mall:3, market:4, place_of_worship:5,
  university:6, fuel:7, museum:8, theater:9, park:10, hotel:11,
  pharmacy:12, bank:13, restaurant:14, cafe:15, gym:16, other:19,
  parking:15,busStop:13,supermarket:8,convenience:17,bar:15,bakery:16,cinema:8,events:12,
  club:15,pool:13,stadium:5,court:15,sports:9,clinic:11,lab:15,vet:16,campus:6,library:11,
  atm:17,monument:6,attraction:7,government:9,police:8,fire:9,cemetery:10,square:5,
};
const levels = [12,11,10] as const;
export function LocalLandmarks({ categories, onSelect, personal = [] }: { categories?:readonly string[]; center?: Coordinate; onSelect?:(place:Place)=>void; personal?: readonly Place[] }) {
  const places = [...personal,...approvedLocalPlaces];
  const features = places.flatMap(place => {
    if(categories && !categories.includes(place.category ?? 'other')) return [];
    const icon = landmarkIcon(place.category);
    if (!icon) return [];
    const priority=rank[place.category as PointCategory] ?? rank.other;
    const level=priority<6 ? 10 : priority<12 ? 11 : 12;
    return [{ type: 'Feature', properties: { icon, placeId:place.id, priority, level }, geometry: { type: 'Point', coordinates: place.coordinate } }];
  });
  features.sort((a,b)=>a.properties.priority-b.properties.priority ||
    a.properties.placeId.localeCompare(b.properties.placeId));
  if (!features.length) return null;
  return <><Images images={artwork} />
    <GeoJSONSource id="vima-landmarks" onPress={onSelect ? event=>{
      const id=event.nativeEvent.features[0]?.properties?.placeId;
      const place=places.find(p=>p.id===id);
      if(place){event.stopPropagation();onSelect(place);}
    }:undefined} data={JSON.stringify({ type: 'FeatureCollection', features })}>
      {levels.map(level=><Layer key={level} id={'vima-landmark-symbols-'+level} type="symbol"
        filter={['==',['get','level'],level]} minzoom={categories?.length===1 ? 10 : level} layout={{
        'symbol-sort-key': ['get','priority'],
        'icon-image': ['get', 'icon'], 'icon-size': 1, 'icon-anchor': 'center',
        'icon-rotation-alignment': 'viewport', 'icon-pitch-alignment': 'viewport',
        // Android reads iconPadding as a native array even though the style spec permits a scalar.
        // Keep native collision padding so the layer is safe on the installed runtime.
        'icon-allow-overlap': false, 'icon-ignore-placement': false,
      }} />)}
    </GeoJSONSource></>;
}
