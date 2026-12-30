export const artwork = {
  'vima-parking': require('../../assets/vima-mobility/poi-parking.png'),
  'vima-busStop': require('../../assets/vima-mobility/poi-busStop.png'),
  'vima-supermarket': require('../../assets/vima-mobility/poi-supermarket.png'),
  'vima-convenience': require('../../assets/vima-mobility/poi-convenience.png'),
  'vima-bar': require('../../assets/vima-mobility/poi-bar.png'),
  'vima-bakery': require('../../assets/vima-mobility/poi-bakery.png'),
  'vima-cinema': require('../../assets/vima-mobility/poi-cinema.png'),
  'vima-events': require('../../assets/vima-mobility/poi-events.png'),
  'vima-club': require('../../assets/vima-mobility/poi-club.png'),
  'vima-pool': require('../../assets/vima-mobility/poi-pool.png'),
  'vima-stadium': require('../../assets/vima-mobility/poi-stadium.png'),
  'vima-court': require('../../assets/vima-mobility/poi-court.png'),
  'vima-sports': require('../../assets/vima-mobility/poi-sports.png'),
  'vima-clinic': require('../../assets/vima-mobility/poi-clinic.png'),
  'vima-lab': require('../../assets/vima-mobility/poi-lab.png'),
  'vima-vet': require('../../assets/vima-mobility/poi-vet.png'),
  'vima-campus': require('../../assets/vima-mobility/poi-campus.png'),
  'vima-library': require('../../assets/vima-mobility/poi-library.png'),
  'vima-atm': require('../../assets/vima-mobility/poi-atm.png'),
  'vima-monument': require('../../assets/vima-mobility/poi-monument.png'),
  'vima-attraction': require('../../assets/vima-mobility/poi-attraction.png'),
  'vima-government': require('../../assets/vima-mobility/poi-government.png'),
  'vima-police': require('../../assets/vima-mobility/poi-police.png'),
  'vima-fire': require('../../assets/vima-mobility/poi-fire.png'),
  'vima-cemetery': require('../../assets/vima-mobility/poi-cemetery.png'),
  'vima-square': require('../../assets/vima-mobility/poi-square.png'),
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

export function landmarkIcon(category?:string) {
  const key=category==='place_of_worship'?'sanctuary':category==='university'?'school':category;
  const id='vima-'+key;
  return Object.hasOwn(artwork,id)?id as keyof typeof artwork:undefined;
}
export function landmarkArtwork(category:string) {
  return artwork[landmarkIcon(category)??'vima-other'];
}
