import { pointTypes, type CatalogPoint, type PointCategory } from './pointCatalog.ts';
import { normalizeSearchText } from './regionalRanking.ts';
import { distanceMeters } from './placeIdentity.ts';
import type { Coordinate } from '../../map/models.ts';

export const pointGroups: Record<string, PointCategory[]> = {
  Transporte:['terminal','busStop','parking','fuel'],
  Comercio:['supermarket','market','mall','convenience'],
  'Comida y bebidas':['restaurant','cafe','bakery','bar'],
  'Cultura y entretenimiento':['cinema','theater','museum','events','club'],
  Deportes:['pool','gym','stadium','sports','court'],
  Salud:['hospital','clinic','pharmacy','lab','vet'],
  Educación:['university','campus','library'],
  Finanzas:['bank','atm'],
  Turismo:['park','hotel','monument','attraction'],
  'Gobierno y emergencias':['cityHall','government','police','fire'],
  Comunidad:['square','place_of_worship','cemetery','other'],
};
const aliases: Partial<Record<PointCategory,string>> = {
  pool:'albercas piscina piscinas natación', cinema:'cines salas de cine', atm:'cajeros atm',
  fuel:'gasolineras gasolina', place_of_worship:'iglesias templo santuario parroquia',
  campus:'universidades escuela', university:'escuelas colegio', terminal:'central camionera autobuses',
  supermarket:'super tienda autoservicio', cafe:'cafetería cafeterías', gym:'gimnasios',
  pharmacy:'farmacias', bank:'bancos', hospital:'hospitales',
};
export function searchPoints(points:readonly CatalogPoint[],query:string,origin?:Coordinate) {
  const text=normalizeSearchText(query);
  const words=text.split(' ').filter(Boolean);
  const candidates=points.flatMap(point=>{
    const name=normalizeSearchText(point.name);
    const all=normalizeSearchText([name,point.address,pointTypes[point.category],aliases[point.category]].join(' '));
    if(!words.every(word=>all.includes(word))) return [];
    const match=name===text?0:name.startsWith(text)?1:name.includes(text)?2:3;
    return [{point,match,distance:origin?distanceMeters(origin,point.coordinate):0}];
  });
  return candidates.sort((a,b)=>a.match-b.match || a.distance-b.distance).map(c=>c.point);
}
